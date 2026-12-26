/* Estrellas fugaces AstRoo: efecto decorativo autocontenido, sin librerías.
   Se dibuja en un canvas fijo por encima de la página sin bloquear clics
   y sin alterar el diseño, las letras, los colores ni el fondo existentes. */
(function () {
  'use strict';

  if (window.__astrooEstrellasFugaces) return;
  window.__astrooEstrellasFugaces = true;

  var movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (movimientoReducido.matches) return;

  var canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;' +
    'pointer-events:none;z-index:9998;';
  (document.body || document.documentElement).appendChild(canvas);

  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var ancho = 0;
  var alto = 0;

  function ajustarTamano() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    ancho = window.innerWidth;
    alto = window.innerHeight;
    canvas.width = Math.round(ancho * dpr);
    canvas.height = Math.round(alto * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  ajustarTamano();
  window.addEventListener('resize', ajustarTamano);

  // Mayoría blancas (~70 %), alguna naranja AstRoo (~20 %) y alguna verde (~10 %).
  function elegirColor() {
    var azar = Math.random();
    if (azar < 0.7) return '255, 255, 255';
    if (azar < 0.9) return '255, 140, 40';
    return '130, 255, 175';
  }

  var temporizador = null;
  var animacion = null;
  var estrella = null;

  function programarSiguiente() {
    if (temporizador !== null || document.hidden || movimientoReducido.matches) return;
    // Una estrella cada 4-7 segundos, de forma aleatoria.
    temporizador = window.setTimeout(lanzar, 4000 + Math.random() * 3000);
  }

  function lanzar() {
    temporizador = null;
    if (document.hidden || movimientoReducido.matches || estrella) {
      programarSiguiente();
      return;
    }
    programarSiguiente();

    var haciaLaDerecha = Math.random() < 0.5;
    var angulo = (20 + Math.random() * 12) * Math.PI / 180; // diagonal suave
    var recorrido = ancho * (0.35 + Math.random() * 0.25);
    estrella = {
      x: ancho * (0.2 + Math.random() * 0.6),
      y: alto * (0.05 + Math.random() * 0.3),
      dx: Math.cos(angulo) * recorrido * (haciaLaDerecha ? 1 : -1),
      dy: Math.sin(angulo) * recorrido,
      estela: 130 + Math.random() * 90,
      duracion: 1000 + Math.random() * 500, // ~1-1,5 s
      color: elegirColor(),
      inicio: null
    };
    animacion = window.requestAnimationFrame(dibujar);
  }

  function dibujar(ahora) {
    if (!estrella) return;
    if (estrella.inicio === null) estrella.inicio = ahora;
    var progreso = (ahora - estrella.inicio) / estrella.duracion;

    ctx.clearRect(0, 0, ancho, alto);

    if (progreso >= 1) {
      estrella = null;
      animacion = null;
      return;
    }

    var cabezaX = estrella.x + estrella.dx * progreso;
    var cabezaY = estrella.y + estrella.dy * progreso;
    var longitud = Math.hypot(estrella.dx, estrella.dy) || 1;
    var colaX = cabezaX - (estrella.dx / longitud) * estrella.estela;
    var colaY = cabezaY - (estrella.dy / longitud) * estrella.estela;
    // Aparece y se desvanece suavemente durante el cruce.
    var opacidad = Math.sin(Math.PI * progreso);

    var degradado = ctx.createLinearGradient(colaX, colaY, cabezaX, cabezaY);
    degradado.addColorStop(0, 'rgba(' + estrella.color + ', 0)');
    degradado.addColorStop(1, 'rgba(' + estrella.color + ', ' + (0.95 * opacidad) + ')');

    ctx.save();
    ctx.strokeStyle = degradado;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(' + estrella.color + ', ' + (0.8 * opacidad) + ')';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(colaX, colaY);
    ctx.lineTo(cabezaX, cabezaY);
    ctx.stroke();

    ctx.fillStyle = 'rgba(' + estrella.color + ', ' + opacidad + ')';
    ctx.beginPath();
    ctx.arc(cabezaX, cabezaY, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    animacion = window.requestAnimationFrame(dibujar);
  }

  function detener() {
    if (temporizador !== null) {
      window.clearTimeout(temporizador);
      temporizador = null;
    }
    if (animacion !== null) {
      window.cancelAnimationFrame(animacion);
      animacion = null;
    }
    estrella = null;
    ctx.clearRect(0, 0, ancho, alto);
  }

  // Pausa cuando la pestaña está oculta; reanuda al volver a verse.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      detener();
    } else {
      programarSiguiente();
    }
  });

  if (typeof movimientoReducido.addEventListener === 'function') {
    movimientoReducido.addEventListener('change', function (evento) {
      if (evento.matches) {
        detener();
      } else {
        programarSiguiente();
      }
    });
  }

  programarSiguiente();
})();
