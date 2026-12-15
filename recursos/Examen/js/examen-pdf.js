// ============================================================
// examen-pdf.js — Generación de PDF (pdfmake e imprimible HTML)
// ============================================================

function buildSafariPrintDocument(reportHtml) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reporte PDF</title>
  <style>
    @page { size: A4; margin: 8mm; }
    html, body { margin: 0; padding: 0; background: white; color: #0f172a; font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { padding: 0; }
    * { box-sizing: border-box; }
    .pdf-question-block { page-break-inside: auto; break-inside: auto; }
    .pdf-question-head { page-break-inside: avoid; break-inside: avoid; }
  </style>
</head>
<body>
  <div style="width: 100%; max-width: 100%; padding: 0; margin: 0;">${reportHtml}</div>
</body>
</html>`;
}

async function exportToPdf(filename) {
  if (!latestResultPayload) return;

  const data = latestResultPayload;

  // Descargar pdfmake solo cuando se exporta.
  try { await cargarPdfMake(); } catch (e) { /* se usa la impresión como respaldo */ }

  // Si pdfMake no cargó (CDN/red bloqueada), usar la vista imprimible como respaldo.
  if (typeof pdfMake === "undefined" || !pdfMake || typeof pdfMake.createPdf !== "function") {
    const printWin = window.open("", "_blank");
    if (printWin) {
      printWin.document.write(buildSafariPrintDocument(buildPrintableReport(data)));
      printWin.document.close();
      printWin.focus();
      setTimeout(() => { try { printWin.print(); } catch (e) { /* el usuario imprime a mano */ } }, 600);
    } else {
      showModalAlert("No se pudo cargar el generador de PDF. Habilita las ventanas emergentes para imprimir tu reporte.", "PDF no disponible", "⚠️");
    }
    return { method: "print" };
  }

  const scoreBase10 = (data.score && !isNaN(parseFloat(data.score))) ? data.score : ((data.totalPoints > 0) ? ((data.earnedPoints / data.totalPoints) * 10).toFixed(1) : "0.0");
  
  // --- Preparar contenido de tareas asignadas para el PDF ---
  let tareasContent = [];
  if (data.tareas_asignadas && data.tareas_asignadas.length > 0) {
    tareasContent = [
      { canvas: [{ type: 'line', x1: 0, y1: 5, x2: 515, y2: 5, lineWidth: 2, lineColor: '#f59e0b' }] },
      { text: 'TAREAS ASIGNADAS', style: 'sectionHeader', color: '#f59e0b', margin: [0, 20, 0, 15] },
      ...data.tareas_asignadas.map((tarea, i) => ({
        margin: [0, 0, 0, 12],
        stack: [
          { text: `${i + 1}. ${tarea.nombre}`, bold: true, fontSize: 12, color: '#0f172a', margin: [0, 0, 0, 4] },
          ...(tarea.fecha_entrega ? [{ text: `Fecha de entrega: ${tarea.fecha_entrega}`, fontSize: 10, color: '#64748b', margin: [0, 0, 0, 4] }] : []),
          { text: tarea.descripcion || "Sin descripción", fontSize: 11, color: '#334155', margin: [0, 0, 0, 4] },
          ...(tarea.instrucciones ? [{ text: `Instrucciones: ${tarea.instrucciones}`, fontSize: 10, color: '#475569', italics: true }] : [])
        ]
      }))
    ];
  }

  const docDefinition = {
    pageSize: 'A4',
    pageMargins: [40, 60, 40, 60],
    content: [
      {
        columns: [
          {
            text: [
              { text: 'TestLab Pro\n', style: 'brand' },
              { text: 'REPORTE DE RESULTADOS', style: 'brandSub' }
            ]
          },
          {
            text: data.examTitle,
            style: 'examTitle',
            alignment: 'right'
          }
        ]
      },
      { canvas: [{ type: 'line', x1: 0, y1: 5, x2: 515, y2: 5, lineWidth: 2, lineColor: '#4f46e5' }] },
      {
        style: 'metaTable',
        table: {
          widths: ['auto', '*', 'auto', '*'],
          body: [
            [
              { text: 'Estudiante:', style: 'label' }, { text: data.studentName, style: 'value' },
              { text: 'Matrícula:', style: 'label' }, { text: data.studentId, style: 'value' }
            ],
            [
              { text: 'Fecha:', style: 'label' }, { text: data.date, style: 'value' },
              { text: 'Intento:', style: 'label' }, { text: `#${data.attemptNumber}`, style: 'value' }
            ],
            [
              { text: 'Iniciado:', style: 'label' }, { text: data.startTimeFormatted || 'No registrada', style: 'value' },
              { text: '', style: 'label' }, { text: '', style: 'value' }
            ]
          ]
        },
        layout: 'noBorders'
      },
      {
        table: {
          widths: ['*', '*', '*'],
          body: [
            [
              {
                stack: [
                  { text: 'CALIFICACIÓN', style: 'statLabel', alignment: 'center' },
                  { text: `${scoreBase10}/10`, style: 'statValue', alignment: 'center' }
                ],
                fillColor: '#4f46e5', color: 'white'
              },
              {
                stack: [
                  { text: 'PUNTAJE', style: 'statLabelGray', alignment: 'center' },
                  { text: `${data.earnedPoints} de ${data.totalPoints}`, style: 'statValueGray', alignment: 'center' }
                ],
                fillColor: '#f8fafc'
              },
              {
                stack: [
                  { text: 'SALIDAS', style: 'statLabelGray', alignment: 'center' },
                  { text: data.cheatCount.toString(), style: 'statValueGray', alignment: 'center', color: data.cheatCount > 0 ? '#ef4444' : '#10b981' }
                ],
                fillColor: '#f8fafc'
              }
            ]
          ]
        },
        layout: 'noBorders',
        margin: [0, 20, 0, 30]
      },
      { text: 'RESULTADOS DETALLADOS', style: 'sectionHeader' },
      ...data.questions.map((q, i) => {
        const isCorrect = q.status.includes('✅');
        const isIncorrect = q.status.includes('❌');
        const statusColor = isCorrect ? '#166534' : (isIncorrect ? '#991b1b' : '#854d0e');
        const statusBg = isCorrect ? '#dcfce7' : (isIncorrect ? '#fee2e2' : '#fef9c3');
        const cleanStatusText = q.status.replace('✅', 'CORRECTO').replace('❌', 'INCORRECTO').replace('🟡', 'PARCIAL').replace('⏳', 'PENDIENTE');
        
        return {
          margin: [0, 0, 0, 15],
          stack: [
            // Solo el encabezado es inquebrable: pdfmake 0.2.7 descarta el
            // bloque completo (incluida la tabla de relacionar) cuando un
            // contenedor unbreakable es más alto que una página.
            {
              unbreakable: true,
              stack: [
                {
                  columns: [
                    { text: `Pregunta ${i + 1}`, bold: true, fontSize: 10, color: '#64748b' },
                    { text: `${q.points} pts`, alignment: 'right', fontSize: 10, color: '#64748b' }
                  ],
                  margin: [0, 0, 0, 5]
                },
                { text: q.question, bold: true, fontSize: 12, margin: [0, 0, 0, 10] }
              ]
            },
            (q.type === 'relacionar' ? {
              fillColor: '#f8fafc',
              padding: [10, 8],
              stack: (function(){
                const out = [];
                // Usar datos estructurados si están disponibles
                const details = q.studentAnswerDetails;
                if (Array.isArray(details) && details.length > 0) {
                  // Tabla: Concepto | Respuesta | Resultado
                  out.push({
                    table: {
                      widths: ['auto', '*', 'auto'],
                      headerRows: 1,
                      body: [
                        [
                          { text: 'Concepto', bold: true, fontSize: 9, color: '#64748b', fillColor: '#f1f5f9', margin: [4, 4] },
                          { text: 'Tu respuesta', bold: true, fontSize: 9, color: '#64748b', fillColor: '#f1f5f9', margin: [4, 4] },
                          { text: 'Resultado', bold: true, fontSize: 9, color: '#64748b', fillColor: '#f1f5f9', margin: [4, 4] }
                        ],
                        ...details.map(detail => [
                          { text: detail.key, fontSize: 10, color: '#1e293b', bold: true, margin: [4, 4] },
                          {
                            text: detail.studentValue || "Sin respuesta",
                            fontSize: 10,
                            color: detail.isSubCorrect ? '#166534' : '#991b1b',
                            bold: true,
                            margin: [4, 4]
                          },
                          {
                            stack: detail.isSubCorrect
                              ? [
                                  { text: 'CORRECTO', fontSize: 9, color: '#16a34a', bold: true, margin: [4, 4] }
                                ]
                              : [
                                  { text: 'INCORRECTO', fontSize: 9, color: '#991b1b', bold: true, margin: [4, 4] },
                                  { text: `Corr: ${detail.correctValue}`, fontSize: 8, color: '#2563eb', italics: true, margin: [4, 0, 4, 4] }
                                ],
                            margin: [4, 4]
                          }
                        ])
                      ]
                    },
                    layout: {
                      hLineWidth: (i) => (i === 0 || i === 1) ? 1 : 0.5,
                      vLineWidth: () => 0.5,
                      hLineColor: () => '#e2e8f0',
                      vLineColor: () => '#e2e8f0',
                      paddingLeft: () => 4,
                      paddingRight: () => 4,
                      paddingTop: () => 4,
                      paddingBottom: () => 4
                    },
                    margin: [0, 0, 0, 8]
                  });
                  // Resumen de aciertos
                  const aciertos = details.filter(d => d.isSubCorrect).length;
                  const total = details.length;
                  out.push({
                    text: `Aciertos: ${aciertos}/${total}`,
                    fontSize: 10,
                    bold: true,
                    color: aciertos === total ? '#16a34a' : (aciertos > 0 ? '#ca8a04' : '#991b1b'),
                    margin: [0, 4, 0, 0]
                  });
                } else {
                  // Fallback: mostrar HTML limpio
                  out.push({ text: cleanHtmlForPdf(q.studentAnswer), fontSize: 11, color: '#1e293b' });
                }
                return out;
              })()
            } : {
              fillColor: '#f8fafc',
              stack: [
                { text: 'TU RESPUESTA:', fontSize: 8, bold: true, color: '#64748b', margin: [0, 0, 0, 2] },
                { text: cleanHtmlForPdf(q.studentAnswer), fontSize: 11, color: '#1e293b' }
              ],
              padding: [10, 8]
            }),
            ...(q.type !== 'relacionar' ? [{
              fillColor: '#f0f7ff',
              stack: [
                { text: 'GUÍA / RESPUESTA CORRECTA:', fontSize: 8, bold: true, color: '#4f46e5', margin: [0, 0, 0, 2] },
                { text: cleanHtmlForPdf(q.correctAnswer), fontSize: 10, color: '#1e40af' }
              ],
              padding: [10, 8],
              margin: [0, 5, 0, 5]
            }] : []),
            ...(q.type === 'abierta' && q.criteria ? [{
              fillColor: '#fffbeb',
              stack: [
                { text: 'CRITERIOS DE EVALUACIÓN (RÚBRICA):', fontSize: 8, bold: true, color: '#b45309', margin: [0, 0, 0, 2] },
                { text: cleanHtmlForPdf(q.criteria), fontSize: 10, color: '#92400e' }
              ],
              padding: [10, 8],
              margin: [0, 0, 0, 5]
            }] : []),
            ...(q.type === 'abierta' && q.feedback ? [{
              fillColor: '#fbf7ff',
              stack: [
                { text: 'RETROALIMENTACIÓN DEL DOCENTE:', fontSize: 8, bold: true, color: '#8b5cf6', margin: [0, 0, 0, 2] },
                { text: q.feedback, fontSize: 10, color: '#6d28d9' }
              ],
              padding: [10, 8],
              margin: [0, 5, 0, 5]
            }] : []),
            {
              text: `${cleanStatusText} (${q.earnedPoints} pts)`,
              alignment: 'right',
              bold: true,
              fontSize: 10,
              color: statusColor,
              background: statusBg,
              margin: [0, 5, 0, 0]
            }
          ]
        };
      }),
      // --- Sección de Tareas Asignadas ---
      ...tareasContent,
      // --- Declaración de conformidad y firma del estudiante ---
      { canvas: [{ type: 'line', x1: 0, y1: 5, x2: 515, y2: 5, lineWidth: 2, lineColor: '#4f46e5' }], margin: [0, 30, 0, 0] },
      { text: 'DECLARACIÓN DEL ESTUDIANTE', style: 'sectionHeader', margin: [0, 12, 0, 8] },
      { text: 'He revisado mi examen y manifiesto estar de acuerdo con la calificación obtenida. Confirmo que las respuestas registradas en este reporte corresponden a mi trabajo durante el examen.', fontSize: 10, color: '#334155', margin: [0, 0, 0, 24] },
      {
        stack: [
          { text: 'ESTUDIANTE', fontSize: 9, bold: true, color: '#64748b' },
          { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 260, y2: 0, lineWidth: 0.7, lineColor: '#94a3b8' }], margin: [0, 26, 0, 4] },
          { text: data.studentName, fontSize: 11, bold: true },
          { text: 'Firma de conformidad', fontSize: 9, color: '#64748b' }
        ]
      }
    ],
    styles: {
      brand: { fontSize: 22, bold: true, color: '#4f46e5' },
      brandSub: { fontSize: 9, bold: true, color: '#64748b', letterSpacing: 1 },
      examTitle: { fontSize: 14, bold: true, color: '#1e293b' },
      metaTable: { margin: [0, 15, 0, 0] },
      label: { fontSize: 10, color: '#64748b' },
      value: { fontSize: 10, bold: true },
      statLabel: { fontSize: 9, bold: true, margin: [0, 10, 0, 0] },
      statValue: { fontSize: 24, bold: true, margin: [0, 0, 0, 10] },
      statLabelGray: { fontSize: 9, bold: true, color: '#64748b', margin: [0, 10, 0, 0] },
      statValueGray: { fontSize: 18, bold: true, color: '#1e293b', margin: [0, 0, 0, 10] },
      sectionHeader: { fontSize: 14, bold: true, color: '#1e293b', margin: [0, 0, 0, 15] }
    },
    defaultStyle: { font: 'Roboto' }
  };

  // En iPhone/iPad la descarga con pdfmake no es confiable: se abre la vista
  // de impresión en una pestaña nueva (el usuario ya pulsó "Descargar").
  if (isSafariLikeBrowser()) {
    const printWin = window.open("", "_blank");
    if (printWin) {
      printWin.document.write(buildSafariPrintDocument(buildPrintableReport(data)));
      printWin.document.close();
      printWin.focus();
      setTimeout(() => { try { printWin.print(); } catch (e) { /* el usuario imprime a mano */ } }, 600);
      return { method: "print" };
    }
  }

  return new Promise((resolve) => {
    pdfMake.createPdf(docDefinition).getBlob((blob) => {
      triggerFileDownload(filename, blob);
      resolve({ method: "download" });
    });
  });
}

function buildPrintableReport(resultPayload) {
      const { examTitle: title, studentName: name, studentId: id, date, startTimeFormatted, attemptNumber, score, earnedPoints, totalPoints, cheatCount, questions, tareas_asignadas } = resultPayload;
  const displayScore = (score && !isNaN(parseFloat(score))) ? score : (totalPoints > 0 ? ((earnedPoints / totalPoints) * 10).toFixed(1) : "0.0");
  const hasPendingAbierta = Array.isArray(questions) && questions.some(q => q.type === "abierta" && (q.status || "").includes("⏳"));

  // Generar HTML de tareas asignadas
  let tareasHtml = "";
  if (tareas_asignadas && tareas_asignadas.length > 0) {
    tareasHtml = `
      <div class="tareas-asignadas-pdf" style="margin-top: 30px; padding-top: 20px; border-top: 2px solid #f59e0b;">
        <h3 style="color: #f59e0b; font-size: 16px; margin-bottom: 15px; text-transform: uppercase; letter-spacing: 0.5px;">Tareas Asignadas</h3>
        ${tareas_asignadas.map((t, i) => `
          <div class="tarea-pdf-item" style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin-bottom: 10px; background: #fcfdff; page-break-inside: avoid;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
              <div class="tarea-nombre" style="font-weight: bold; font-size: 13px; color: #0f172a;">${escapeHtml(t.nombre)}</div>
              ${t.fecha_entrega ? `<span style="font-size: 11px; color: #64748b; white-space: nowrap;">Entrega: ${escapeHtml(t.fecha_entrega)}</span>` : ''}
            </div>
            <div class="tarea-desc" style="font-size: 12px; color: #334155; margin-top: 6px; padding: 8px; background: #f8fafc; border-radius: 6px;">
              ${escapeHtml(t.descripcion || "Sin descripción")}
            </div>
            ${t.instrucciones ? `<div style="font-size: 11px; color: #475569; margin-top: 6px; font-style: italic;">Instrucciones: ${escapeHtml(t.instrucciones)}</div>` : ''}
            ${t.regla_que_asigno ? `<div style="font-size: 10px; color: #94a3b8; margin-top: 4px;">Asignada por: ${escapeHtml(t.regla_que_asigno)}</div>` : ''}
          </div>
        `).join('')}
      </div>`;
  }

  return `
    <div style="font-family: 'Segoe UI', Tahoma, Helvetica, Arial, sans-serif; color: #0f172a; width: 170mm; max-width: 170mm; min-width: 170mm; padding: 0 3mm; margin: 0 auto; background: #ffffff; line-height: 1.6; box-sizing: border-box; overflow-wrap: anywhere; word-break: break-word; page-break-inside: auto;">
      <table style="width: 100%; border-bottom: 3px solid #4f46e5; padding-bottom: 15px; margin-bottom: 25px;">
        <tr>
          <td>
            <h1 style="font-size: 26px; margin: 0; color: #4f46e5; letter-spacing: -0.5px;">TestLab Pro</h1>
            <p style="margin: 3px 0 0 0; font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 1.5px; font-weight: bold;">Reporte de Resultados</p>
          </td>
          <td style="text-align: right; vertical-align: bottom;">
            <p style="margin: 0; font-size: 16px; font-weight: 700; color: #1e293b;">${escapeHtml(title)}</p>
          </td>
        </tr>
      </table>

      <div style="margin-bottom: 30px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #64748b;">Estudiante:</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; font-weight: 600;">${escapeHtml(name)}</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #64748b; text-align: right;">Matrícula:</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; font-weight: 600; text-align: right;">${escapeHtml(id)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #64748b;">Fecha:</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; font-weight: 600;">${escapeHtml(date)}</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #64748b; text-align: right;">Intento:</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; font-weight: 600; text-align: right;">#${attemptNumber}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748b;">Iniciado:</td>
            <td style="padding: 8px 0; font-weight: 600;">${escapeHtml(startTimeFormatted || 'No registrada')}</td>
            <td style="padding: 8px 0; color: #64748b;"></td>
            <td style="padding: 8px 0;"></td>
          </tr>
        </table>
      </div>

      <table style="width: 100%; border-collapse: separate; border-spacing: 8px; margin-bottom: 40px; table-layout: fixed;">
        <tr>
          <td style="width: 33.33%; background-color: #4f46e5; color: white; padding: 20px; border-radius: 12px; text-align: center; box-shadow: 0 4px 6px rgba(79, 70, 229, 0.1);">
            <p style="margin: 0; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; font-weight: bold; opacity: 0.9;">Calificación</p>
            <div style="font-size: 32px; font-weight: 800; margin-top: 5px;">${displayScore}<span style="font-size: 14px; font-weight: 400; opacity: 0.7;">/10</span></div>
          </td>
          <td style="width: 33.33%; background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 20px; border-radius: 12px; text-align: center;">
            <p style="margin: 0; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; font-weight: bold; color: #64748b;">Puntaje</p>
            <div style="font-size: 22px; font-weight: 700; margin-top: 5px; color: #1e293b;">${earnedPoints}<span style="font-size: 14px; font-weight: 400; color: #94a3b8;"> de ${totalPoints}</span></div>
          </td>
          <td style="width: 33.33%; background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 20px; border-radius: 12px; text-align: center;">
            <p style="margin: 0; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; font-weight: bold; color: #64748b;">Salidas</p>
            <div style="font-size: 22px; font-weight: 700; margin-top: 5px; color: ${cheatCount > 0 ? '#ef4444' : '#10b981'};">${cheatCount}</div>
          </td>
        </tr>
      </table>

      <div style="margin-top: 20px;">
        <h3 style="font-size: 18px; color: #1e293b; border-left: 4px solid #4f46e5; padding-left: 12px; margin-bottom: 20px; text-transform: uppercase; letter-spacing: 0.5px;">Resultados Detallados</h3>
        ${questions.map((q, index) => {
            let studentAnswerContent;
            if (q.type === "relacionar") {
                const details = q.studentAnswerDetails;
                if (Array.isArray(details) && details.length > 0) {
                    const aciertos = details.filter(d => d.isSubCorrect).length;
                    const total = details.length;
                    studentAnswerContent = `
                        <table style="width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 12px;">
                            <thead>
                                <tr style="background-color: #f1f5f9;">
                                    <th style="padding: 6px 8px; border: 1px solid #e2e8f0; text-align: left; font-size: 10px; color: #64748b; text-transform: uppercase;">Concepto</th>
                                    <th style="padding: 6px 8px; border: 1px solid #e2e8f0; text-align: left; font-size: 10px; color: #64748b; text-transform: uppercase;">Tu respuesta</th>
                                    <th style="padding: 6px 8px; border: 1px solid #e2e8f0; text-align: center; font-size: 10px; color: #64748b; text-transform: uppercase; width: 100px;">Resultado</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${details.map(d => `
                                    <tr>
                                        <td style="padding: 6px 8px; border: 1px solid #e2e8f0; font-weight: 700; color: #1e293b;">${escapeHtml(d.key)}</td>
                                        <td style="padding: 6px 8px; border: 1px solid #e2e8f0; font-weight: 600; color: ${d.isSubCorrect ? '#166534' : '#991b1b'};">${escapeHtml(d.studentValue || 'Sin respuesta')}</td>
                                        <td style="padding: 6px 8px; border: 1px solid #e2e8f0; text-align: center;">
                                            ${d.isSubCorrect
                                                ? '<span style="color: #16a34a; font-weight: 800;">✅ Correcto</span>'
                                                : `<span style="color: #991b1b; font-weight: 800;">❌ Incorrecto</span><br><span style="color: #2563eb; font-size: 11px; font-style: italic;">→ ${escapeHtml(d.correctValue)}</span>`
                                            }
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                        <div style="font-weight: bold; font-size: 12px; color: ${aciertos === total ? '#16a34a' : (aciertos > 0 ? '#ca8a04' : '#991b1b')}; margin-top: 4px;">
                            Aciertos: ${aciertos}/${total}
                        </div>`;
                } else if (typeof q.studentAnswer === 'string') {
                    studentAnswerContent = q.studentAnswer;
                } else {
                    studentAnswerContent = 'Sin respuesta';
                }
            } else {
                studentAnswerContent = (typeof q.studentAnswer === 'string') ? q.studentAnswer : 'Sin respuesta';
            }

            // Una tabla de relacionar es más alta que una página: si el bloque
            // es inquebrable, el navegador lo descarta al imprimir.
            const blockBreak = (q.type === 'relacionar') ? 'auto' : 'avoid';
            return `
                <div class="pdf-question-block" style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 15px; margin: 0 0 20px 0; background-color: #fcfdff; page-break-inside: auto; break-inside: auto; display: block; clear: both; position: relative; overflow: visible; box-sizing: border-box; max-width: 100%;">
                    <div class="pdf-question-head" style="border-bottom: 1px solid #f1f5f9; padding-bottom: 8px; margin-bottom: 12px; overflow: hidden; page-break-inside: avoid; break-inside: avoid;">
                        <span style="float: left; font-weight: bold; color: #1e293b;">Pregunta ${index + 1}</span>
                        <span style="float: right; font-size: 11px; color: #64748b; font-weight: bold;">${q.points} pts</span>
                    </div>
                    <div style="margin: 0 0 15px 0; font-size: 14px; color: #0f172a; font-weight: 500; overflow-wrap: anywhere; word-break: break-word;">${escapeHtml(q.question)}</div>
                    <div style="margin-bottom: 12px; padding: 10px; background-color: #f8fafc; border-radius: 6px; font-size: 13px; page-break-inside: ${blockBreak}; break-inside: ${blockBreak};">
                        <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; margin-bottom: 4px; font-weight: bold;">Tu respuesta:</div>
                        <div style="color: #1e293b;">${studentAnswerContent}</div>
                    </div>
                    <div style="margin-bottom: 12px; padding: 10px 10px 15px 10px; background-color: #f0f7ff; border-radius: 6px; font-size: ${q.type === "abierta" ? '12px' : '13px'}; border-left: 3px solid #4f46e5; page-break-inside: ${blockBreak}; break-inside: ${blockBreak}; overflow-wrap: anywhere; word-break: break-word; line-height: 1.5; min-height: 40px;">
                        <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: #4f46e5; margin-bottom: 4px; font-weight: bold;">
                            ${q.type === "abierta" ? "Guía de respuesta / Respuesta esperada" : (q.type === 'relacionar' ? 'Relación correcta de conceptos:' : 'Respuesta correcta:')}
                        </div>
                        <div style="color: #1e40af; overflow-wrap: anywhere; word-break: break-word; padding-bottom: 5px;">
                            ${q.type === 'relacionar' && Array.isArray(q.studentAnswerDetails) && q.studentAnswerDetails.length > 0
                                ? `<table style="width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px;">
                                    <tbody>
                                        ${q.studentAnswerDetails.map(d => `
                                            <tr>
                                                <td style="padding: 4px 8px; border-bottom: 1px solid #e2e8f0; font-weight: 700; color: #1e293b; width: 120px;">${escapeHtml(d.key)}</td>
                                                <td style="padding: 4px 8px; border-bottom: 1px solid #e2e8f0; color: #4f46e5;">→ ${escapeHtml(d.correctValue)}</td>
                                            </tr>
                                        `).join('')}
                                    </tbody>
                                </table>`
                                : (escapeHtml(String(q.correctAnswer || "")).replace(/\n/g, "<br>"))
                            }
                        </div>
                    </div>
                    ${q.type === "abierta" && q.criteria ? `
                    <div style="margin-bottom: 12px; padding: 10px 10px 15px 10px; background-color: #fffbeb; border-radius: 6px; font-size: 12px; border-left: 3px solid #f59e0b; page-break-inside: avoid; break-inside: avoid; overflow-wrap: anywhere; word-break: break-word; line-height: 1.5;">
                        <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: #b45309; margin-bottom: 4px; font-weight: bold;">Criterios de evaluación (rúbrica):</div>
                        <div style="color: #92400e; overflow-wrap: anywhere; word-break: break-word;">${escapeHtml(q.criteria).replace(/\n/g, "<br>")}</div>
                    </div>` : ""}
                    <div style="text-align: right; margin-top: 5px; page-break-inside: avoid; break-inside: avoid;">
                        <span style="font-size: 12px; font-weight: bold; padding: 4px 12px; border-radius: 20px; display: inline-block; ${q.isCorrect === true ? 'background-color: #dcfce7; color: #166534;' : (q.isCorrect === false ? 'background-color: #fee2e2; color: #991b1b;' : 'background-color: #fef9c3; color: #854d0e;')}">
                            ${q.status}
                        </span>
                    </div>
                    ${q.type === "abierta" && q.feedback ? `
                    <div style="margin-top: 12px; padding: 10px 10px 15px 10px; background-color: #fbf7ff; border-radius: 6px; border-left: 3px solid #8b5cf6; page-break-inside: avoid; break-inside: avoid; overflow-wrap: anywhere; word-break: break-word; line-height: 1.5; min-height: 30px;">
                        <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: #8b5cf6; margin-bottom: 4px; font-weight: bold;">Retroalimentación del docente:</div>
                        <div style="color: #6d28d9; overflow-wrap: anywhere; word-break: break-word;">${escapeHtml(q.feedback).replace(/\n/g, "<br>")}</div>
                    </div>` : ""}
                </div>
            `;
        }).join("")}
      </div>

      ${tareasHtml}

      <div style="margin-top: 40px; padding-top: 20px; border-top: 2px solid #4f46e5; page-break-inside: avoid; break-inside: avoid;">
        <h3 style="margin: 0 0 8px 0; font-size: 15px; color: #1e293b; text-transform: uppercase; letter-spacing: 0.5px;">Declaración del estudiante</h3>
        <p style="margin: 0 0 24px 0; font-size: 12px; color: #334155;">He revisado mi examen y manifiesto estar de acuerdo con la calificación obtenida. Confirmo que las respuestas registradas en este reporte corresponden a mi trabajo durante el examen.</p>
        <div style="width: 55%;">
          <div style="font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: bold;">Estudiante</div>
          <div style="border-bottom: 1px solid #94a3b8; height: 34px; margin: 8px 0 4px 0;"></div>
          <div style="font-weight: 700; color: #0f172a;">${escapeHtml(name)}</div>
          <div style="font-size: 10px; color: #64748b; margin-top: 2px;">Firma de conformidad</div>
        </div>
      </div>

      <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #f1f5f9; text-align: center; color: #94a3b8; font-size: 11px; font-style: italic; page-break-inside: avoid; break-inside: avoid;">
        ${hasPendingAbierta ? 'Este documento es un comprobante oficial de evaluación. Las respuestas abiertas requieren revisión manual por parte del docente.' : 'Este documento es un comprobante oficial de evaluación.'}
        <br>Generado por TestLab Pro &copy; ${new Date().getFullYear()}
        <div style="height: 100px; display: block; clear: both; width: 100%;"></div>
      </div>
    </div>`;
}

// ============================================================
// EXPORTACIÓN DEL EXAMEN EN FORMATO PARA COORDINACIÓN
// (versión en blanco y versión con respuestas)
// ============================================================

const EXAM_PDF_TYPES = {
  opcion_multiple: { label: "OPCIÓN MÚLTIPLE", color: "#4f46e5" },
  vf: { label: "VERDADERO / FALSO", color: "#0891b2" },
  relacionar: { label: "RELACIONAR", color: "#7c3aed" },
  abierta: { label: "RESPUESTA ABIERTA", color: "#b45309" },
  matematica: { label: "MATEMÁTICA", color: "#059669" }
};

const EXAM_PDF_NO_BORDER_LAYOUT = {
  hLineWidth: () => 0,
  vLineWidth: () => 0,
  paddingLeft: () => 0,
  paddingRight: () => 0,
  paddingTop: () => 1,
  paddingBottom: () => 1
};

function examLetterForIndex(index) {
  let n = Math.max(0, Number(index) || 0);
  let result = "";
  do {
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return result;
}

function formatExamPoints(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2)));
}

function getExamQuestionPoints(question) {
  const table = (currentExam && currentExam.puntos_distribucion) || {};
  const value = Number(table[question && question.tipo]);
  return Number.isFinite(value) ? value : 1;
}

/**
 * Devuelve los reactivos que se incluirán en el PDF.
 * Por defecto respeta la distribución configurada (lo que realmente
 * integra el examen). Con includeWholeBank=true exporta todo el banco.
 */
function getExamExportQuestions(includeWholeBank = false) {
  if (!currentExam || !Array.isArray(currentExam.preguntas) || !currentExam.preguntas.length) return [];
  const all = currentExam.preguntas;
  if (includeWholeBank) return [...all];

  const types = ["opcion_multiple", "vf", "relacionar", "abierta", "matematica"];
  const distribution = currentExam.distribucion || {};
  const configuredTotal = types.reduce((sum, type) => sum + Math.max(0, Number(distribution[type]) || 0), 0);
  if (configuredTotal <= 0) return [...all];

  const selected = [];
  types.forEach((type) => {
    const count = Math.max(0, Number(distribution[type]) || 0);
    if (!count) return;
    const pool = all.filter((q) => (q.tipo || "opcion_multiple") === type);
    selected.push(...pool.slice(0, count));
  });
  return selected.length ? selected : [...all];
}

function getRelacionarExportData(question) {
  const entries = Object.entries((question && question.opciones) || {});
  const uniqueValues = [...new Set(entries.map(([, value]) => String(value == null ? "" : value)))]
    .sort((a, b) => a.localeCompare(b, "es"));
  const letterByValue = new Map();
  uniqueValues.forEach((value, index) => letterByValue.set(value, examLetterForIndex(index)));
  return {
    entries,
    options: uniqueValues.map((value, index) => ({ letter: examLetterForIndex(index), value })),
    letterFor: (value) => letterByValue.get(String(value == null ? "" : value)) || "—"
  };
}

function getExamObjectiveAnswer(question) {
  const type = (question && question.tipo) || "opcion_multiple";
  if (type === "opcion_multiple") {
    const options = Array.isArray(question.opciones) ? question.opciones : [];
    const correct = String(question.respuesta_correcta == null ? "" : question.respuesta_correcta).trim();
    const index = options.findIndex((option) => String(option).trim() === correct);
    return index >= 0 ? `${examLetterForIndex(index)}) ${question.respuesta_correcta}` : (correct || "Sin respuesta registrada");
  }
  if (type === "vf") return String(question.respuesta_correcta || "Verdadero");
  if (type === "matematica") return String(question.respuesta_correcta == null ? "Sin respuesta registrada" : question.respuesta_correcta);
  if (type === "abierta") return cleanHtmlForPdf(question.respuesta_correcta || "") || "Sin respuesta esperada registrada.";
  return "";
}

function buildExamPdfFileName(withAnswers, includeWholeBank) {
  const raw = (currentExam && currentExam.titulo) || "examen";
  const clean = String(raw)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 90);
  const base = clean || "examen";
  const suffix = withAnswers ? "con_respuestas" : "en_blanco";
  return `${base}_${suffix}${includeWholeBank ? "_banco_completo" : ""}.pdf`;
}

function buildExamAnswerLinesPdf(count = 5) {
  return {
    table: {
      widths: ["*"],
      body: Array.from({ length: count }, () => [{ text: " " }])
    },
    layout: {
      hLineWidth: () => 0.5,
      vLineWidth: () => 0,
      hLineColor: () => "#cbd5e1",
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 9,
      paddingBottom: () => 9
    },
    margin: [26, 4, 0, 0]
  };
}

function buildExamAnswerBoxPdf(title, text, fillColor, titleColor, textColor) {
  return {
    table: {
      widths: ["*"],
      body: [[{
        stack: [
          { text: title, fontSize: 7.5, bold: true, color: titleColor, characterSpacing: 0.4, margin: [0, 0, 0, 3] },
          { text: text, fontSize: 9, color: textColor }
        ],
        fillColor,
        margin: [8, 6, 8, 6]
      }]]
    },
    layout: "noBorders",
    margin: [26, 8, 0, 0]
  };
}

function buildExamQuestionPdfBlock(question, index, withAnswers) {
  const type = (question && question.tipo) || "opcion_multiple";
  const meta = EXAM_PDF_TYPES[type] || EXAM_PDF_TYPES.opcion_multiple;
  const points = getExamQuestionPoints(question);
  const questionText = cleanHtmlForPdf(question.pregunta || "") || "Sin texto de pregunta.";
  // Mantiene el encabezado junto al texto de la pregunta. En reactivos
  // excepcionalmente largos se permite dividir para no perder contenido.
  const keepHeaderTogether = questionText.length <= 1200;
  const stack = [
    {
      unbreakable: keepHeaderTogether,
      stack: [
        {
          columns: [
            { width: 26, text: `${index + 1}.`, bold: true, fontSize: 11, color: meta.color },
            { width: "*", text: meta.label, fontSize: 7.5, bold: true, color: meta.color, characterSpacing: 0.4, margin: [0, 3, 0, 0] },
            { width: "auto", text: `${formatExamPoints(points)} pts`, fontSize: 8.5, bold: true, color: "#64748b", alignment: "right" }
          ],
          margin: [0, 0, 0, 3]
        },
        {
          text: questionText,
          fontSize: 10.5,
          color: "#0f172a",
          margin: [26, 0, 0, 4]
        }
      ]
    }
  ];

  if (type === "opcion_multiple") {
    const options = Array.isArray(question.opciones) ? question.opciones : [];
    const correct = String(question.respuesta_correcta == null ? "" : question.respuesta_correcta).trim();
    if (options.length) {
      const body = options.map((option, optionIndex) => {
        const isCorrect = withAnswers && String(option).trim() === correct;
        const letterCell = {
          text: `${examLetterForIndex(optionIndex)})`,
          bold: true,
          fontSize: 9.5,
          color: isCorrect ? "#166534" : "#475569",
          margin: [0, 2, 0, 2]
        };
        const optionCell = {
          text: String(option == null ? "" : option),
          fontSize: 9.5,
          color: isCorrect ? "#166534" : "#0f172a",
          bold: isCorrect,
          margin: [2, 2, 0, 2]
        };
        if (isCorrect) optionCell.fillColor = "#dcfce7";
        return [letterCell, optionCell];
      });
      stack.push({
        table: { widths: [18, "*"], body },
        layout: EXAM_PDF_NO_BORDER_LAYOUT,
        margin: [26, 1, 0, 0]
      });
    } else {
      stack.push({ text: "(Sin opciones registradas)", fontSize: 9, italics: true, color: "#94a3b8", margin: [26, 2, 0, 0] });
    }
  } else if (type === "vf") {
    const correct = String(question.respuesta_correcta || "Verdadero");
    const body = ["Verdadero", "Falso"].map((value, optionIndex) => {
      const isCorrect = withAnswers && correct === value;
      const labelCell = {
        text: `${examLetterForIndex(optionIndex)})`,
        bold: true,
        fontSize: 9.5,
        color: isCorrect ? "#166534" : "#475569",
        margin: [0, 2, 0, 2]
      };
      const valueCell = {
        text: value,
        fontSize: 9.5,
        color: isCorrect ? "#166534" : "#0f172a",
        bold: isCorrect,
        margin: [2, 2, 0, 2]
      };
      if (isCorrect) valueCell.fillColor = "#dcfce7";
      return [labelCell, valueCell];
    });
    stack.push({
      table: { widths: [18, "*"], body },
      layout: EXAM_PDF_NO_BORDER_LAYOUT,
      margin: [26, 1, 0, 0]
    });
  } else if (type === "relacionar") {
    const data = getRelacionarExportData(question);
    if (data.entries.length) {
      const body = [
        [
          { text: "#", fontSize: 7.5, bold: true, color: "#64748b", fillColor: "#f1f5f9", margin: [4, 3] },
          { text: "Concepto", fontSize: 7.5, bold: true, color: "#64748b", fillColor: "#f1f5f9", margin: [4, 3] },
          { text: "Respuesta", fontSize: 7.5, bold: true, color: "#64748b", fillColor: "#f1f5f9", margin: [4, 3], alignment: "center" }
        ],
        ...data.entries.map(([key, value], pairIndex) => [
          { text: `${pairIndex + 1}.`, fontSize: 9, color: "#475569", margin: [4, 3] },
          { text: String(key == null ? "" : key), fontSize: 9, color: "#0f172a", margin: [4, 3] },
          withAnswers
            ? { text: data.letterFor(value), fontSize: 9.5, bold: true, color: "#166534", alignment: "center", margin: [4, 3] }
            : { text: "__________", fontSize: 9, color: "#94a3b8", alignment: "center", margin: [4, 3] }
        ])
      ];
      stack.push({
        table: { widths: ["auto", "*", "auto"], headerRows: 1, body },
        layout: {
          hLineWidth: () => 0.5,
          vLineWidth: () => 0.5,
          hLineColor: () => "#e2e8f0",
          vLineColor: () => "#e2e8f0",
          paddingLeft: () => 4,
          paddingRight: () => 4,
          paddingTop: () => 3,
          paddingBottom: () => 3
        },
        margin: [26, 2, 0, 6]
      });
      stack.push({ text: "Opciones para relacionar:", fontSize: 8, bold: true, color: "#64748b", margin: [26, 2, 0, 3] });
      stack.push({
        table: {
          widths: ["auto", "*"],
          body: data.options.map((option) => [
            { text: `${option.letter})`, fontSize: 9, bold: true, color: "#475569", margin: [0, 1] },
            { text: option.value, fontSize: 9, color: "#0f172a", margin: [2, 1] }
          ])
        },
        layout: EXAM_PDF_NO_BORDER_LAYOUT,
        margin: [26, 0, 0, 0]
      });
    } else {
      stack.push({ text: "(Sin relaciones registradas)", fontSize: 9, italics: true, color: "#94a3b8", margin: [26, 2, 0, 0] });
    }
  } else if (type === "abierta") {
    stack.push(buildExamAnswerLinesPdf(withAnswers ? 4 : 6));
    if (withAnswers) {
      const guide = cleanHtmlForPdf(question.respuesta_correcta || "") || "Sin respuesta esperada registrada.";
      stack.push(buildExamAnswerBoxPdf("RESPUESTA ESPERADA / GUÍA DE CALIFICACIÓN", guide, "#f0fdf4", "#166534", "#14532d"));
      if (question.criterios_evaluacion) {
        stack.push(buildExamAnswerBoxPdf(
          "CRITERIOS DE EVALUACIÓN (RÚBRICA)",
          cleanHtmlForPdf(question.criterios_evaluacion),
          "#fffbeb",
          "#b45309",
          "#92400e"
        ));
      }
    }
  } else if (type === "matematica") {
    stack.push({ text: "Resultado: ____________________", fontSize: 10, color: "#0f172a", margin: [26, 4, 0, 0] });
    stack.push({ text: "Procedimiento:", fontSize: 9, bold: true, color: "#64748b", margin: [26, 8, 0, 0] });
    stack.push(buildExamAnswerLinesPdf(3));
    if (withAnswers) {
      stack.push(buildExamAnswerBoxPdf(
        "RESPUESTA CORRECTA",
        String(question.respuesta_correcta == null ? "Sin respuesta registrada." : question.respuesta_correcta),
        "#f0fdf4",
        "#166534",
        "#14532d"
      ));
    }
  }

  stack.push({
    canvas: [{ type: "line", x1: 0, y1: 0, x2: 475, y2: 0, lineWidth: 0.5, lineColor: "#e2e8f0" }],
    margin: [26, 14, 0, 0]
  });

  return { stack, margin: [0, 0, 0, 12] };
}

function buildExamAnswerKeyPdfTable(questions) {
  const rows = [
    [
      { text: "#", fontSize: 8, bold: true, color: "#64748b", fillColor: "#f1f5f9", margin: [4, 4] },
      { text: "Respuesta correcta", fontSize: 8, bold: true, color: "#64748b", fillColor: "#f1f5f9", margin: [4, 4] }
    ]
  ];
  questions.forEach((question, index) => {
    let answer = "";
    if (question.tipo === "opcion_multiple" || question.tipo === "vf" || question.tipo === "matematica") {
      answer = getExamObjectiveAnswer(question);
    } else if (question.tipo === "relacionar") {
      const data = getRelacionarExportData(question);
      answer = data.entries.map(([, value], pairIndex) => `${pairIndex + 1}-${data.letterFor(value)}`).join(", ") || "Sin relación registrada.";
    } else {
      answer = "Ver respuesta esperada y rúbrica en el reactivo.";
    }
    rows.push([
      { text: `${index + 1}`, fontSize: 9, bold: true, color: "#4f46e5", margin: [4, 3] },
      { text: answer, fontSize: 9, color: "#0f172a", margin: [4, 3] }
    ]);
  });
  return {
    table: { widths: ["auto", "*"], headerRows: 1, body: rows },
    layout: {
      hLineWidth: () => 0.5,
      vLineWidth: () => 0.5,
      hLineColor: () => "#e2e8f0",
      vLineColor: () => "#e2e8f0",
      paddingLeft: () => 4,
      paddingRight: () => 4,
      paddingTop: () => 3,
      paddingBottom: () => 3
    }
  };
}

function buildExamPdfDocDefinition(withAnswers, includeWholeBank = false) {
  const exam = currentExam || {};
  const questions = getExamExportQuestions(includeWholeBank);
  const totalPoints = questions.reduce((sum, question) => sum + getExamQuestionPoints(question), 0);
  const title = exam.titulo || "Examen sin título";
  const duration = Number(exam.tiempo_limite_minutos || 15);
  const content = [];

  content.push({
    columns: [
      {
        width: 180,
        stack: [
          { text: "TestLab Pro", fontSize: 20, bold: true, color: "#4f46e5" },
          { text: withAnswers ? "EXAMEN · VERSIÓN CON RESPUESTAS" : "EXAMEN · VERSIÓN EN BLANCO", fontSize: 8, bold: true, color: "#64748b", characterSpacing: 0.8 }
        ]
      },
      { width: "*", text: title, fontSize: 13, bold: true, color: "#1e293b", alignment: "right", margin: [20, 0, 0, 0] }
    ]
  });
  content.push({ canvas: [{ type: "line", x1: 0, y1: 6, x2: 515, y2: 6, lineWidth: 2, lineColor: "#4f46e5" }] });

  content.push({
    margin: [0, 16, 0, 0],
    stack: [
      {
        columns: [
          { text: "Nombre del alumno: ______________________________________", fontSize: 10, color: "#0f172a" },
          { text: "Matrícula / grupo: ______________________", fontSize: 10, color: "#0f172a", alignment: "right" }
        ]
      },
      {
        columns: [
          { text: "Fecha: ____________________________", fontSize: 10, color: "#0f172a", margin: [0, 10, 0, 0] },
          { text: "Calificación: ____________ / 10", fontSize: 10, color: "#0f172a", alignment: "right", margin: [0, 10, 0, 0] }
        ]
      }
    ]
  });

  content.push({
    table: {
      widths: ["*", "*", "*"],
      body: [[
        {
          stack: [
            { text: "DURACIÓN", fontSize: 7.5, bold: true, color: "#64748b", characterSpacing: 0.5 },
            { text: `${duration} min`, fontSize: 15, bold: true, color: "#1e293b", margin: [0, 2, 0, 0] }
          ],
          fillColor: "#eef2ff",
          alignment: "center",
          margin: [0, 7, 0, 7]
        },
        {
          stack: [
            { text: "REACTIVOS", fontSize: 7.5, bold: true, color: "#64748b", characterSpacing: 0.5 },
            { text: `${questions.length}`, fontSize: 15, bold: true, color: "#1e293b", margin: [0, 2, 0, 0] }
          ],
          fillColor: "#f8fafc",
          alignment: "center",
          margin: [0, 7, 0, 7]
        },
        {
          stack: [
            { text: "PUNTAJE TOTAL", fontSize: 7.5, bold: true, color: "#64748b", characterSpacing: 0.5 },
            { text: `${formatExamPoints(totalPoints)} pts`, fontSize: 15, bold: true, color: "#1e293b", margin: [0, 2, 0, 0] }
          ],
          fillColor: "#f8fafc",
          alignment: "center",
          margin: [0, 7, 0, 7]
        }
      ]]
    },
    layout: "noBorders",
    margin: [0, 16, 0, 18]
  });

  content.push({ text: "INDICACIONES GENERALES", fontSize: 12, bold: true, color: "#1e293b", characterSpacing: 0.4, margin: [0, 0, 0, 6] });
  content.push({
    ul: [
      `Dispones de ${duration} minutos para resolver el examen.`,
      "Lee con atención cada reactivo antes de responder.",
      "En las preguntas de opción múltiple y verdadero/falso, marca una sola respuesta.",
      "En las preguntas de relación, anota la letra que corresponda a cada concepto.",
      "Las preguntas abiertas se evalúan con los criterios señalados por el docente."
    ],
    fontSize: 9.5,
    color: "#334155",
    margin: [0, 0, 0, 18]
  });

  content.push({ text: "REACTIVOS", fontSize: 12, bold: true, color: "#1e293b", characterSpacing: 0.4, margin: [0, 0, 0, 10] });
  questions.forEach((question, index) => {
    content.push(buildExamQuestionPdfBlock(question, index, withAnswers));
  });

  content.push({
    columns: [
      {
        width: "*",
        stack: [
          { text: "ELABORÓ", fontSize: 8, bold: true, color: "#64748b", characterSpacing: 0.5 },
          { canvas: [{ type: "line", x1: 0, y1: 0, x2: 190, y2: 0, lineWidth: 0.7, lineColor: "#94a3b8" }], margin: [0, 30, 0, 4] },
          { text: "Nombre y firma del docente", fontSize: 9, color: "#64748b" }
        ]
      },
      {
        width: "*",
        stack: [
          { text: "REVISÓ", fontSize: 8, bold: true, color: "#64748b", characterSpacing: 0.5 },
          { canvas: [{ type: "line", x1: 0, y1: 0, x2: 190, y2: 0, lineWidth: 0.7, lineColor: "#94a3b8" }], margin: [0, 30, 0, 4] },
          { text: "Nombre y firma del coordinador", fontSize: 9, color: "#64748b" }
        ]
      }
    ],
    columnGap: 30,
    margin: [0, 30, 0, 0]
  });

  if (withAnswers) {
    content.push({
      text: "CLAVE DE RESPUESTAS",
      fontSize: 12,
      bold: true,
      color: "#1e293b",
      characterSpacing: 0.4,
      pageBreak: "before",
      margin: [0, 0, 0, 4]
    });
    content.push({
      text: "Documento de trabajo para el docente. No entregar al estudiante.",
      fontSize: 9,
      italics: true,
      color: "#64748b",
      margin: [0, 0, 0, 12]
    });
    content.push(buildExamAnswerKeyPdfTable(questions));
  }

  return {
    pageSize: "A4",
    pageMargins: [40, 46, 40, 54],
    content,
    styles: {
      brand: { fontSize: 20, bold: true, color: "#4f46e5" },
      brandSub: { fontSize: 8, bold: true, color: "#64748b", characterSpacing: 0.8 },
      examTitle: { fontSize: 13, bold: true, color: "#1e293b" }
    },
    defaultStyle: { font: "Roboto", fontSize: 10, color: "#0f172a" },
    footer: (currentPage, pageCount) => ({
      columns: [
        { text: "TestLab Pro · Formato de examen", fontSize: 7.5, color: "#94a3b8" },
        { text: `Página ${currentPage} de ${pageCount}`, fontSize: 7.5, color: "#94a3b8", alignment: "right" }
      ],
      margin: [40, 16, 40, 0]
    })
  };
}

// ---------- Versión imprimible (respaldo para Safari / sin pdfmake) ----------

function buildExamHtmlAnswerLines(count = 5, left = 16) {
  return `<div style="margin:6px 0 0 ${left}px;">${Array.from({ length: count }, () => '<div style="border-bottom:1px solid #cbd5e1; height:26px;"></div>').join("")}</div>`;
}

function buildExamHtmlAnswerBox(title, text, background, titleColor, textColor) {
  return `<div style="margin:8px 0 0 16px; padding:8px 10px; background:${background}; border-radius:6px; border-left:3px solid ${titleColor};">
    <div style="font-size:9px; font-weight:700; color:${titleColor}; letter-spacing:0.4px; margin-bottom:3px; text-transform:uppercase;">${escapeHtml(title)}</div>
    <div style="font-size:11px; color:${textColor}; white-space:pre-wrap;">${escapeHtml(text)}</div>
  </div>`;
}

function buildExamQuestionHtml(question, index, withAnswers) {
  const type = (question && question.tipo) || "opcion_multiple";
  const meta = EXAM_PDF_TYPES[type] || EXAM_PDF_TYPES.opcion_multiple;
  const points = getExamQuestionPoints(question);
  const questionText = escapeHtml(cleanHtmlForPdf(question.pregunta || "") || "Sin texto de pregunta.");
  let body = "";

  if (type === "opcion_multiple") {
    const options = Array.isArray(question.opciones) ? question.opciones : [];
    const correct = String(question.respuesta_correcta == null ? "" : question.respuesta_correcta).trim();
    body = options.length
      ? `<div style="margin-left:16px;">${options.map((option, optionIndex) => {
          const isCorrect = withAnswers && String(option).trim() === correct;
          return `<div style="padding:3px 6px; margin:2px 0; ${isCorrect ? "background:#dcfce7; color:#166534; font-weight:700; border-radius:4px;" : "color:#0f172a;"}">${examLetterForIndex(optionIndex)}) ${escapeHtml(option)}${isCorrect ? ' <span style="font-size:10px;">(correcta)</span>' : ""}</div>`;
        }).join("")}</div>`
      : '<div style="margin-left:16px; color:#94a3b8; font-style:italic;">(Sin opciones registradas)</div>';
  } else if (type === "vf") {
    const correct = String(question.respuesta_correcta || "Verdadero");
    body = `<div style="margin-left:16px;">${["Verdadero", "Falso"].map((value, optionIndex) => {
      const isCorrect = withAnswers && correct === value;
      return `<div style="padding:3px 6px; margin:2px 0; ${isCorrect ? "background:#dcfce7; color:#166534; font-weight:700; border-radius:4px;" : "color:#0f172a;"}">${examLetterForIndex(optionIndex)}) ${value}${isCorrect ? ' <span style="font-size:10px;">(correcta)</span>' : ""}</div>`;
    }).join("")}</div>`;
  } else if (type === "relacionar") {
    const data = getRelacionarExportData(question);
    if (data.entries.length) {
      const rows = data.entries.map(([key, value], pairIndex) => `<tr>
        <td style="padding:4px 6px; border:1px solid #e2e8f0; color:#475569;">${pairIndex + 1}.</td>
        <td style="padding:4px 6px; border:1px solid #e2e8f0; color:#0f172a;">${escapeHtml(key)}</td>
        <td style="padding:4px 6px; border:1px solid #e2e8f0; text-align:center;">${withAnswers ? `<strong style="color:#166534;">${data.letterFor(value)}</strong>` : '<span style="color:#94a3b8;">__________</span>'}</td>
      </tr>`).join("");
      const options = data.options.map((option) => `<tr>
        <td style="padding:1px 6px 1px 0; width:24px; color:#475569; font-weight:700;">${option.letter})</td>
        <td style="padding:1px 0; color:#0f172a;">${escapeHtml(option.value)}</td>
      </tr>`).join("");
      body = `<table style="width:100%; border-collapse:collapse; font-size:11px; margin-top:4px;">
          <thead><tr style="background:#f1f5f9;"><th style="padding:4px 6px; border:1px solid #e2e8f0; text-align:left; color:#64748b;">#</th><th style="padding:4px 6px; border:1px solid #e2e8f0; text-align:left; color:#64748b;">Concepto</th><th style="padding:4px 6px; border:1px solid #e2e8f0; color:#64748b;">Respuesta</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div style="margin-top:6px; font-size:10px; font-weight:700; color:#64748b; text-transform:uppercase; letter-spacing:0.4px;">Opciones para relacionar:</div>
        <table style="width:100%; border-collapse:collapse; font-size:11px; margin-top:2px;"><tbody>${options}</tbody></table>`;
    } else {
      body = '<div style="margin-left:16px; color:#94a3b8; font-style:italic;">(Sin relaciones registradas)</div>';
    }
  } else if (type === "abierta") {
    body = buildExamHtmlAnswerLines(withAnswers ? 4 : 6);
    if (withAnswers) {
      const guide = cleanHtmlForPdf(question.respuesta_correcta || "") || "Sin respuesta esperada registrada.";
      body += buildExamHtmlAnswerBox("Respuesta esperada / Guía de calificación", guide, "#f0fdf4", "#166534", "#14532d");
      if (question.criterios_evaluacion) {
        body += buildExamHtmlAnswerBox("Criterios de evaluación (rúbrica)", cleanHtmlForPdf(question.criterios_evaluacion), "#fffbeb", "#b45309", "#92400e");
      }
    }
  } else if (type === "matematica") {
    body = `<div style="margin-left:16px; font-size:11px;">Resultado: ____________________</div>
      <div style="margin:8px 0 0 16px; font-size:10px; font-weight:700; color:#64748b; text-transform:uppercase; letter-spacing:0.4px;">Procedimiento:</div>
      ${buildExamHtmlAnswerLines(3)}`;
    if (withAnswers) {
      body += buildExamHtmlAnswerBox(
        "Respuesta correcta",
        String(question.respuesta_correcta == null ? "Sin respuesta registrada." : question.respuesta_correcta),
        "#f0fdf4",
        "#166534",
        "#14532d"
      );
    }
  }

  return `<div class="exam-pdf-q" style="margin:0 0 16px 0; padding:0 0 10px 0; border-bottom:1px solid #e2e8f0; page-break-inside:auto; break-inside:auto;">
    <div style="display:flex; justify-content:space-between; gap:10px; margin-bottom:4px; page-break-inside:avoid; break-inside:avoid;">
      <span style="font-size:10px; font-weight:700; color:${meta.color}; text-transform:uppercase; letter-spacing:0.4px;">${index + 1}. ${meta.label}</span>
      <span style="font-size:10px; font-weight:700; color:#64748b; white-space:nowrap;">${formatExamPoints(points)} pts</span>
    </div>
    <div style="font-size:12px; color:#0f172a; margin-bottom:6px; overflow-wrap:anywhere; word-break:break-word;">${questionText}</div>
    ${body}
  </div>`;
}

function buildExamAnswerKeyHtml(questions) {
  const rows = questions.map((question, index) => {
    let answer = "";
    if (question.tipo === "opcion_multiple" || question.tipo === "vf" || question.tipo === "matematica") {
      answer = getExamObjectiveAnswer(question);
    } else if (question.tipo === "relacionar") {
      const data = getRelacionarExportData(question);
      answer = data.entries.map(([, value], pairIndex) => `${pairIndex + 1}-${data.letterFor(value)}`).join(", ") || "Sin relación registrada.";
    } else {
      answer = "Ver respuesta esperada y rúbrica en el reactivo.";
    }
    return `<tr>
      <td style="padding:5px 7px; border:1px solid #e2e8f0; color:#4f46e5; font-weight:700;">${index + 1}</td>
      <td style="padding:5px 7px; border:1px solid #e2e8f0; color:#0f172a;">${escapeHtml(answer)}</td>
    </tr>`;
  }).join("");
  return `<div style="page-break-before:always; break-before:page; margin-top:20px;">
    <h2 style="font-size:16px; color:#1e293b; text-transform:uppercase; letter-spacing:0.4px; margin:0 0 4px 0;">Clave de respuestas</h2>
    <p style="font-size:10px; color:#64748b; font-style:italic; margin:0 0 10px 0;">Documento de trabajo para el docente. No entregar al estudiante.</p>
    <table style="width:100%; border-collapse:collapse; font-size:11px;">
      <thead><tr style="background:#f1f5f9;"><th style="padding:5px 7px; border:1px solid #e2e8f0; text-align:left; color:#64748b; width:44px;">#</th><th style="padding:5px 7px; border:1px solid #e2e8f0; text-align:left; color:#64748b;">Respuesta correcta</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>`;
}

function buildExamPrintableHtml(withAnswers, includeWholeBank = false) {
  const exam = currentExam || {};
  const questions = getExamExportQuestions(includeWholeBank);
  const totalPoints = questions.reduce((sum, question) => sum + getExamQuestionPoints(question), 0);
  const title = exam.titulo || "Examen sin título";
  const duration = Number(exam.tiempo_limite_minutos || 15);
  const version = withAnswers ? "EXAMEN · VERSIÓN CON RESPUESTAS" : "EXAMEN · VERSIÓN EN BLANCO";
  const questionBlocks = questions.map((question, index) => buildExamQuestionHtml(question, index, withAnswers)).join("");
  const answerKey = withAnswers ? buildExamAnswerKeyHtml(questions) : "";

  return `
    <style>
      .exam-pdf-doc { font-family: "Segoe UI", Tahoma, Helvetica, Arial, sans-serif; color: #0f172a; width: 170mm; max-width: 170mm; min-width: 170mm; margin: 0 auto; background: #fff; line-height: 1.55; box-sizing: border-box; overflow-wrap: anywhere; word-break: break-word; }
      .exam-pdf-doc * { box-sizing: border-box; }
      .exam-pdf-doc table { border-collapse: collapse; }
      .exam-pdf-doc ul { margin: 0; padding-left: 20px; }
      .exam-pdf-doc li { margin: 2px 0; }
    </style>
    <div class="exam-pdf-doc">
      <table style="width:100%; border-bottom:3px solid #4f46e5; padding-bottom:14px; margin-bottom:18px;">
        <tr>
          <td style="vertical-align:bottom;">
            <div style="font-size:24px; font-weight:800; color:#4f46e5; letter-spacing:-0.5px;">TestLab Pro</div>
            <div style="font-size:10px; font-weight:700; color:#64748b; letter-spacing:1.5px; margin-top:3px;">${version}</div>
          </td>
          <td style="text-align:right; vertical-align:bottom; max-width:60%;">
            <div style="font-size:15px; font-weight:700; color:#1e293b;">${escapeHtml(title)}</div>
          </td>
        </tr>
      </table>

      <table style="width:100%; font-size:12px; margin-bottom:10px;">
        <tr>
          <td style="padding:3px 0;">Nombre del alumno: <span style="display:inline-block; min-width:250px; border-bottom:1px solid #94a3b8;">&nbsp;</span></td>
          <td style="padding:3px 0; text-align:right;">Matrícula / grupo: <span style="display:inline-block; min-width:120px; border-bottom:1px solid #94a3b8;">&nbsp;</span></td>
        </tr>
        <tr>
          <td style="padding:9px 0 3px;">Fecha: <span style="display:inline-block; min-width:210px; border-bottom:1px solid #94a3b8;">&nbsp;</span></td>
          <td style="padding:9px 0 3px; text-align:right;">Calificación: <span style="display:inline-block; min-width:80px; border-bottom:1px solid #94a3b8;">&nbsp;</span> / 10</td>
        </tr>
      </table>

      <table style="width:100%; border-collapse:separate; border-spacing:6px; margin:10px -6px 18px -6px; table-layout:fixed;">
        <tr>
          <td style="background:#eef2ff; padding:9px; border-radius:8px; text-align:center;">
            <div style="font-size:8px; font-weight:700; color:#64748b; letter-spacing:0.5px;">DURACIÓN</div>
            <div style="font-size:16px; font-weight:800; color:#1e293b; margin-top:2px;">${duration} min</div>
          </td>
          <td style="background:#f8fafc; border:1px solid #e2e8f0; padding:9px; border-radius:8px; text-align:center;">
            <div style="font-size:8px; font-weight:700; color:#64748b; letter-spacing:0.5px;">REACTIVOS</div>
            <div style="font-size:16px; font-weight:800; color:#1e293b; margin-top:2px;">${questions.length}</div>
          </td>
          <td style="background:#f8fafc; border:1px solid #e2e8f0; padding:9px; border-radius:8px; text-align:center;">
            <div style="font-size:8px; font-weight:700; color:#64748b; letter-spacing:0.5px;">PUNTAJE TOTAL</div>
            <div style="font-size:16px; font-weight:800; color:#1e293b; margin-top:2px;">${formatExamPoints(totalPoints)} pts</div>
          </td>
        </tr>
      </table>

      <h3 style="font-size:12px; color:#1e293b; text-transform:uppercase; letter-spacing:0.4px; margin:0 0 6px 0;">Indicaciones generales</h3>
      <ul style="font-size:10px; color:#334155; margin:0 0 18px 0; padding-left:20px;">
        <li>Dispones de ${duration} minutos para resolver el examen.</li>
        <li>Lee con atención cada reactivo antes de responder.</li>
        <li>En las preguntas de opción múltiple y verdadero/falso, marca una sola respuesta.</li>
        <li>En las preguntas de relación, anota la letra que corresponda a cada concepto.</li>
        <li>Las preguntas abiertas se evalúan con los criterios señalados por el docente.</li>
      </ul>

      <h3 style="font-size:12px; color:#1e293b; text-transform:uppercase; letter-spacing:0.4px; margin:0 0 10px 0;">Reactivos</h3>
      ${questionBlocks}

      <table style="width:100%; margin-top:28px; border-collapse:collapse; page-break-inside:avoid; break-inside:avoid;">
        <tr>
          <td style="width:50%; padding-right:20px; vertical-align:top;">
            <div style="font-size:8px; font-weight:700; color:#64748b; letter-spacing:0.5px;">ELABORÓ</div>
            <div style="border-bottom:1px solid #94a3b8; height:34px; margin:6px 0 4px 0;"></div>
            <div style="font-size:10px; color:#64748b;">Nombre y firma del docente</div>
          </td>
          <td style="width:50%; padding-left:20px; vertical-align:top;">
            <div style="font-size:8px; font-weight:700; color:#64748b; letter-spacing:0.5px;">REVISÓ</div>
            <div style="border-bottom:1px solid #94a3b8; height:34px; margin:6px 0 4px 0;"></div>
            <div style="font-size:10px; color:#64748b;">Nombre y firma del coordinador</div>
          </td>
        </tr>
      </table>

      ${answerKey}

      <div style="margin-top:18px; padding-top:12px; border-top:1px solid #f1f5f9; text-align:center; font-size:9px; font-style:italic; color:#94a3b8;">
        Generado por TestLab Pro &copy; ${new Date().getFullYear()}
      </div>
    </div>`;
}

async function exportExamAsPdf(withAnswers, includeWholeBank = false) {
  const questions = getExamExportQuestions(includeWholeBank);
  if (!questions.length) throw new Error("El examen no tiene reactivos para exportar.");
  const filename = buildExamPdfFileName(withAnswers, includeWholeBank);
  const printableHtml = buildExamPrintableHtml(withAnswers, includeWholeBank);

  const openPrintable = () => {
    const printWin = window.open("", "_blank");
    if (!printWin) return false;
    printWin.document.write(buildSafariPrintDocument(printableHtml));
    printWin.document.close();
    printWin.focus();
    setTimeout(() => { try { printWin.print(); } catch (e) { /* el usuario imprime a mano */ } }, 600);
    return true;
  };

  // Descargar pdfmake solo cuando se exporta.
  try { await cargarPdfMake(); } catch (e) { /* se usa la impresión como respaldo */ }

  if (typeof pdfMake === "undefined" || !pdfMake || typeof pdfMake.createPdf !== "function") {
    if (!openPrintable()) throw new Error("El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes e inténtalo de nuevo.");
    return { method: "print", filename };
  }

  if (isSafariLikeBrowser()) {
    if (!openPrintable()) throw new Error("El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes e inténtalo de nuevo.");
    return { method: "print", filename };
  }

  return new Promise((resolve, reject) => {
    try {
      pdfMake.createPdf(buildExamPdfDocDefinition(withAnswers, includeWholeBank)).getBlob((blob) => {
        triggerFileDownload(filename, blob);
        resolve({ method: "download", filename });
      });
    } catch (error) {
      reject(error);
    }
  });
}

// ---------- Modal de exportación ----------

function updateExportPdfSummary() {
  const summary = document.getElementById("export-pdf-summary");
  if (!summary) return;

  if (!currentExam || !Array.isArray(currentExam.preguntas) || !currentExam.preguntas.length) {
    summary.innerHTML = '<span class="export-warning">El examen no tiene reactivos.</span>';
    return;
  }

  const includeWholeBank = Boolean(document.getElementById("export-pdf-all-questions")?.checked);
  const withAnswers = Boolean(document.getElementById("export-pdf-answers")?.checked);
  const questions = getExamExportQuestions(includeWholeBank);
  const totalPoints = questions.reduce((sum, question) => sum + getExamQuestionPoints(question), 0);
  const bankCount = currentExam.preguntas.length;
  const duration = Number(currentExam.tiempo_limite_minutos || 15);
  const scope = includeWholeBank
    ? `Banco completo: ${questions.length} reactivo(s)`
    : `${questions.length} reactivo(s) del examen${bankCount > questions.length ? ` (banco: ${bankCount})` : ""}`;
  const versionLabel = withAnswers ? "con respuestas correctas" : "en blanco (sin respuestas)";

  summary.innerHTML = `<strong>${escapeHtml(currentExam.titulo || "Examen sin título")}</strong><br>${scope} · ${formatExamPoints(totalPoints)} pts · ${duration} min<br><span class="muted">Versión: ${versionLabel}.</span>`;
}

function openExportPdfModal() {
  if (!currentExam || !Array.isArray(currentExam.preguntas) || !currentExam.preguntas.length) {
    showModalAlert("Este examen aún no tiene reactivos. Agrega preguntas antes de exportarlo a PDF.", "Sin reactivos", "⚠️");
    return;
  }
  const allCheckbox = document.getElementById("export-pdf-all-questions");
  const answersCheckbox = document.getElementById("export-pdf-answers");
  if (allCheckbox) allCheckbox.checked = false;
  if (answersCheckbox) answersCheckbox.checked = false;
  updateExportPdfSummary();
  document.getElementById("export-pdf-modal").classList.remove("hidden");
}

function closeExportPdfModal() {
  const modal = document.getElementById("export-pdf-modal");
  if (modal) modal.classList.add("hidden");
}

function closeExportPdfModalOnBackdrop(event) {
  if (event.target === event.currentTarget) closeExportPdfModal();
}

async function handleExportExamPdf() {
  const includeWholeBank = Boolean(document.getElementById("export-pdf-all-questions")?.checked);
  const withAnswers = Boolean(document.getElementById("export-pdf-answers")?.checked);
  const button = document.getElementById("export-pdf-generate-btn");
  const originalText = button ? button.textContent : "Generar PDF";

  if (button) {
    button.disabled = true;
    button.textContent = "Generando…";
  }

  try {
    const result = await exportExamAsPdf(withAnswers, includeWholeBank);
    closeExportPdfModal();
    const message = result.method === "print"
      ? "Se abrió la vista de impresión. Elige “Guardar como PDF” para descargar el examen."
      : `Examen exportado como ${result.filename}.`;
    setEditStatus(message);
    updateStatus(message);
  } catch (error) {
    showModalAlert(`No se pudo generar el PDF: ${error.message}`, "Error al exportar", "⚠️");
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = originalText;
    }
  }
}
