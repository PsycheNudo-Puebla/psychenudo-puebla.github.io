// ============================================================
// examen-files.js — Carga y gestión de archivos
// ============================================================

function createEmptyExam() {
  return normalizeExam({
    titulo: "Nuevo examen",
    tiempo_limite_minutos: 15,
    maximo_salidas: 3,
    puntos_distribucion: {
      opcion_multiple: 1,
      vf: 1,
      relacionar: 1,
      abierta: 1,
      matematica: 1
    },
    distribucion: {
      opcion_multiple: 0,
      vf: 0,
      relacionar: 0,
      abierta: 0,
      matematica: 0
    },
    preguntas: [],
    tareas: [],
    reglas_asignacion: []
  });
}

async function loadDefaultExamFiles() {
  try {
    currentExam = createEmptyExam();
    populateEditor();
    updateStatus("Nuevo examen creado. Comienza a agregar preguntas.");
    setEditStatus("Nuevo examen vacío — usa los botones para agregar preguntas, tareas y reglas.");
  } catch (error) {
    setEditStatus("Puedes crear uno nuevo o cargar un JSON.");
    updateStatus("Listo para cargar un examen.", false);
  }
}

async function loadExamFile(file, isApplyMode) {
  let text;
  try {
    text = await file.text();
  } catch (error) {
    const message = `No se pudo leer el archivo: ${error.message}`;
    if (isApplyMode) updateStatus(message, true);
    else setEditStatus(message, true);
    return;
  }
  loadExamText(text, file.name || "examen_local.json", isApplyMode);
}

function loadExamText(text, fileName, isApplyMode) {
  const sourceName = fileName || "examen_local.json";
  try {
    if (typeof text !== "string" || !text.trim()) {
      throw new Error("El archivo está vacío o no es un JSON válido.");
    }
    const parsed = JSON.parse(text);
    currentExam = normalizeExam(parsed);
    populateEditor();
    currentExamFileName = sourceName;
    if (isApplyMode) {
      updateStatus(`Examen cargado desde ${sourceName}.`);
      showExamStage("welcome");
    } else {
      setEditStatus(`Examen cargado desde ${sourceName} y listo para editar.`);
    }
    return true;
  } catch (error) {
    const message = `No se pudo leer el archivo: ${error.message}`;
    if (isApplyMode) updateStatus(message, true);
    else setEditStatus(message, true);
    return false;
  }
}

async function discoverKnownJsonFiles() {
  let knownNames = [];
  try {
    const res = await fetch("examenes.json", { cache: "no-store" });
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list) && list.length) {
        // Tolera entradas sin extensión (p. ej. "tercer_parcial") para que
        // el examen aparezca aunque falte el ".json" en examenes.json.
        const normalized = list
          .filter((name) => typeof name === "string")
          .map((name) => name.trim())
          .filter(Boolean)
          .map((name) => (/\.json$/i.test(name) ? name : `${name}.json`));
        knownNames = [...new Set(normalized)];
      }
    }
  } catch (e) {
    console.warn("No se encontró examenes.json, usando lista mínima.");
  }

  if (!knownNames.length) {
    knownNames = [
      "PPI.json",
      "Primer parcial Transdisciplina II.json",
      "transdisciplina 3TB.json"
    ];
  }

  const discovered = [];
  for (const name of knownNames) {
    try {
      const response = await fetch(name, { cache: "no-store" });
      if (response.ok) discovered.push({ name, relativePath: name, url: new URL(name, window.location.href).href });
    } catch (error) {
      // Ignorar archivos que no existan
    }
  }
  return discovered;
}

async function discoverAvailableExamsFromServer() {
  const candidates = [
    new URL("./", window.location.href).href,
    new URL("./", window.location.href.replace(/index\.html$/i, "")).href
  ];
  const discovered = new Set();
  for (const candidate of candidates) {
    try {
      const response = await fetch(candidate, { cache: "no-store" });
      if (!response.ok) continue;
      const html = await response.text();
      const matches = [...html.matchAll(/href=["']([^"']+)["']/g)]
        .map((match) => match[1])
        .filter((href) => /\.json$/i.test(href));
      matches.forEach((href) => discovered.add(decodeURIComponent(href.split("/").pop())));
    } catch (error) {
      console.warn("No se pudo leer la carpeta del servidor", error);
    }
  }
  return [...discovered].sort();
}

async function openFolderAndListExams() {
  try {
    const knownFiles = await discoverKnownJsonFiles();
    if (knownFiles.length) {
      elements.folderList.innerHTML = "";
      renderFolderFileList(knownFiles, false);
      updateStatus(`Se encontraron ${knownFiles.length} examen(es) JSON disponibles en la carpeta del proyecto.`);
      return;
    }
  } catch (error) {
    console.warn("No se pudo listar archivos conocidos del proyecto", error);
  }

  try {
    const discoveredFiles = await discoverAvailableExamsFromServer();
    if (discoveredFiles.length) {
      const items = discoveredFiles.map((name) => ({
        name,
        relativePath: name,
        url: new URL(name, window.location.href).href
      }));
      renderFolderFileList(items, false);
      updateStatus(`Sincronizado con el servidor: ${discoveredFiles.length} examen(es) detectados.`);
      return;
    }
  } catch (error) {
    console.warn("No se pudo listar la carpeta desde el servidor", error);
  }

  if (window.showDirectoryPicker) {
    try {
      currentDirectoryHandle = await window.showDirectoryPicker();
      const files = [];
      for await (const entry of currentDirectoryHandle.values()) {
        if (entry.kind === "file" && entry.name.toLowerCase().endsWith(".json")) {
          files.push(entry.name);
        }
      }
      renderFolderFileList(files.map((name) => ({ name, relativePath: name })), true);
      updateStatus(`Carpeta abierta. Se encontraron ${files.length} examen(es) JSON.`);
      return;
    } catch (error) {
      console.warn("No se seleccionó una carpeta", error);
    }
  }

  document.getElementById("folder-file-input").click();
}

function handleFolderFilesSelection(event) {
  const selectedFiles = Array.from(event.target.files || []).filter((file) => file.name.toLowerCase().endsWith(".json"));
  if (!selectedFiles.length) {
    elements.folderList.innerHTML = '<p class="muted">No se encontraron archivos JSON válidos en la carpeta seleccionada.</p>';
    return;
  }
  renderFolderFileList(selectedFiles.map((file) => ({
    name: file.name,
    relativePath: file.webkitRelativePath || file.name,
    file
  })), false);
  updateStatus(`Se encontraron ${selectedFiles.length} archivo(s) JSON válidos.`);
  event.target.value = "";
}

function renderFolderFileList(items, useDirectoryHandle) {
  if (!items.length) {
    elements.folderList.innerHTML = '<p class="muted">No se encontraron archivos JSON en la carpeta seleccionada.</p>';
    return;
  }
  elements.folderList.innerHTML = '<h3>Exámenes disponibles</h3>' + items.map((item, index) => `
    <div class="list-item">
      <span>${escapeHtml(item.relativePath || item.name)}</span>
      <button class="secondary" data-file-index="${index}" data-file-name="${escapeAttribute(item.name)}">Cargar</button>
    </div>`).join("");
  elements.folderList.querySelectorAll("button[data-file-name]").forEach((button) => button.addEventListener("click", async () => {
    const index = Number(button.getAttribute("data-file-index"));
    const fileName = button.getAttribute("data-file-name");
    const item = items[index];
    if (useDirectoryHandle) {
      const fileHandle = await currentDirectoryHandle.getFileHandle(fileName);
      const file = await fileHandle.getFile();
      loadExamFile(file, true);
    } else if (item?.url) {
      try {
        const response = await fetch(item.url, { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const text = await response.text();
        loadExamText(text, item.name, true);
      } catch (error) {
        updateStatus(`No se pudo cargar ${item.name} desde la carpeta del proyecto: ${error.message}`, true);
      }
    } else {
      const file = item?.file;
      if (file) {
        loadExamFile(file, true);
      }
    }
  }));
}

function downloadTemplate() {
  downloadJsonFile(defaultTemplate, "plantilla_examen.json");
}

function downloadCurrentExam() {
  const payload = serializeCurrentExam();
  downloadJsonFile(payload, currentExamFileName);
  setEditStatus(`Examen descargado como ${currentExamFileName}.`);
}

function downloadLatestResultJson() {
  if (!latestResultPayload) {
    elements.resultsImportStatus.textContent = "No hay resultados disponibles para descargar aún.";
    updateStatus("No hay resultados disponibles para descargar aún.", true);
    return;
  }
  const filename = `${(latestResultPayload.studentName || "estudiante").replace(/\s+/g, "_")}_examen.json`;
  downloadJsonFile(latestResultPayload, filename);
  updateStatus(`Examen exportado como ${filename}. Envía ese archivo al docente.`);
}

async function handleImportedResultsSelection(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = parseResultText(text);
    latestResultPayload = normalizeResultPayload(parsed);
    restoreMissingOpenAnswerData(latestResultPayload);
    renderImportedResults(latestResultPayload);
    elements.resultsImportStatus.textContent = `Resultados cargados desde ${file.name}.`;
    updateStatus(`Resultados cargados desde ${file.name}.`);
    event.target.value = "";
  } catch (error) {
    elements.resultsImportStatus.textContent = `No se pudo leer el archivo: ${error.message}`;
    updateStatus(`No se pudo leer el archivo: ${error.message}`, true);
    event.target.value = "";
  }
}
