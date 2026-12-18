/* AstRoo — Sol y Luna para la portada.
   Calcula en el navegador: fase lunar dibujada, salida/puesta del Sol
   y salida/puesta de la Luna. Sin claves ni servicios externos.
   Intenta usar automáticamente la ubicación del visitante; Villarcayo es el respaldo si no hay permiso. */
(function () {
  'use strict';
  var currentPlaceText = 'Villarcayo';
  var currentPlaceIsVisitor = false;
  var RAD = Math.PI / 180;
  var DAY_MS = 86400000;
  var J1970 = 2440588;
  var J2000 = 2451545;
  var OBLIQUITY = RAD * 23.4397;

  function toJulian(date) { return date.valueOf() / DAY_MS - 0.5 + J1970; }
  function fromJulian(j) { return new Date((j + 0.5 - J1970) * DAY_MS); }
  function toDays(date) { return toJulian(date) - J2000; }
  function rightAscension(l, b) {
    return Math.atan2(Math.sin(l) * Math.cos(OBLIQUITY) - Math.tan(b) * Math.sin(OBLIQUITY), Math.cos(l));
  }
  function declination(l, b) {
    return Math.asin(Math.sin(b) * Math.cos(OBLIQUITY) + Math.cos(b) * Math.sin(OBLIQUITY) * Math.sin(l));
  }
  function siderealTime(d, lw) { return RAD * (280.16 + 360.9856235 * d) - lw; }
  function altitude(H, phi, dec) {
    return Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  }
  function solarMeanAnomaly(d) { return RAD * (357.5291 + 0.98560028 * d); }
  function eclipticLongitude(M) {
    var C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    return M + C + RAD * 102.9372 + Math.PI;
  }
  function sunCoords(d) {
    var M = solarMeanAnomaly(d);
    var L = eclipticLongitude(M);
    return { dec: declination(L, 0), ra: rightAscension(L, 0) };
  }
  function moonCoords(d) {
    var L = RAD * (218.316 + 13.176396 * d);
    var M = RAD * (134.963 + 13.064993 * d);
    var F = RAD * (93.272 + 13.22935 * d);
    var l = L + RAD * 6.289 * Math.sin(M);
    var b = RAD * 5.128 * Math.sin(F);
    var dt = 385001 - 20905 * Math.cos(M);
    return { ra: rightAscension(l, b), dec: declination(l, b), dist: dt };
  }
  function julianCycle(d, lw) { return Math.round(d - 0.0009 - lw / (2 * Math.PI)); }
  function approxTransit(Ht, lw, n) { return 0.0009 + (Ht + lw) / (2 * Math.PI) + n; }
  function solarTransitJ(ds, M, L) {
    return J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  }
  function hourAngle(h, phi, dec) {
    return Math.acos((Math.sin(h) - Math.sin(phi) * Math.sin(dec)) /
                     (Math.cos(phi) * Math.cos(dec)));
  }

  function sunTimes(date, lat, lng) {
    var lw = RAD * -lng;
    var phi = RAD * lat;
    var d = toDays(date);
    var n = julianCycle(d, lw);
    var ds = approxTransit(0, lw, n);
    var M = solarMeanAnomaly(ds);
    var L = eclipticLongitude(M);
    var dec = declination(L, 0);
    var Jnoon = solarTransitJ(ds, M, L);
    var w = hourAngle(-0.833 * RAD, phi, dec);
    var Jset = solarTransitJ(approxTransit(w, lw, n), M, L);
    var Jrise = Jnoon - (Jset - Jnoon);
    return { sunrise: fromJulian(Jrise), sunset: fromJulian(Jset) };
  }

  function moonPosition(date, lat, lng) {
    var lw = RAD * -lng;
    var phi = RAD * lat;
    var d = toDays(date);
    var c = moonCoords(d);
    var H = siderealTime(d, lw) - c.ra;
    return altitude(H, phi, c.dec);
  }

  function moonTimes(date, lat, lng) {
    var start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    var hc = 0.133 * RAD;
    var h0 = moonPosition(start, lat, lng) - hc;
    var rise = null, set = null;
    for (var i = 1; i <= 24; i += 2) {
      var h1 = moonPosition(new Date(start.valueOf() + i * 3600000), lat, lng) - hc;
      var h2 = moonPosition(new Date(start.valueOf() + (i + 1) * 3600000), lat, lng) - hc;
      var a = (h0 + h2) / 2 - h1;
      var b = (h2 - h0) / 2;
      var xe = -b / (2 * a);
      var ye = (a * xe + b) * xe + h1;
      var d = b * b - 4 * a * h1;
      var roots = 0, x1 = 0, x2 = 0;
      if (d >= 0) {
        var dx = Math.sqrt(d) / (Math.abs(a) * 2);
        x1 = xe - dx; x2 = xe + dx;
        if (Math.abs(x1) <= 1) roots++;
        if (Math.abs(x2) <= 1) roots++;
        if (x1 < -1) x1 = x2;
      }
      if (roots === 1) {
        if (h0 < 0) rise = i + x1; else set = i + x1;
      } else if (roots === 2) {
        rise = i + (ye < 0 ? x2 : x1);
        set = i + (ye < 0 ? x1 : x2);
      }
      if (rise !== null && set !== null) break;
      h0 = h2;
    }
    return {
      moonrise: rise === null ? null : new Date(start.valueOf() + rise * 3600000),
      moonset: set === null ? null : new Date(start.valueOf() + set * 3600000)
    };
  }

  function moonIllumination(date) {
    var d = toDays(date);
    var s = sunCoords(d);
    var m = moonCoords(d);
    var phi = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) +
      Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra));
    var inc = Math.atan2(149598000 * Math.sin(phi), m.dist - 149598000 * Math.cos(phi));
    var angle = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra),
      Math.sin(s.dec) * Math.cos(m.dec) -
      Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));
    return {
      fraction: (1 + Math.cos(inc)) / 2,
      phase: 0.5 + 0.5 * inc * (angle < 0 ? -1 : 1) / Math.PI
    };
  }

  function phaseName(phase, en) {
    var names = en ? ['New Moon','Waxing crescent','First quarter','Waxing gibbous','Full Moon','Waning gibbous','Last quarter','Waning crescent'] : ['Luna nueva','Creciente','Cuarto creciente','Gibosa creciente','Luna llena','Gibosa menguante','Cuarto menguante','Menguante'];
    if (phase < 0.03 || phase > 0.97) return names[0];
    if (phase < 0.22) return names[1];
    if (phase < 0.28) return names[2];
    if (phase < 0.47) return names[3];
    if (phase < 0.53) return names[4];
    if (phase < 0.72) return names[5];
    if (phase < 0.78) return names[6];
    return names[7];
  }

  function moonSVG(phase, fraction) {
    var r = 46, cx = 50, cy = 50;
    var k = Math.max(0, Math.min(1, fraction));
    var rx = Math.max(0.1, Math.abs(1 - 2 * k) * r);
    var waxing = phase <= 0.5;
    var outerSweep = waxing ? 1 : 0;
    var terminatorSweep;
    if (waxing) terminatorSweep = k < 0.5 ? 0 : 1;
    else terminatorSweep = k < 0.5 ? 1 : 0;
    var d = 'M ' + cx + ' ' + (cy - r) +
      ' A ' + r + ' ' + r + ' 0 0 ' + outerSweep + ' ' + cx + ' ' + (cy + r) +
      ' A ' + rx.toFixed(2) + ' ' + r + ' 0 0 ' + terminatorSweep + ' ' + cx + ' ' + (cy - r) + ' Z';
    return '<svg viewBox="0 0 100 100" role="img" aria-label="Fase de la Luna">' +
      '<defs><radialGradient id="astroo-luna-luz" cx="38%" cy="34%" r="78%">' +
      '<stop offset="0%" stop-color="#ffffff"/><stop offset="58%" stop-color="#dbe7f5"/>' +
      '<stop offset="100%" stop-color="#93a9c4"/></radialGradient></defs>' +
      '<circle cx="50" cy="50" r="46" fill="#16263f" stroke="#355276" stroke-width="1.4"/>' +
      '<path d="' + d + '" fill="url(#astroo-luna-luz)"/>' +
      '<circle cx="50" cy="50" r="46" fill="none" stroke="#6f8fb5" stroke-width="1" opacity="0.55"/>' +
      '</svg>';
  }

  function fmt(date) {
    if (!date) return '—';
    return date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  }

  function render(lat, lng, place, isVisitorLocation) {
    currentPlaceText = place || 'Villarcayo';
    currentPlaceIsVisitor = !!isVisitorLocation;
    var now = new Date();
    window.__astrooDate = now;
    var placeEl = document.getElementById('astroo-sol-luna-lugar');
    if (placeEl) placeEl.dataset.userLocation = currentPlaceIsVisitor ? 'true' : 'false';
    var sun = sunTimes(now, lat, lng);
    var moon = moonTimes(now, lat, lng);
    var illum = moonIllumination(now);
    document.getElementById('astroo-luna-dibujo').innerHTML = moonSVG(illum.phase, illum.fraction);
    window.__astrooMoonPhase = illum.phase;
    document.getElementById('astroo-luna-fase').textContent = phaseName(illum.phase, document.documentElement.lang === 'en');
    document.getElementById('astroo-luna-porcentaje').textContent =
      Math.round(illum.fraction * 100) + ' % iluminada';
    document.getElementById('astroo-sol-sale').textContent = fmt(sun.sunrise);
    document.getElementById('astroo-sol-pone').textContent = fmt(sun.sunset);
    document.getElementById('astroo-luna-sale').textContent = fmt(moon.moonrise);
    document.getElementById('astroo-luna-pone').textContent = fmt(moon.moonset);
    document.getElementById('astroo-sol-luna-lugar').textContent = currentPlaceText;
    document.getElementById('astroo-sol-luna-fecha').textContent =
      now.toLocaleDateString(document.documentElement.lang === 'en' ? 'en-GB' : 'es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

    /* Open-Meteo (sin clave) da las horas ya calculadas para el lugar;
       si no responde, quedan las calculadas arriba en el navegador. */
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat +
      '&longitude=' + lng +
      '&daily=sunrise,sunset,moonrise,moonset,moon_phase&timezone=auto&forecast_days=1';
    fetch(url).then(function (r) { return r.json(); }).then(function (data) {
      if (!data.daily) return;
      function hora(iso) { return iso ? iso.slice(11, 16) : '—'; }
      document.getElementById('astroo-sol-sale').textContent = hora(data.daily.sunrise[0]);
      document.getElementById('astroo-sol-pone').textContent = hora(data.daily.sunset[0]);
      document.getElementById('astroo-luna-sale').textContent = hora(data.daily.moonrise[0]);
      document.getElementById('astroo-luna-pone').textContent = hora(data.daily.moonset[0]);
      if (typeof data.daily.moon_phase[0] === 'number') {
        var phase = data.daily.moon_phase[0];
        var fraction = (1 - Math.cos(2 * Math.PI * phase)) / 2;
        document.getElementById('astroo-luna-dibujo').innerHTML = moonSVG(phase, fraction);
        window.__astrooMoonPhase = phase;
        document.getElementById('astroo-luna-fase').textContent = phaseName(phase, document.documentElement.lang === 'en');
        document.getElementById('astroo-luna-porcentaje').textContent =
          Math.round(fraction * 100) + ' % iluminada';
      }
    }).catch(function () { /* se quedan los cálculos locales */ });
  }


  window.updateAstrooSolLunaLanguage = function (lang) {
    var en = lang === 'en';
    var labels = {
      'astroo-label-sol-sale': en ? 'Sunrise' : 'Sale el Sol',
      'astroo-label-sol-pone': en ? 'Sunset' : 'Se pone el Sol',
      'astroo-label-luna-sale': en ? 'Moonrise' : 'Sale la Luna',
      'astroo-label-luna-pone': en ? 'Moonset' : 'Se pone la Luna',
      'astroo-sol-luna-aviso': en ? 'Updated automatically every day.' : 'Se actualiza automáticamente cada día.',
      'astroo-sol-luna-ubicacion': en ? 'Use my location' : 'Usar mi ubicación'
    };
    Object.keys(labels).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { if (id === 'astroo-sol-luna-ubicacion') el.textContent = labels[id]; else el.textContent = labels[id]; }
    });
    var phase = document.getElementById('astroo-luna-fase');
    if (phase && window.__astrooMoonPhase !== undefined) phase.textContent = phaseName(window.__astrooMoonPhase, en);
    var place = document.getElementById('astroo-sol-luna-lugar');
    if (place) place.textContent = currentPlaceText;
    var date = document.getElementById('astroo-sol-luna-fecha');
    if (date && window.__astrooDate) date.textContent = window.__astrooDate.toLocaleDateString(en ? 'en-GB' : 'es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  };

  function requestVisitorLocation(button) {
    var en = document.documentElement.lang === 'en';
    function restoreButton() {
      if (button) button.textContent = document.documentElement.lang === 'en' ? 'Use my location' : 'Usar mi ubicación';
    }
    if (!navigator.geolocation) {
      restoreButton();
      return;
    }
    if (button) button.textContent = en ? 'Finding location…' : 'Buscando ubicación…';

    navigator.geolocation.getCurrentPosition(function (pos) {
      var lat = pos.coords.latitude;
      var lng = pos.coords.longitude;
      var language = document.documentElement.lang === 'en' ? 'en' : 'es';
      var reverseUrl = 'https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' +
        lat + '&longitude=' + lng + '&localityLanguage=' + language;

      /* Mismo servicio y criterio de localidad que la página Climatología. */
      fetch(reverseUrl).then(function (response) {
        if (!response.ok) throw new Error('Reverse geocoding unavailable');
        return response.json();
      }).then(function (data) {
        var locality = data.city || data.locality || data.localityInfo && data.localityInfo.administrative &&
          data.localityInfo.administrative.length && data.localityInfo.administrative[0].name;
        var detailParts = [data.principalSubdivision, data.countryName].filter(Boolean);
        var place = locality || (document.documentElement.lang === 'en' ? 'My location' : 'Mi ubicación');
        if (detailParts.length) place += ' · ' + detailParts.join(', ');
        render(lat, lng, place, true);
        restoreButton();
      }).catch(function () {
        var generic = document.documentElement.lang === 'en' ? 'My location' : 'Mi ubicación';
        render(lat, lng, generic, true);
        restoreButton();
      });
    }, function () {
      /* Si se deniega el permiso o falla el GPS, se conserva Villarcayo. */
      restoreButton();
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  }

  function init() {
    if (!document.getElementById('astroo-sol-luna')) return;
    /* Respaldo inmediato para que la tarjeta nunca aparezca vacía. */
    render(42.94, -3.57, 'Villarcayo', false);
    window.updateAstrooSolLunaLanguage(document.documentElement.lang || 'es');
    var button = document.getElementById('astroo-sol-luna-ubicacion');
    /* Solicita automáticamente permiso al visitante al entrar en la página. */
    requestVisitorLocation(button);
    if (button) button.addEventListener('click', function () { requestVisitorLocation(button); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
