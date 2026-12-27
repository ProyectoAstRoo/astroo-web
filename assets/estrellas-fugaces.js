/* Estrellas fugaces AstRoo: efecto decorativo autocontenido, sin librerías.
   Se dibuja en un canvas fijo por encima de la página sin bloquear clics
   y sin alterar el diseño, las letras, los colores ni el fondo existentes. */
(function () {
  'use strict';

  if (window.__astrooEstrellasFugaces) return;
  window.__astrooEstrellasFugaces = true;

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

  // Colores: 45 % blancas, 25 % naranjas AstRoo, 15 % verdes y 15 % moradas.
  function elegirColor() {
    var azar = Math.random();
    if (azar < 0.45) return '255, 255, 255';
    if (azar < 0.70) return '255, 140, 40';
    if (azar < 0.85) return '130, 255, 175';
    return '190, 130, 255';
  }

  var temporizador = null;
  var animacion = null;
  var estrella = null;

  function programarSiguiente(demora) {
    if (temporizador !== null || document.hidden) return;
    // Primera estrella al segundo de cargar; después, una cada 16-24 segundos.
    temporizador = window.setTimeout(
      lanzar,
      typeof demora === 'number' ? demora : 16000 + Math.random() * 8000
    );
  }

  function lanzar() {
    temporizador = null;
    if (document.hidden || estrella) {
      programarSiguiente();
      return;
    }
    programarSiguiente();

    var haciaDerecha = Math.random() < 0.5;
    var angulo = (28 + Math.random() * 18) * Math.PI / 180;
    var direccionX = (haciaDerecha ? 1 : -1) * Math.cos(angulo);
    var direccionY = Math.sin(angulo);
    var recorrido = Math.max(ancho, alto) * (0.45 + Math.random() * 0.25);

    estrella = {
      inicioX: haciaDerecha ? ancho * (0.05 + Math.random() * 0.45) : ancho * (0.5 + Math.random() * 0.45),
      inicioY: alto * (0.04 + Math.random() * 0.32),
      direccionX: direccionX,
      direccionY: direccionY,
      recorrido: recorrido,
      longitud: 260 + Math.random() * 180,
      duracion: 1400 + Math.random() * 400,
      color: elegirColor(),
      // Grosor variable aleatorio: unas más gruesas que otras (2-4,5 px).
      grosor: 2 + Math.random() * 2.5,
      comienzo: null
    };

    if (animacion === null) animacion = window.requestAnimationFrame(dibujar);
  }

  function dibujar(ahora) {
    animacion = null;
    ctx.clearRect(0, 0, ancho, alto);
    if (!estrella) return;

    if (estrella.comienzo === null) estrella.comienzo = ahora;
    var progreso = (ahora - estrella.comienzo) / estrella.duracion;

    if (progreso >= 1) {
      estrella = null;
      return;
    }

    var suavizado = 1 - Math.pow(1 - progreso, 2);
    var cabezaX = estrella.inicioX + estrella.direccionX * estrella.recorrido * suavizado;
    var cabezaY = estrella.inicioY + estrella.direccionY * estrella.recorrido * suavizado;
    var colaX = cabezaX - estrella.direccionX * estrella.longitud;
    var colaY = cabezaY - estrella.direccionY * estrella.longitud;
    var opacidad = Math.sin(Math.PI * progreso);
    // Cabeza y brillo proporcionales al grosor (antes: 3,5 y 14 px con grosor 3).
    var radioCabeza = estrella.grosor * 3.5 / 3;
    var radioBrillo = estrella.grosor * 14 / 3;

    var degradado = ctx.createLinearGradient(colaX, colaY, cabezaX, cabezaY);
    degradado.addColorStop(0, 'rgba(' + estrella.color + ', 0)');
    degradado.addColorStop(1, 'rgba(' + estrella.color + ', ' + (0.95 * opacidad).toFixed(3) + ')');

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = estrella.grosor;
    ctx.strokeStyle = degradado;
    ctx.shadowColor = 'rgba(' + estrella.color + ', ' + (0.95 * opacidad).toFixed(3) + ')';
    ctx.shadowBlur = estrella.grosor * 8;
    ctx.beginPath();
    ctx.moveTo(colaX, colaY);
    ctx.lineTo(cabezaX, cabezaY);
    ctx.stroke();

    var brillo = ctx.createRadialGradient(cabezaX, cabezaY, 0, cabezaX, cabezaY, radioBrillo);
    brillo.addColorStop(0, 'rgba(' + estrella.color + ', ' + opacidad.toFixed(3) + ')');
    brillo.addColorStop(0.35, 'rgba(' + estrella.color + ', ' + (0.55 * opacidad).toFixed(3) + ')');
    brillo.addColorStop(1, 'rgba(' + estrella.color + ', 0)');
    ctx.fillStyle = brillo;
    ctx.beginPath();
    ctx.arc(cabezaX, cabezaY, radioBrillo, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(' + estrella.color + ', ' + opacidad.toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(cabezaX, cabezaY, radioCabeza, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    animacion = window.requestAnimationFrame(dibujar);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (temporizador !== null) window.clearTimeout(temporizador);
      temporizador = null;
      if (animacion !== null) window.cancelAnimationFrame(animacion);
      animacion = null;
      estrella = null;
      ctx.clearRect(0, 0, ancho, alto);
    } else {
      programarSiguiente(1000);
    }
  });

  programarSiguiente(1000);
})();
