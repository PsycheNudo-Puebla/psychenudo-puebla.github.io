/* Efecto decorativo de nieve.
   Solo se activa durante diciembre (mes 12) según la fecha del visitante.
   Se desactiva si el usuario prefiere movimiento reducido. */
(function () {
  'use strict';

  var MES_ACTIVO = 11; // 0 = enero, 11 = diciembre

  if (new Date().getMonth() !== MES_ACTIVO) return;

  var reduceMovimiento = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  if (reduceMovimiento && reduceMovimiento.matches) return;

  function iniciar() {
    var canvas = document.createElement('canvas');
    canvas.className = 'nieve-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
      'position:fixed;top:0;left:0;width:100%;height:100%;' +
      'pointer-events:none;z-index:90;';
    document.body.appendChild(canvas);

    var ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.remove();
      return;
    }

    var ancho = 0;
    var alto = 0;
    var copos = [];
    var animacionId = null;
    var ultimoTiempo = 0;

    function crearCopo(desdeArriba) {
      var radio = 0.8 + Math.random() * 2.2;
      return {
        x: Math.random() * ancho,
        y: desdeArriba
          ? -radio * 2 - Math.random() * alto * 0.15
          : Math.random() * alto,
        r: radio,
        velocidad: 0.35 + (radio / 3) * 1.1 + Math.random() * 0.45,
        vaiven: 0.4 + Math.random() * 1.2,
        fase: Math.random() * Math.PI * 2,
        opacidad: 0.5 + Math.random() * 0.45
      };
    }

    function redimensionar() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      ancho = window.innerWidth;
      alto = window.innerHeight;
      canvas.width = Math.floor(ancho * dpr);
      canvas.height = Math.floor(alto * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var cantidad = Math.round((ancho * alto) / 16000);
      cantidad = Math.max(28, Math.min(130, cantidad));

      if (copos.length > cantidad) {
        copos.length = cantidad;
      }
      while (copos.length < cantidad) {
        copos.push(crearCopo(false));
      }
      for (var i = 0; i < copos.length; i++) {
        if (copos[i].x > ancho) copos[i].x = Math.random() * ancho;
      }
    }

    function dibujar(factor) {
      ctx.clearRect(0, 0, ancho, alto);
      var tiempo = performance.now() / 1000;

      for (var i = 0; i < copos.length; i++) {
        var c = copos[i];
        c.y += c.velocidad * factor;

        if (c.y - c.r > alto) {
          copos[i] = crearCopo(true);
          continue;
        }

        var x = c.x + Math.sin(tiempo * c.vaiven + c.fase) * 14;
        x = ((x % ancho) + ancho) % ancho;

        // Halo azulado tenue para que se distinga sobre el fondo claro.
        ctx.beginPath();
        ctx.arc(x, c.y, c.r + 0.7, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(13, 43, 84, 0.12)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x, c.y, c.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, ' + c.opacidad + ')';
        ctx.fill();
      }
    }

    function animar(ahora) {
      if (!ultimoTiempo) ultimoTiempo = ahora;
      var factor = Math.min((ahora - ultimoTiempo) / 16.67, 3);
      ultimoTiempo = ahora;
      dibujar(factor);
      animacionId = window.requestAnimationFrame(animar);
    }

    function detener() {
      if (animacionId) {
        window.cancelAnimationFrame(animacionId);
        animacionId = null;
      }
      window.removeEventListener('resize', redimensionar);
      canvas.remove();
    }

    redimensionar();
    window.addEventListener('resize', redimensionar);
    animacionId = window.requestAnimationFrame(animar);

    if (reduceMovimiento && reduceMovimiento.addEventListener) {
      reduceMovimiento.addEventListener('change', function (evento) {
        if (evento.matches) detener();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
