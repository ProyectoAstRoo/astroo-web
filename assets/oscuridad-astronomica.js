/* AstRoo — Barra de oscuridad astronómica para la página de inicio.
   Cálculo solar NOAA y cálculo lunar astronómico estándar en el navegador,
   sin librerías. */
(function () {
  'use strict';

  var NARANJA = '#f26522';
  var DEFECTO = { lat: 42.937, lon: -3.578, ciudad: 'Villarcayo' };
  // Altura (grados) que marca la salida/puesta de la Luna, teniendo en cuenta
  // su semidiámetro y la refracción atmosférica media.
  var UMBRAL_LUNA = 0.133;
  var desplazamientoElegido = 0;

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

  // Luna: posición, iluminación y altura con el algoritmo astronómico
  // estándar de baja precisión habitual en efemérides web.
  var OBLICUIDAD = rad(23.4397);

  function diasDesdeJ2000(fecha) {
    return fecha.getTime() / 86400000 - 0.5 + 2440588 - 2451545;
  }
  function ascensionRectaEcliptica(longitud, latitud) {
    return Math.atan2(Math.sin(longitud) * Math.cos(OBLICUIDAD) - Math.tan(latitud) * Math.sin(OBLICUIDAD), Math.cos(longitud));
  }
  function declinacionEcliptica(longitud, latitud) {
    return Math.asin(Math.sin(latitud) * Math.cos(OBLICUIDAD) + Math.cos(latitud) * Math.sin(OBLICUIDAD) * Math.sin(longitud));
  }
  function coordenadasSol(dias) {
    var anomaliaMedia = rad(357.5291 + 0.98560028 * dias);
    var longitud = anomaliaMedia + rad(1.9148 * Math.sin(anomaliaMedia) + 0.02 * Math.sin(2 * anomaliaMedia) + 0.0003 * Math.sin(3 * anomaliaMedia)) + rad(102.9372) + Math.PI;
    return { ascensionRecta: ascensionRectaEcliptica(longitud, 0), declinacion: declinacionEcliptica(longitud, 0) };
  }
  function coordenadasLuna(dias) {
    var longitudMedia = rad(218.316 + 13.176396 * dias);
    var anomaliaMedia = rad(134.963 + 13.064993 * dias);
    var argumentoLatitud = rad(93.272 + 13.22935 * dias);
    var longitud = longitudMedia + rad(6.289 * Math.sin(anomaliaMedia));
    var latitud = rad(5.128 * Math.sin(argumentoLatitud));
    return {
      ascensionRecta: ascensionRectaEcliptica(longitud, latitud),
      declinacion: declinacionEcliptica(longitud, latitud),
      distancia: 385001 - 20905 * Math.cos(anomaliaMedia)
    };
  }
  // Fracción iluminada del disco lunar (0 = luna nueva, 1 = luna llena).
  function iluminacionLuna(fecha) {
    var dias = diasDesdeJ2000(fecha);
    var sol = coordenadasSol(dias);
    var luna = coordenadasLuna(dias);
    var cosSeparacion = Math.sin(sol.declinacion) * Math.sin(luna.declinacion)
      + Math.cos(sol.declinacion) * Math.cos(luna.declinacion) * Math.cos(sol.ascensionRecta - luna.ascensionRecta);
    var separacion = Math.acos(Math.max(-1, Math.min(1, cosSeparacion)));
    var anguloFase = Math.atan2(149598000 * Math.sin(separacion), luna.distancia - 149598000 * Math.cos(separacion));
    return (1 + Math.cos(anguloFase)) / 2;
  }
  // Altura de la Luna sobre el horizonte, en grados.
  function alturaLuna(fecha, lat, lon) {
    var dias = diasDesdeJ2000(fecha);
    var luna = coordenadasLuna(dias);
    var tiempoSidereo = rad(280.16 + 360.9856235 * dias + lon);
    var anguloHorario = tiempoSidereo - luna.ascensionRecta;
    return grados(Math.asin(Math.sin(rad(lat)) * Math.sin(luna.declinacion)
      + Math.cos(rad(lat)) * Math.cos(luna.declinacion) * Math.cos(anguloHorario)));
  }
  // Salidas y puestas de la Luna entre dos instantes: se muestrea la altura
  // cada 2 minutos y el cruce del horizonte se afina por interpolación lineal.
  function crucesLuna(inicioMs, finMs, lat, lon) {
    var cruces = [];
    var pasoMs = 2 * 60000;
    var instanteAnterior = inicioMs;
    var alturaAnterior = alturaLuna(new Date(inicioMs), lat, lon) - UMBRAL_LUNA;
    for (var instante = inicioMs + pasoMs; instante <= finMs; instante += pasoMs) {
      var altura = alturaLuna(new Date(instante), lat, lon) - UMBRAL_LUNA;
      if ((alturaAnterior < 0 && altura >= 0) || (alturaAnterior >= 0 && altura < 0)) {
        var fraccion = alturaAnterior / (alturaAnterior - altura);
        cruces.push({
          instante: new Date(instanteAnterior + fraccion * (instante - instanteAnterior)),
          sale: altura > alturaAnterior
        });
      }
      instanteAnterior = instante;
      alturaAnterior = altura;
    }
    return cruces;
  }
  // Color del tramo con la Luna sobre el horizonte: apenas aclara con luna
  // nueva, blanquecino a media iluminación y amarillo fuerte con luna llena.
  function colorLuna(iluminacion) {
    var oscuro = [34, 49, 77];
    var blanquecino = [232, 238, 247];
    var amarillo = [255, 210, 31];
    var desde = iluminacion < 0.5 ? oscuro : blanquecino;
    var hasta = iluminacion < 0.5 ? blanquecino : amarillo;
    var mezcla = iluminacion < 0.5 ? iluminacion * 2 : (iluminacion - 0.5) * 2;
    var canales = desde.map(function (valor, indice) {
      return Math.round(valor + (hasta[indice] - valor) * mezcla);
    });
    return 'rgb(' + canales.join(',') + ')';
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
      '.oa-fila{display:grid;grid-template-columns:52px minmax(0,1fr);gap:10px;align-items:center;margin-top:8px}' +
      '.oa-rotulo{color:#b9cbe4;font-size:.78rem;font-weight:700;letter-spacing:.08em;text-align:right}' +
      '.oa-barra{height:34px;border:2px solid ' + NARANJA + ';border-radius:999px}' +
      '.oa-barra-luna{height:26px}' + '.oa-barra-nubes{height:26px;display:flex;align-items:center;justify-content:center;background:#06142b;color:#eef4ff;font-size:.85rem}' + '.oa-nubes-leyenda{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:7px 0 0 62px;color:#b9cbe4;font-size:.85rem}' + '.oa-nubes-muestra{display:inline-block;width:22px;height:10px;border:1px solid rgba(147,183,224,.85);border-radius:999px}' + '.oa-nubes-iconos{display:grid;grid-template-columns:repeat(8,1fr);margin:4px 0 0 62px;text-align:center}' + '.oa-nubes-icono{display:flex;flex-direction:column;align-items:center;gap:1px;font-size:1.05rem;line-height:1.15}' + '.oa-nubes-icono small{color:#b9cbe4;font-size:.65rem}' + '@media (max-width:680px){.oa-nubes-leyenda,.oa-nubes-iconos{margin-left:52px}}}' +
      '.oa-marcas{display:grid;grid-template-columns:repeat(5,1fr);margin:7px 0 0 62px;color:#b9cbe4;font-size:.85rem}' +
      '.oa-marcas span{text-align:center}.oa-marcas span:first-child{text-align:left}.oa-marcas span:last-child{text-align:right}' +
      '.oa-ventana{margin-top:16px;padding:12px 14px;border:1px solid rgba(147,183,224,.85);border-radius:14px;background:#eef4fb;color:#102a43;text-align:center}' +
      '.oa-ventana-etiqueta{display:block;font-size:.78rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase}' +
      ".oa-ventana-horas{display:block;margin-top:5px;font-family:'NasalizationOTF','Nasalization',Arial,sans-serif;font-size:clamp(1.02rem,2.6vw,1.35rem);line-height:1.35;overflow-wrap:break-word}" +
      '.oa-datos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:14px}' +
      '.oa-datos-luna{grid-template-columns:repeat(3,minmax(0,1fr));margin-top:10px}' +
      '.oa-dato{text-align:center;padding:8px 5px;background:rgba(255,255,255,.04);border-radius:14px}' +
      '.oa-etiqueta{display:block;color:#b9cbe4;font-size:.72rem;letter-spacing:.06em;text-transform:uppercase}' +
      '.oa-hora{display:block;margin-top:3px;color:#eef4ff;font-size:1.12rem}' +
      '.oa-destacado .oa-etiqueta{color:' + NARANJA + '}' +
      '.oa-destacado .oa-hora{color:' + NARANJA + ";font-family:'NasalizationOTF','Nasalization',Arial,sans-serif;font-size:1.45rem}" +
      '.oa-total{margin:14px 0 0;text-align:center;color:' + NARANJA + ";font-family:'NasalizationOTF','Nasalization',Arial,sans-serif;font-size:clamp(.95rem,2.2vw,1.2rem)}" +
      '.oa-dia{display:flex;align-items:center;gap:12px;margin-bottom:14px}' +
      '.oa-dia input{flex:1 1 auto;min-width:0;accent-color:' + NARANJA + '}' +
      '.oa-dia-fecha{color:#eef4ff;font-size:.95rem;white-space:nowrap}' +
      '.oa-hoy{padding:6px 14px;background:transparent;border:1px solid ' + NARANJA + ';border-radius:999px;color:#eef4ff;font:inherit;cursor:pointer}' +
      '.oa-hoy:disabled{opacity:.45;cursor:default}' +
      '@media (max-width:700px){.oa-dia{flex-wrap:wrap}.oa-dia-fecha{flex:1 1 100%}}' +
      '@media (max-width:700px){#oscuridad-astronomica{width:calc(100% - 32px)}.oa-tarjeta{padding:18px 16px}.oa-datos{grid-template-columns:repeat(2,minmax(0,1fr))}.oa-marcas{font-size:.78rem}}' +
      '@media (max-width:680px){.oa-fila{grid-template-columns:42px minmax(0,1fr)}.oa-rotulo{font-size:.7rem}.oa-marcas{margin-left:52px;font-size:.72rem}.oa-datos-luna{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.oa-datos-luna .oa-etiqueta{font-size:.66rem}.oa-datos-luna .oa-hora{font-size:1rem}}';
    document.head.appendChild(estilo);
  }

  function elemento(tag, clase, texto) {
    var nodo = document.createElement(tag);
    if (clase) nodo.className = clase;
    if (texto !== undefined) nodo.textContent = texto;
    return nodo;
  }
  function filaBarra(rotulo, barra) {
    var fila = elemento('div', 'oa-fila');
    fila.appendChild(elemento('span', 'oa-rotulo', rotulo));
    fila.appendChild(barra);
    return fila;
  }

  /* Barra NUBES: nubosidad por hora de Open-Meteo (una petición por ubicación, 16 días; al mover el deslizador o los botones −/+ se reutiliza). Fuera de la previsión: sin previsión aún. */ var promesasNubes = {}; function colorNubes(porcentaje) { var despejado = [6, 20, 43]; var cubierto = [238, 244, 251]; var mezcla = Math.max(0, Math.min(100, porcentaje)) / 100; var canales = despejado.map(function (valor, indice) { return Math.round(valor + (cubierto[indice] - valor) * mezcla); }); return 'rgb(' + canales.join(',') + ')'; } function cargarNubes(barra, leyenda, filaIconos, lat, lon, inicioEje, intervalos, esVentanaBuena, noche) { function sinPrevision() { filaIconos.textContent = ''; barra.style.background = '#06142b'; barra.textContent = 'sin previsión aún'; barra.setAttribute('aria-label', 'Nubes: sin previsión aún para este día'); leyenda.textContent = 'Nubes (Open-Meteo): sin previsión aún para este día.'; } var clave = lat.toFixed(3) + ',' + lon.toFixed(3); if (!promesasNubes[clave]) { promesasNubes[clave] = fetch('https://api.open-meteo.com/v1/forecast?latitude=' + encodeURIComponent(lat) + '&longitude=' + encodeURIComponent(lon) + '&hourly=cloud_cover,precipitation,precipitation_probability&timezone=auto&forecast_days=16') .then(function (respuesta) { if (!respuesta.ok) throw new Error('Open-Meteo: ' + respuesta.status); return respuesta.json(); }).then(function (datos) { var porHora = { nubes: {}, lluvia: {}, probabilidad: {} }; var tiempos = (datos.hourly && datos.hourly.time) || []; var series = { nubes: (datos.hourly && datos.hourly.cloud_cover) || [], lluvia: (datos.hourly && datos.hourly.precipitation) || [], probabilidad: (datos.hourly && datos.hourly.precipitation_probability) || [] }; tiempos.forEach(function (tiempo, indice) { var instante = new Date(tiempo).getTime(); Object.keys(series).forEach(function (nombre) { var valor = series[nombre][indice]; if (valor !== null && valor !== undefined) porHora[nombre][instante] = valor; }); }); return porHora; }); } promesasNubes[clave].then(function (porHora) { var valores = []; for (var i = 0; i < 24; i++) { var valor = porHora.nubes[inicioEje + i * 3600000]; if (valor === undefined) { sinPrevision(); return; } valores.push(valor); } var paradas = []; valores.forEach(function (valor, indice) { paradas.push(colorNubes(valor) + ' ' + (indice * 100 / 24) + '% ' + ((indice + 1) * 100 / 24) + '%'); }); barra.style.background = 'linear-gradient(90deg,' + paradas.join(',') + ')'; barra.textContent = ''; barra.title = valores.map(function (valor, indice) { return horaLocal(new Date(inicioEje + indice * 3600000)) + ' ' + Math.round(valor) + ' %'; }).join(' · '); filaIconos.textContent = ''; for (var h = 0; h < 24; h += 3) { var instanteIcono = inicioEje + h * 3600000; var centroIcono = instanteIcono + 1800000; var nubesHora = valores[h]; var lluvia = porHora.lluvia[instanteIcono] || 0; var probabilidad = porHora.probabilidad[instanteIcono]; var enNoche = centroIcono >= noche[0] && centroIcono < noche[1]; var ventanaBuenaHora = esVentanaBuena && intervalos.some(function (intervalo) { return centroIcono >= intervalo[0] && centroIcono < intervalo[1]; }); var icono; var estiloIcono = ''; if (lluvia > 0.1 || (probabilidad !== undefined && probabilidad >= 70 && lluvia > 0)) icono = '🌧️'; else if (nubesHora < 15) icono = ventanaBuenaHora ? '✨' : (enNoche ? '🌙' : '☀️'); else if (nubesHora < 38) { icono = '☁️'; estiloIcono = 'opacity:.45'; } else if (nubesHora < 75) { icono = '☁️'; estiloIcono = 'opacity:.85'; } else { icono = '☁️'; estiloIcono = 'filter:grayscale(1) brightness(.72)'; } var celda = elemento('span', 'oa-nubes-icono'); var dibujo = elemento('span', '', icono); if (estiloIcono) dibujo.style.cssText = estiloIcono; celda.appendChild(dibujo); celda.appendChild(elemento('small', '', horaLocal(new Date(instanteIcono)))); celda.title = horaLocal(new Date(instanteIcono)) + ' · nubes ' + Math.round(nubesHora) + ' %' + (probabilidad === undefined ? '' : ' · lluvia ' + probabilidad + ' % (' + lluvia + ' mm)'); filaIconos.appendChild(celda); } var suma = 0; var duracion = 0; valores.forEach(function (valor, indice) { var desde = inicioEje + indice * 3600000; var hasta = desde + 3600000; intervalos.forEach(function (intervalo) { var solape = Math.min(hasta, intervalo[1]) - Math.max(desde, intervalo[0]); if (solape > 0) { suma += valor * solape; duracion += solape; } }); }); var media = duracion ? Math.round(suma / duracion) : null; var textoMedia = media === null ? '' : ' · Media en ' + (esVentanaBuena ? 'la ventana buena' : 'la noche astronómica') + ': ' + media + ' %'; barra.setAttribute('aria-label', 'Nubes por hora (Open-Meteo)' + textoMedia); leyenda.textContent = ''; var muestraDespejado = elemento('span', 'oa-nubes-muestra'); muestraDespejado.style.background = colorNubes(0); var muestraCubierto = elemento('span', 'oa-nubes-muestra'); muestraCubierto.style.background = colorNubes(100); leyenda.appendChild(document.createTextNode('Nubes (Open-Meteo):')); leyenda.appendChild(muestraDespejado); leyenda.appendChild(document.createTextNode('despejado 0 %')); leyenda.appendChild(muestraCubierto); leyenda.appendChild(document.createTextNode('cubierto 100 % · ✨ noche despejada sin Luna · 🌧️ lluvia' + textoMedia)); }).catch(function () { delete promesasNubes[clave]; sinPrevision(); }); } function pintar(contenedor, lat, lon, ciudad) {
    contenedor.innerHTML = '';
    var tarjeta = elemento('div', 'oa-tarjeta');
    var cabecera = elemento('div', 'oa-cabecera');
    var titulo = elemento('h2', 'oa-titulo', 'OSCURIDAD ASTRONÓMICA · ' + ciudad);
    var fecha = elemento('span', 'oa-fecha');
    cabecera.appendChild(titulo);
    cabecera.appendChild(fecha);
    tarjeta.appendChild(cabecera);
    // Deslizador de día: hoy (0) hasta 30 días adelante. Se crea una
    // sola vez para poder arrastrarlo mientras se recalcula el contenido.
    var controlDia = elemento('div', 'oa-dia');
    var botonHoy = elemento('button', 'oa-hoy', 'Hoy');
    botonHoy.type = 'button';
    var botonMenos = elemento('button', 'oa-hoy', '−');
    botonMenos.type = 'button';
    botonMenos.setAttribute('aria-label', 'Día anterior');
    var botonMas = elemento('button', 'oa-hoy', '+');
    botonMas.type = 'button';
    botonMas.setAttribute('aria-label', 'Día siguiente');
    var deslizador = document.createElement('input');
    deslizador.type = 'range';
    deslizador.min = '0';
    deslizador.max = '30';
    deslizador.step = '1';
    deslizador.value = String(desplazamientoElegido);
    deslizador.setAttribute('aria-label', 'Elegir día, desde hoy hasta 30 días adelante');
    var fechaElegida = elemento('span', 'oa-dia-fecha');
    controlDia.appendChild(botonHoy);
    controlDia.appendChild(botonMenos);
    controlDia.appendChild(deslizador);
    controlDia.appendChild(botonMas);
    controlDia.appendChild(fechaElegida);
    tarjeta.appendChild(controlDia);
    var contenido = document.createElement('div');
    tarjeta.appendChild(contenido);
    contenedor.appendChild(tarjeta);

    function mostrar(desplazamiento) {
      var ahora = new Date();
      var hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + desplazamiento);
    var manana = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1);
    var puesta = eventoSolar(hoy, lat, lon, 90.833, false);
    var oscuridad = eventoSolar(hoy, lat, lon, 108, false);
    var finOscuridad = eventoSolar(manana, lat, lon, 108, true);
    var salida = eventoSolar(manana, lat, lon, 90.833, true);
      contenido.innerHTML = '';
      desplazamientoElegido = desplazamiento;
      deslizador.value = String(desplazamiento);
      botonHoy.disabled = desplazamiento === 0;
      botonMenos.disabled = desplazamiento <= 0;
      botonMas.disabled = desplazamiento >= 30;
      var fechaTexto = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(hoy);
      fecha.textContent = fechaTexto.charAt(0).toUpperCase() + fechaTexto.slice(1);
      fechaElegida.textContent = (desplazamiento === 0 ? 'Hoy · ' : '') + new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(hoy);

    if (!puesta || !oscuridad || !finOscuridad || !salida) {
      var aviso = document.createElement('p');
      aviso.className = 'oa-calculando';
      aviso.textContent = 'Ese día no hay oscuridad astronómica completa en esta ubicación.';
      contenido.appendChild(aviso);
      return;
    }

    var inicioEje = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 12, 0, 0).getTime();
    var finEje = new Date(manana.getFullYear(), manana.getMonth(), manana.getDate(), 12, 0, 0).getTime();
    function ajustarAlEje(instante) {
      var ms = instante.getTime();
      while (ms < inicioEje) ms += 86400000;
      while (ms > finEje) ms -= 86400000;
      return new Date(ms);
    }
    puesta = ajustarAlEje(puesta);
    oscuridad = ajustarAlEje(oscuridad);
    finOscuridad = ajustarAlEje(finOscuridad);
    salida = ajustarAlEje(salida);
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
      + '#ffe9a8 0%, #f7c65c ' + porcentaje(puesta) + ','
      + '#35507a ' + porcentaje(puntoMedio(puesta, oscuridad)) + ','
      + '#06142b ' + porcentaje(oscuridad) + ', #06142b ' + porcentaje(finOscuridad) + ','
      + '#35507a ' + porcentaje(puntoMedio(finOscuridad, salida)) + ','
      + '#f7c65c ' + porcentaje(salida) + ', #ffe9a8 100%)';
    contenido.appendChild(filaBarra('SOL', barra));

    // Barra de la Luna, en el mismo eje 12:00–12:00: oscura bajo el
    // horizonte; sobre él, clara y tanto más amarilla cuanto más iluminada
    // esté (iluminación del centro de la noche).
    var iluminacion = iluminacionLuna(puntoMedio(oscuridad, finOscuridad));
    var crucesEje = crucesLuna(inicioEje, finEje, lat, lon);
    var lunaSobreInicio = alturaLuna(new Date(inicioEje), lat, lon) > UMBRAL_LUNA;
    var colorSobre = colorLuna(iluminacion);
    var colorBajo = '#06142b';
    var sobre = lunaSobreInicio;
    var paradas = [(sobre ? colorSobre : colorBajo) + ' 0%'];
    crucesEje.forEach(function (cruce) {
      paradas.push((cruce.sale ? colorBajo : colorSobre) + ' ' + porcentaje(cruce.instante));
      paradas.push((cruce.sale ? colorSobre : colorBajo) + ' ' + porcentaje(cruce.instante));
      sobre = cruce.sale;
    });
    paradas.push((sobre ? colorSobre : colorBajo) + ' 100%');
    var barraLuna = elemento('div', 'oa-barra oa-barra-luna');
    barraLuna.setAttribute('role', 'img');
    barraLuna.setAttribute('aria-label', 'Barra de la Luna de 12:00 a 12:00: iluminación del ' + Math.round(iluminacion * 100) + ' %');
    barraLuna.style.background = 'linear-gradient(90deg,' + paradas.join(',') + ')';
    contenido.appendChild(filaBarra('LUNA', barraLuna));

    var barraNubes = elemento('div', 'oa-barra oa-barra-nubes', 'cargando previsión…'); barraNubes.setAttribute('role', 'img'); contenido.appendChild(filaBarra('NUBES', barraNubes)); var iconosNubes = elemento('div', 'oa-nubes-iconos'); iconosNubes.setAttribute('aria-hidden', 'true'); var leyendaNubes = elemento('div', 'oa-nubes-leyenda', 'Nubes (Open-Meteo): cargando previsión…'); var marcas = document.createElement('div');
    marcas.className = 'oa-marcas';
    ['12:00', '18:00', '00:00', '06:00', '12:00'].forEach(function (marca) {
      var span = document.createElement('span');
      span.textContent = marca;
      marcas.appendChild(span);
    });
    contenido.appendChild(marcas); contenido.appendChild(iconosNubes); contenido.appendChild(leyendaNubes);

    // Ventana buena sin Luna: oscuridad total y Luna bajo el horizonte o
    // con iluminación menor del 20 %. Muestreo cada minuto, con el borde
    // afinado por bisección para que coincida con la salida/puesta.
    function esBuena(instanteMs) {
      var fechaBuena = new Date(instanteMs);
      return alturaLuna(fechaBuena, lat, lon) <= UMBRAL_LUNA || iluminacionLuna(fechaBuena) < 0.20;
    }
    var ventanas = [];
    var inicioVentana = esBuena(oscuridad.getTime()) ? oscuridad.getTime() : null;
    var instantePrevio = oscuridad.getTime();
    var buenaPrevia = inicioVentana !== null;
    for (var instante = oscuridad.getTime() + 60000; instante <= finOscuridad.getTime(); instante += 60000) {
      var buena = esBuena(instante);
      if (buena !== buenaPrevia) {
        var bajo = instantePrevio;
        var alto = instante;
        for (var i = 0; i < 20; i++) {
          var medio = (bajo + alto) / 2;
          if (esBuena(medio) === buenaPrevia) bajo = medio; else alto = medio;
        }
        var borde = (bajo + alto) / 2;
        if (buena) inicioVentana = borde;
        else if (inicioVentana !== null) { ventanas.push([inicioVentana, borde]); inicioVentana = null; }
      }
      instantePrevio = instante;
      buenaPrevia = buena;
    }
    if (inicioVentana !== null) ventanas.push([inicioVentana, finOscuridad.getTime()]);
    ventanas = ventanas.filter(function (ventana) { return ventana[1] - ventana[0] >= 60000; }); cargarNubes(barraNubes, leyendaNubes, iconosNubes, lat, lon, inicioEje, ventanas.length ? ventanas : [[oscuridad.getTime(), finOscuridad.getTime()]], ventanas.length > 0, [oscuridad.getTime(), finOscuridad.getTime()]);

    var ventanaBuena = elemento('div', 'oa-ventana');
    ventanaBuena.appendChild(elemento('span', 'oa-ventana-etiqueta', 'Ventana buena sin Luna'));
    if (ventanas.length) {
      var totalBuenoMs = ventanas.reduce(function (suma, ventana) { return suma + (ventana[1] - ventana[0]); }, 0);
      var horasBuenas = Math.floor(totalBuenoMs / 3600000);
      var minutosBuenos = Math.round((totalBuenoMs % 3600000) / 60000);
      if (minutosBuenos === 60) { horasBuenas++; minutosBuenos = 0; }
      var rangos = ventanas.map(function (ventana) {
        return horaLocal(new Date(ventana[0])) + '–' + horaLocal(new Date(ventana[1]));
      }).join('  ·  ');
      ventanaBuena.appendChild(elemento('span', 'oa-ventana-horas', rangos + '  ·  Total: ' + horasBuenas + ' h ' + String(minutosBuenos).padStart(2, '0') + ' min'));
    } else {
      ventanaBuena.appendChild(elemento('span', 'oa-ventana-horas', 'Sin ventana buena sin Luna esta noche'));
    }
    contenido.appendChild(ventanaBuena);

    var datos = document.createElement('div');
    datos.className = 'oa-datos';
    [
      ['Puesta de Sol', puesta, false],
      ['Oscuridad Total', oscuridad, true],
      ['Fin de Oscuridad', finOscuridad, true],
      ['Salida del Sol', salida, false]
    ].forEach(function (dato) {
      var caja = document.createElement('div');
      caja.className = 'oa-dato' + (dato[2] ? ' oa-destacado' : '');
      var etiqueta = document.createElement('span');
      etiqueta.className = 'oa-etiqueta';
      etiqueta.textContent = dato[0];
      var hora = document.createElement('span');
      hora.className = 'oa-hora';
      hora.textContent = horaLocal(dato[1]);
      caja.appendChild(etiqueta);
      caja.appendChild(hora);
      datos.appendChild(caja);
    });
    contenido.appendChild(datos);

    // Salida y puesta de la Luna de la noche: la salida dentro del eje
    // 12:00–12:00 (o la anterior si ya está arriba, o la siguiente si aún
    // no ha salido) y la puesta que la sigue.
    var crucesAmplio = crucesLuna(inicioEje - 24 * 3600000, finEje + 24 * 3600000, lat, lon);
    var salidaLuna = null;
    var puestaLuna = null;
    crucesAmplio.forEach(function (cruce) {
      var ms = cruce.instante.getTime();
      if (!cruce.sale) return;
      if (!salidaLuna && ms >= inicioEje && ms <= finEje) salidaLuna = cruce.instante;
    });
    if (!salidaLuna && lunaSobreInicio) {
      crucesAmplio.forEach(function (cruce) {
        if (cruce.sale && cruce.instante.getTime() < inicioEje) salidaLuna = cruce.instante;
      });
    }
    if (!salidaLuna) {
      crucesAmplio.forEach(function (cruce) {
        if (!salidaLuna && cruce.sale && cruce.instante.getTime() > finEje) salidaLuna = cruce.instante;
      });
    }
    crucesAmplio.forEach(function (cruce) {
      if (puestaLuna || cruce.sale) return;
      if (salidaLuna && cruce.instante.getTime() > salidaLuna.getTime()) puestaLuna = cruce.instante;
      else if (!salidaLuna && cruce.instante.getTime() >= inicioEje && cruce.instante.getTime() <= finEje) puestaLuna = cruce.instante;
    });
    function sufijoDia(instanteDia) {
      if (!instanteDia) return '';
      var dia = new Date(instanteDia.getFullYear(), instanteDia.getMonth(), instanteDia.getDate()).getTime();
      var diaHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
      if (dia > diaHoy) return ' · mañana';
      if (dia < diaHoy) return ' · ayer';
      return '';
    }

    var datosLuna = elemento('div', 'oa-datos oa-datos-luna');
    [
      ['Salida de Luna' + sufijoDia(salidaLuna), salidaLuna ? horaLocal(salidaLuna) : 'No sale'],
      ['Puesta de Luna' + sufijoDia(puestaLuna), puestaLuna ? horaLocal(puestaLuna) : 'No se pone'],
      ['Iluminación', Math.round(iluminacion * 100) + ' %']
    ].forEach(function (dato) {
      var caja = elemento('div', 'oa-dato');
      caja.appendChild(elemento('span', 'oa-etiqueta', dato[0]));
      caja.appendChild(elemento('span', 'oa-hora', dato[1]));
      datosLuna.appendChild(caja);
    });
    contenido.appendChild(datosLuna);

    var totalMinutos = Math.round((finOscuridad - oscuridad) / 60000);
    var total = document.createElement('p');
    total.className = 'oa-total';
    total.textContent = 'Total: ' + Math.floor(totalMinutos / 60) + ' h ' + (totalMinutos % 60) + ' min de noche astronómica';
    contenido.appendChild(total);
    }
    deslizador.addEventListener('input', function () {
      mostrar(parseInt(deslizador.value, 10) || 0);
    });
    botonHoy.addEventListener('click', function () { mostrar(0); });
    botonMenos.addEventListener('click', function () { mostrar(Math.max(0, desplazamientoElegido - 1)); });
    botonMas.addEventListener('click', function () { mostrar(Math.min(30, desplazamientoElegido + 1)); });
    mostrar(desplazamientoElegido);
  }

  function iniciar() {
    var contenedor = document.getElementById('oscuridad-astronomica');
    if (!contenedor) return;
    asegurarEstilos();
    contenedor.innerHTML = '<div class="oa-tarjeta"><p class="oa-calculando">Calculando la oscuridad astronómica…</p></div>';
    if (!navigator.geolocation) {
      pintar(contenedor, DEFECTO.lat, DEFECTO.lon, DEFECTO.ciudad);
      return;
    }
    navigator.geolocation.getCurrentPosition(function (posicion) {
      var lat = posicion.coords.latitude;
      var lon = posicion.coords.longitude;
      pintar(contenedor, lat, lon, 'tu ubicación');
      fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + encodeURIComponent(lat) + '&longitude=' + encodeURIComponent(lon) + '&localityLanguage=es')
        .then(function (respuesta) { return respuesta.ok ? respuesta.json() : null; })
        .then(function (datosCiudad) {
          var ciudad = datosCiudad && (datosCiudad.city || datosCiudad.locality);
          if (ciudad) pintar(contenedor, lat, lon, ciudad);
        })
        .catch(function () { /* Se queda «tu ubicación». */ });
    }, function () {
      pintar(contenedor, DEFECTO.lat, DEFECTO.lon, DEFECTO.ciudad);
    }, { timeout: 6000, maximumAge: 600000 });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
