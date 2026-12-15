/* Service Worker de PsycheNudo Puebla
   Objetivo: que el sitio cargue rápido y siga disponible en conexiones móviles inestables.
   - Páginas (HTML): red primero, con respaldo en caché si la red tarda o falla.
   - CSS, imágenes, scripts: caché primero y actualización en segundo plano.
   Para publicar cambios importantes, incrementa VERSION. */
const VERSION = 'psychenudo-v1';
const STATIC_CACHE = 'psychenudo-static-' + VERSION;
const PAGE_CACHE = 'psychenudo-pages-' + VERSION;
const CACHE_PERMITIDOS = [STATIC_CACHE, PAGE_CACHE];
const TIMEOUT_RED = 4500; // ms antes de mostrar la copia guardada

self.addEventListener('install', function (event) {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) { return CACHE_PERMITIDOS.indexOf(key) === -1; })
            .map(function (key) { return caches.delete(key); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

function esMismoOrigen(url) {
  return url.origin === self.location.origin;
}

function redPrimero(request) {
  return caches.open(PAGE_CACHE).then(function (cache) {
    const red = fetch(request).then(function (response) {
      if (response && response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    });

    const tiempoLimite = new Promise(function (resolve) {
      setTimeout(resolve, TIMEOUT_RED, null);
    });

    return Promise.race([red, tiempoLimite]).then(function (respuesta) {
      if (respuesta) return respuesta;
      // La red está lenta: muestra la copia guardada mientras termina de cargar.
      return cache.match(request).then(function (guardada) {
        return guardada || red;
      });
    }).catch(function () {
      return cache.match(request).then(function (guardada) {
        return guardada || new Response(
          '<!DOCTYPE html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
          '<title>Sin conexión - PsycheNudo</title>' +
          '<body style="font-family:Segoe UI,Tahoma,sans-serif;background:#eef4f2;color:#1f324f;padding:32px;line-height:1.6">' +
          '<h1 style="color:#0d2b54">No hay conexión</h1>' +
          '<p>No pudimos cargar esta página y aún no hay una copia guardada en tu dispositivo.</p>' +
          '<p>Verifica tus datos móviles o vuelve a intentarlo en unos segundos.</p>' +
          '<p><a href="/" style="color:#0d2b54">Volver al inicio</a></p></body></html>',
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      });
    });
  });
}

function cachePrimero(request) {
  return caches.open(STATIC_CACHE).then(function (cache) {
    return cache.match(request).then(function (guardada) {
      const red = fetch(request).then(function (response) {
        if (response && response.ok) {
          cache.put(request, response.clone());
        }
        return response;
      }).catch(function () { return guardada; });
      return guardada || red;
    });
  });
}

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (!esMismoOrigen(url)) return;
  if (url.pathname === '/sw.js') return;

  if (request.mode === 'navigate') {
    event.respondWith(redPrimero(request));
    return;
  }

  if (['style', 'script', 'image', 'font'].indexOf(request.destination) !== -1) {
    event.respondWith(cachePrimero(request));
  }
});
