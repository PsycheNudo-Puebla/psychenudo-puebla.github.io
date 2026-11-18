// ============================================================
// examen-results.js — Importación, visualización y edición
//                     de resultados
// ============================================================

function renderImportedResults(resultPayload) {
  const container = elements.resultsViewContent;
  container.innerHTML = "";

  const { examTitle, studentName, studentId, date, attemptNumber, score, earnedPoints, totalPoints, cheatCount, questions, tareas_asignadas } = resultPayload;
  const displayScore = (score && !isNaN(parseFloat(score))) ? score : (totalPoints > 0 ? ((earnedPoints / totalPoints) * 10).toFixed(1) : "0.0");

  let html = `
    <div class="results-header">
      <h2>${escapeHtml(examTitle)} — Resultados</h2>
      <p><strong>Estudiante:</strong> ${escapeHtml(studentName)} | <strong>ID:</strong> ${escapeHtml(studentId)}</p>
      <p><strong>Fecha:</strong> ${date} | <strong>Intento:</strong> #${attemptNumber}</p>
      <p><strong>Iniciado:</strong> ${resultPayload.startTimeFormatted || 'No registrada'}</p>
      <p><strong>Salidas de pantalla:</strong> ${cheatCount}</p>
      <div class="results-summary">
        <div class="result-stat primary">
          <span class="num">${displayScore}</span>
          <span class="label">Calificación /10</span>
        </div>
        <div class="result-stat">
          <span class="num">${earnedPoints}/${totalPoints}</span>
          <span class="label">Puntaje</span>
        </div>
      </div>
    </div>`;

  // Mostrar tareas asignadas si existen
  if (tareas_asignadas && tareas_asignadas.length > 0) {
    html += `
      <div class="results-section">
        <h3>📋 Tareas Asignadas</h3>
        <div class="tasks-assigned-list">
          ${tareas_asignadas.map(t => `
            <div class="task-assigned-card">
              <div class="task-assigned-name">${escapeHtml(t.nombre)}</div>
              ${t.fecha_entrega ? `<div class="task-assigned-date">📅 ${escapeHtml(t.fecha_entrega)}</div>` : ''}
              <div class="task-assigned-desc">${escapeHtml(t.descripcion || '')}</div>
              ${t.instrucciones ? `<div class="task-assigned-inst">📝 ${escapeHtml(t.instrucciones)}</div>` : ''}
              ${t.regla_que_asigno ? `<div class="task-assigned-rule">Asignada por: ${escapeHtml(t.regla_que_asigno)}</div>` : ''}
            </div>
          `).join('')}
        </div>
      </div>`;
  }

  // Listado de preguntas con campos editables de calificación
  html += `<div class="results-section"><h3>Preguntas</h3>`;
  
  questions.forEach((q, index) => {
    const statusColor = q.status.includes("✅") ? "var(--success)" : q.status.includes("❌") ? "var(--danger)" : "var(--warning)";
    html += `
      <div class="result-question" data-index="${index}">
        <div class="result-q-header">
          <span>Pregunta ${index + 1} (${q.points || 0} pts) — <span style="color:${statusColor}">${q.status}</span></span>
          <span class="result-q-type">${q.type}</span>
        </div>
        <div class="result-q-text">${escapeHtml(q.question || "")}</div>
        <div class="result-q-answer">
          <label>Respuesta del alumno:</label>
          ${q.type === "relacionar" && Array.isArray(q.studentAnswerDetails) && q.studentAnswerDetails.length > 0 ? `
          <div class="result-rel-wrap">
            <table class="result-rel-table">
              <thead><tr><th>Concepto</th><th>Respuesta del alumno</th><th>Resultado</th></tr></thead>
              <tbody>
                ${q.studentAnswerDetails.map((d) => `
                <tr>
                  <td>${escapeHtml(d.key)}</td>
                  <td>${escapeHtml(d.studentValue || "Sin respuesta")}</td>
                  <td class="${d.isSubCorrect ? "rel-ok" : "rel-bad"}">${d.isSubCorrect ? "✅ Correcta" : (d.correctValue ? `❌ — <em>${escapeHtml(d.correctValue)}</em>` : "❌ Incorrecta")}</td>
                </tr>`).join("")}
              </tbody>
            </table>
            <div class="result-rel-summary">Aciertos: ${q.correctCount ?? "?"} / ${q.totalPairs ?? q.studentAnswerDetails.length}</div>
          </div>` : `<div>${q.studentAnswer || "Sin respuesta"}</div>`}
        </div>
        ${q.type !== "relacionar" ? `
        <div class="result-q-correct">
          <label>Respuesta correcta / Guía:</label>
          <div>${escapeHtml(String(q.correctAnswer || "")).replace(/\n/g, "<br>")}</div>
        </div>` : ""}
        ${q.type === "abierta" && q.criteria ? `
        <div class="result-q-criteria">
          <label>Criterios de evaluación (rúbrica):</label>
          <div>${escapeHtml(String(q.criteria)).replace(/\n/g, "<br>")}</div>
        </div>` : ""}
        <div class="result-q-grade">
          <label>Puntos obtenidos:</label>
          <input type="number" class="grade-input" value="${q.earnedPoints ?? 0}" min="0" step="0.5" data-index="${index}" />
          <span> / ${q.points || 0}</span>
        </div>
        ${q.type === "abierta" ? `
        <div class="result-q-feedback">
          <label>Retroalimentación para el alumno:</label>
          <textarea class="feedback-input" data-index="${index}" rows="3" placeholder="Escribe aquí tu retroalimentación para esta respuesta...">${escapeAttribute(q.feedback || "")}</textarea>
        </div>` : ""}
      </div>`;
  });

  html += `</div>`;
  html += `
    <div class="results-actions">
      <button onclick="saveManualGrades()" class="btn-primary">💾 Guardar calificaciones editadas</button>
      <button onclick="exportUpdatedPdf()" class="btn-secondary">📥 Exportar PDF actualizado</button>
    </div>`;

  // Bitácora de eventos (colapsable, solo para el docente)
  const eventLog = resultPayload.eventLog;
  if (Array.isArray(eventLog) && eventLog.length > 0) {
    html += `
      <div class="results-section" style="margin-top: 20px;">
        <details style="cursor: pointer;">
          <summary style="font-weight: 700; font-size: 0.95rem; color: var(--muted); padding: 10px; background: var(--surface); border: 1px solid var(--border); border-radius: 8px;">
            📋 Bitácora del intento (${eventLog.length} eventos)
          </summary>
          <div style="margin-top: 8px; padding: 0; max-height: 300px; overflow-y: auto; border: 1px solid var(--border); border-radius: 8px;">
            <table style="width: 100%; border-collapse: collapse; font-size: 0.8rem;">
              <thead>
                <tr style="background: var(--surface); border-bottom: 1px solid var(--border);">
                  <th style="padding: 6px 8px; text-align: left; color: var(--muted);">Hora</th>
                  <th style="padding: 6px 8px; text-align: left; color: var(--muted);">Evento</th>
                  <th style="padding: 6px 8px; text-align: left; color: var(--muted);">Detalle</th>
                </tr>
              </thead>
              <tbody>
                ${eventLog.map(e => `
                  <tr style="border-bottom: 1px solid var(--border);">
                    <td style="padding: 4px 8px; white-space: nowrap; font-family: monospace;">${escapeHtml(e.time)}</td>
                    <td style="padding: 4px 8px;">
                      ${e.type === "start" ? '<span style="color:#16a34a;font-weight:700;">▶ Inicio</span>' :
                        e.type === "page" ? '<span style="color:#2563eb;">📄 Pag.</span>' :
                        e.type === "cheat" ? '<span style="color:#dc2626;font-weight:700;">⚠ Salida</span>' :
                        e.type === "resume" ? '<span style="color:#ca8a04;font-weight:700;">🔑 Recuperación</span>' :
                        e.type === "submit" ? '<span style="color:#4f46e5;font-weight:700;">■ Fin</span>' :
                        escapeHtml(e.type)}
                    </td>
                    <td style="padding: 4px 8px; color: var(--muted);">${escapeHtml(e.detail)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </details>
      </div>`;
  }

  container.innerHTML = html;
  // Ocultar las demás vistas y mostrar solo resultados
  elements.homeView.classList.add("hidden");
  elements.applyView.classList.add("hidden");
  elements.editView.classList.add("hidden");
  elements.resultsView.classList.remove("hidden");
}

/**
 * Los resultados generados antes de corregir la lectura de "guia_respuesta"
 * guardaron el texto "Sin guía de respuesta cargada." en las preguntas abiertas
 * y no guardaron los criterios de evaluación. Si el examen está cargado en la
 * app, recuperamos ambos datos emparejando el texto exacto de la pregunta.
 */
function restoreMissingOpenAnswerData(resultPayload) {
  if (!resultPayload || !Array.isArray(resultPayload.questions)) return resultPayload;
  if (!currentExam || !Array.isArray(currentExam.preguntas)) return resultPayload;
  const dataByQuestion = new Map();
  currentExam.preguntas
    .filter(q => q.tipo === "abierta")
    .forEach(q => {
      const guide = q.respuesta_correcta || q.guia_respuesta || "";
      const criteria = q.criterios_evaluacion || "";
      if (q.pregunta && (guide || criteria)) {
        dataByQuestion.set(String(q.pregunta).trim(), { guide, criteria });
      }
    });
  if (!dataByQuestion.size) return resultPayload;
  resultPayload.questions.forEach(q => {
    if (q.type !== "abierta") return;
    const examData = dataByQuestion.get(String(q.question || "").trim());
    if (!examData) return;
    const current = String(q.correctAnswer || "").trim();
    if (!current || /^Sin gu[ií]a de respuesta cargada\.?$/i.test(current)) {
      if (examData.guide) q.correctAnswer = examData.guide;
    }
    if (!q.criteria && examData.criteria) q.criteria = examData.criteria;
  });
  return resultPayload;
}

function updateQuestionGrade(index, newPoints) {
  const q = latestResultPayload.questions[index];
  if (!q) return;
  const oldEarned = q.earnedPoints || 0;
  q.earnedPoints = parseFloat(newPoints) || 0;
  latestResultPayload.earnedPoints += (q.earnedPoints - oldEarned);
  if (latestResultPayload.totalPoints > 0) {
    latestResultPayload.score = ((latestResultPayload.earnedPoints / latestResultPayload.totalPoints) * 10).toFixed(1);
  }
  elements.globalScoreDisplay.textContent = latestResultPayload.score;
  if (elements.resultsScoreDisplay) {
    elements.resultsScoreDisplay.textContent = `${latestResultPayload.earnedPoints} / ${latestResultPayload.totalPoints}`;
  }
}

async function saveManualGrades() {
  const inputs = document.querySelectorAll(".grade-input");
  inputs.forEach(input => {
    const index = parseInt(input.dataset.index);
    const newVal = input.value;
    if (!isNaN(index) && newVal !== "") {
      latestResultPayload.questions[index].earnedPoints = parseFloat(newVal) || 0;
    }
  });
  const feedbackInputs = document.querySelectorAll(".feedback-input");
  feedbackInputs.forEach(input => {
    const index = parseInt(input.dataset.index);
    if (!isNaN(index)) {
      latestResultPayload.questions[index].feedback = input.value.trim();
    }
  });
  // Una vez calificadas manualmente, las preguntas abiertas dejan de estar en "Pendiente"
  latestResultPayload.questions.forEach(q => {
    if (q.type === "abierta" && (q.status || "").includes("⏳")) {
      const earned = q.earnedPoints || 0;
      const full = q.points || 1;
      q.status = earned >= full ? "✅ Correcto" : (earned > 0 ? "🟡 Parcial" : "❌ Incorrecto");
      q.isCorrect = earned >= full;
      q.partial = earned > 0 && earned < full;
    }
  });
  // Recalcular total
  let total = 0;
  latestResultPayload.questions.forEach(q => { total += q.earnedPoints || 0; });
  latestResultPayload.earnedPoints = total;
  if (latestResultPayload.totalPoints > 0) {
    latestResultPayload.score = ((total / latestResultPayload.totalPoints) * 10).toFixed(1);
  }

  // Re-evaluar reglas de tareas si los datos del examen están disponibles en el payload
  const examData = construirExamDesdePayload(latestResultPayload);
  if (examData) {
    latestResultPayload.tareas_asignadas = evaluarReglasTareas(examData, latestResultPayload);
  }

  // Esperar a que el usuario cierre el modal antes de re-renderizar
  await showModalAlert("El total y las tareas asignadas se han recalculado.", "Calificaciones guardadas", "✅");
  renderImportedResults(latestResultPayload);
}

/**
 * Reconstruye un objeto exam (con tareas y reglas) a partir del payload de resultados.
 * Esto permite re-evaluar las reglas de asignación cuando se modifican las calificaciones.
 */
function construirExamDesdePayload(payload) {
  if (!payload) return null;
  const tareas = payload.examTareas;
  const reglas = payload.examReglasAsignacion;
  if (!Array.isArray(tareas) || !Array.isArray(reglas)) return null;
  if (tareas.length === 0 && reglas.length === 0) return null;
  return { tareas, reglas_asignacion: reglas };
}

function exportUpdatedPdf() {
  if (!latestResultPayload) return;
  saveManualGrades();
  const filename = `${latestResultPayload.studentName.replace(/\s+/g, "_")}_resultado_actualizado.pdf`;
  exportToPdf(filename);
}
