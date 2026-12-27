/* AstRoo — Barra de oscuridad astronómica para la página de inicio.
   Cálculo solar NOAA en el navegador, sin librerías. */
(function () {
  'use strict';

  var NARANJA = '#f26522';
  var DEFECTO = { lat: 42.937, lon: -3.578, ciudad: 'Villarcayo' };

  function rad(grados) { return grados * Math.PI / 180; }
  function grados(radianes) { return radianes * 180 / Math.PI; }
  function normalizar360(valor) { return ((valor % 360) + 360) % 360; }

  // Algoritmo solar NOAA: instante UTC en que el Sol cruza el cenit dado.
  // esSalida=true para salida/fin de oscuridad; false para puesta/inicio.
  function eventoSolar(fecha, lat, lon, cenit, esSalida) {
    var inicioAno = Date.UTC(fecha.getFullYear(), 0, 0);
    var diaAno = Math.floor((Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) - inicioAno) / 86400000);
    var lngHora = lon / 15;
    var t = diaAno + (((esSalida ? 6 : 18) - lngHora) / 24);
    var anomalia = (0.9856 * t) - 3.289;
    var longitudSol = normalizar360(anomalia
      + (1.916 * Math.sin(rad(anomalia)))
      + (0.020 * Math.sin(rad(2 * anomalia)))
      + 282.634);
    var ascensionRecta = grados(Math.atan(0.91764 * Math.tan(rad(longitudSol))));
    ascensionRecta = normalizar360(ascensionRecta);
    ascensionRecta += (Math.floor(longitudSol / 90) * 90) - (Math.floor(ascensionRecta / 90) * 90);
    ascensionRecta /= 15;
    var sinDeclinacion = 0.39782 * Math.sin(rad(longitudSol));
    var cosDeclinacion = Math.cos(Math.asin(sinDeclinacion));
    var cosHora = (Math.cos(rad(cenit)) - (sinDeclinacion * Math.sin(rad(lat))))
      / (cosDeclinacion * Math.cos(rad(lat)));
    if (cosHora > 1 || cosHora < -1) return null; // Sin cruce ese día (zonas polares).
    var horaAngulo = esSalida ? 360 - grados(Math.acos(cosHora)) : grados(Math.acos(cosHora));
    horaAngulo /= 15;
    var horaUtc = horaAngulo + ascensionRecta - (0.06571 * t) - 6.622 - lngHora;
    horaUtc = ((horaUtc % 24) + 24) % 24;
    return new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) + horaUtc * 3600000);
  }

  function horaLocal(fecha) {
    if (!fecha) return '—';
    return new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit', hour12: false }).format(fecha);
  }

  function asegurarEstilos() {
    if (document.getElementById('oscuridad-astronomica-estilos')) return;
    var estilo = document.createElement('style');
    estilo.id = 'oscuridad-astronomica-estilos';
    estilo.textContent =
      '#oscuridad-astronomica{box-sizing:border-box;width:min(1220px,calc(100% - 48px));margin:28px auto 0;color:#eef4ff;font-family:Arial,Helvetica,sans-serif}' +
      '#oscuridad-astronomica *{box-sizing:border-box}' +
      '.oa-tarjeta{padding:22px 24px;background:linear-gradient(145deg,rgba(7,22,48,.96),rgba(13,42,82,.94));border:1px solid rgba(242,101,34,.55);border-radius:22px;box-shadow:0 18px 45px rgba(0,0,0,.28)}' +
      '.oa-cabecera{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:6px 16px;margin-bottom:16px}' +
      '.oa-titulo{margin:0;color:' + NARANJA + ";font-family:'NasalizationOTF','Nasalization',Arial,sans-serif;font-size:clamp(1.15rem,3vw,1.6rem);font-weight:400;letter-spacing:.02em;text-transform:uppercase}" +
      '.oa-fecha{color:#b9cbe4;font-size:.95rem}' +
      '.oa-calculando{margin:0;color:#b9cbe4;font-size:1rem}' +
      '.oa-barra{height:34px;border:2px solid ' + NARANJA + ';border-radius:999px}' +
      '.oa-marcas{display:grid;grid-template-columns:repeat(5,1fr);margin-top:7px;color:#b9cbe4;font-size:.85rem}' +
      '.oa-marcas span{text-align:center}.oa-marcas span:first-child{text-align:left}.oa-marcas span:last-child{text-align:right}' +
      '.oa-datos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:18px}' +
      '.oa-dato{text-align:center;padding:12px 6px;background:rgba(255,255,255,.04);border-radius:14px}' +
      '.oa-etiqueta{display:block;color:#b9cbe4;font-size:.78rem;letter-spacing:.06em;text-transform:uppercase}' +
      '.oa-hora{display:block;margin-top:5px;color:#eef4ff;font-size:1.3rem}' +
      '.oa-destacado .oa-etiqueta{color:' + NARANJA + '}' +
      '.oa-destacado .oa-hora{color:' + NARANJA + ";font-family:'NasalizationOTF','Nasalization',Arial,sans-serif;font-size:1.75rem}" +
      '.oa-total{margin:18px 0 0;text-align:center;color:' + NARANJA + ";font-family:'NasalizationOTF','Nasalization',Arial,sans-serif;font-size:clamp(1.05rem,2.6vw,1.4rem)" +
      '@media (max-width:700px){#oscuridad-astronomica{width:calc(100% - 32px)}.oa-tarjeta{padding:18px 16px}.oa-datos{grid-template-columns:repeat(2,minmax(0,1fr))}.oa-marcas{font-size:.78rem}}';
    document.head.appendChild(estilo);
  }

  function pintar(contenedor, lat, lon, ciudad) {
    var hoy = new Date();
    var manana = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1);
    var puesta = eventoSolar(hoy, lat, lon, 90.833, false);
    var oscuridad = eventoSolar(hoy, lat, lon, 108, false);
    var finOscuridad = eventoSolar(manana, lat, lon, 108, true);
    var salida = eventoSolar(manana, lat, lon, 90.833, true);

    var fechaTexto = new Intl.DateTimeFormat('es-ES', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    }).format(hoy);
    fechaTexto = fechaTexto.charAt(0).toUpperCase() + fechaTexto.slice(1);

    contenedor.innerHTML = '';
    var tarjeta = document.createElement('div');
    tarjeta.className = 'oa-tarjeta';

    var cabecera = document.createElement('div');
    cabecera.className = 'oa-cabecera';
    var titulo = document.createElement('h2');
    titulo.className = 'oa-titulo';
    titulo.textContent = 'OSCURIDAD ASTRONÓMICA · ' + ciudad;
    var fecha = document.createElement('span');
    fecha.className = 'oa-fecha';
    fecha.textContent = fechaTexto;
    cabecera.appendChild(titulo);
    cabecera.appendChild(fecha);
    tarjeta.appendChild(cabecera);

    if (!puesta || !oscuridad || !finOscuridad || !salida) {
      var aviso = document.createElement('p');
      aviso.className = 'oa-calculando';
      aviso.textContent = 'Hoy no hay oscuridad astronómica completa en esta ubicación.';
      tarjeta.appendChild(aviso);
      contenedor.appendChild(tarjeta);
      return;
    }

    // Degradado sobre el eje 12:00 de hoy a 12:00 de mañana (hora local).
    var inicioEje = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 12).getTime();
    var finEje = new Date(manana.getFullYear(), manana.getMonth(), manana.getDate(), 12).getTime();
    function ajustarAlEje(instante) { var ms = instante.getTime(); while (ms < inicioEje) ms += 86400000; while (ms > finEje) ms -= 86400000; return new Date(ms); }
    puesta = ajustarAlEje(puesta); oscuridad = ajustarAlEje(oscuridad);
    finOscuridad = ajustarAlEje(finOscuridad); salida = ajustarAlEje(salida);
    function porcentaje(instante) {
      var valor = ((instante.getTime() - inicioEje) / (finEje - inicioEje)) * 100;
      return Math.max(0, Math.min(100, valor)).toFixed(2) + '%';
    }
    function puntoMedio(a, b) { return new Date((a.getTime() + b.getTime()) / 2); }
    var barra = document.createElement('div');
    barra.className = 'oa-barra';
    barra.setAttribute('role', 'img');
    barra.setAttribute('aria-label', 'Barra de oscuridad astronómica de 12:00 a 12:00');
    barra.style.background = 'linear-gradient(90deg,'
      + '#ffe9a8 0%,'
      + '#f7c65c ' + porcentaje(puesta) + ','
      + '#35507a ' + porcentaje(puntoMedio(puesta, oscuridad)) + ','
      + '#06142b ' + porcentaje(oscuridad) + ','
      + '#06142b ' + porcentaje(finOscuridad) + ','
      + '#35507a ' + porcentaje(puntoMedio(finOscuridad, salida)) + ','
      + '#f7c65c ' + porcentaje(salida) + ','
      + '#ffe9a8 100%)';
    tarjeta.appendChild(barra);

    var marcas = document.createElement('div');
    marcas.className = 'oa-marcas';
    ['12:00', '18:00', '00:00', '06:00', '12:00'].forEach(function (marca) {
      var span = document.createElement('span');
      span.textContent = marca;
      marcas.appendChild(span);
    });
    tarjeta.appendChild(marcas);

    var datos = document.createElement('div');
    datos.className = 'oa-datos';
    [
      { etiqueta: 'Puesta de Sol', instante: puesta, destacado: false },
      { etiqueta: 'Oscuridad total', instante: oscuridad, destacado: true },
      { etiqueta: 'Fin de oscuridad', instante: finOscuridad, destacado: true },
      { etiqueta: 'Salida del Sol', instante: salida, destacado: false }
    ].forEach(function (dato) {
      var bloque = document.createElement('div');
      bloque.className = 'oa-dato' + (dato.destacado ? ' oa-destacado' : '');
      var etiqueta = document.createElement('span');
      etiqueta.className = 'oa-etiqueta';
      etiqueta.textContent = dato.etiqueta;
      var hora = document.createElement('span');
      hora.className = 'oa-hora';
      hora.textContent = horaLocal(dato.instante);
      bloque.appendChild(etiqueta);
      bloque.appendChild(hora);
      datos.appendChild(bloque);
    });
    tarjeta.appendChild(datos);

    var minutos = Math.round((finOscuridad - oscuridad) / 60000);
    var total = document.createElement('p');
    total.className = 'oa-total';
    total.textContent = 'Total: ' + Math.floor(minutos / 60) + ' h ' + (minutos % 60) + ' min de noche astronómica';
    tarjeta.appendChild(total);

    contenedor.appendChild(tarjeta);
  }

  function iniciar() {
    var contenedor = document.getElementById('oscuridad-astronomica');
    if (!contenedor) return;
    asegurarEstilos();
    contenedor.innerHTML = '<div class="oa-tarjeta"><p class="oa-calculando">Calculando oscuridad…</p></div>';

    function usarDefecto() { pintar(contenedor, DEFECTO.lat, DEFECTO.lon, DEFECTO.ciudad); }
    if (!navigator.geolocation) { usarDefecto(); return; }
    navigator.geolocation.getCurrentPosition(function (posicion) {
      var lat = posicion.coords.latitude;
      var lon = posicion.coords.longitude;
      fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + encodeURIComponent(lat)
        + '&longitude=' + encodeURIComponent(lon) + '&localityLanguage=es')
        .then(function (respuesta) { return respuesta.ok ? respuesta.json() : null; })
        .then(function (datos) {
          var ciudad = (datos && (datos.city || datos.locality || datos.principalSubdivision)) || 'tu ubicación';
          pintar(contenedor, lat, lon, ciudad);
        })
        .catch(function () { pintar(contenedor, lat, lon, 'tu ubicación'); });
    }, usarDefecto, { timeout: 6000, maximumAge: 600000 });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
