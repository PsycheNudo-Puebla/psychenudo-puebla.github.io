/* Carga bajo demanda de librerías pesadas (PDF, captura de pantalla).
   Así el visitante no descarga varios MB hasta que realmente exporta algo. */
(function () {
  var pendientes = {};

  function cargar(ruta) {
    if (pendientes[ruta]) return pendientes[ruta];
    pendientes[ruta] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = ruta;
      s.async = false;
      s.dataset.libreria = ruta;
      s.onload = resolve;
      s.onerror = function () {
        s.remove();
        delete pendientes[ruta];
        reject(new Error('No se pudo cargar ' + ruta));
      };
      document.head.appendChild(s);
    });
    return pendientes[ruta];
  }

  function enSecuencia(rutas) {
    return rutas.reduce(function (promesa, ruta) {
      return promesa.then(function () { return cargar(ruta); });
    }, Promise.resolve());
  }

  window.cargarLibs = enSecuencia;

  // jsPDF + html2canvas: para exportar capturas / rúbricas a PDF.
  window.cargarJsPDF = function () {
    return enSecuencia(['/vendor/jspdf.umd.min.js', '/vendor/html2canvas.min.js']);
  };

  // jsPDF + autotable: para reportes con tablas.
  window.cargarJsPDFTablas = function () {
    return enSecuencia(['/vendor/jspdf.umd.min.js', '/vendor/jspdf.plugin.autotable.min.js']);
  };

  // pdfmake + fuentes: para documentos PDF estructurados.
  window.cargarPdfMake = function () {
    return enSecuencia(['/vendor/pdfmake.min.js', '/vendor/vfs_fonts.js']);
  };
})();
