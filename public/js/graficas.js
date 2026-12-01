/**
 * Gráficas del "Resumen general" (sin librerías, funciona sin internet).
 *  - Línea: % de asistencia por día, con meta y tooltip al pasar el mouse.
 *  - Barras horizontales: % por grupo / clase.
 *  - Barra dividida: tarjeta vs. captura manual.
 * Los datos vienen en <script type="application/json" id="datos-graficas">.
 */
(function () {
  'use strict';

  var nodo = document.getElementById('datos-graficas');
  if (!nodo) return;
  var datos = JSON.parse(nodo.textContent);
  var NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs, padre) {
    var el = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    if (padre) padre.appendChild(el);
    return el;
  }
  function htmlEl(tag, clase, padre, texto) {
    var el = document.createElement(tag);
    if (clase) el.className = clase;
    if (texto != null) el.textContent = texto;
    if (padre) padre.appendChild(el);
    return el;
  }
  function fechaCorta(iso) { var p = iso.split('-'); return p[2] + '/' + p[1]; }

  /** Tooltip compartido dentro de un contenedor. */
  function crearTooltip(contenedor) {
    var tip = htmlEl('div', 'tooltip-grafica', contenedor);
    tip.hidden = true;
    return {
      mostrar: function (html, x, y) {
        tip.innerHTML = html;
        tip.hidden = false;
        var ancho = contenedor.clientWidth;
        var w = tip.offsetWidth;
        var izq = Math.min(Math.max(x - w / 2, 0), ancho - w);
        tip.style.left = izq + 'px';
        tip.style.top = Math.max(y - tip.offsetHeight - 12, 0) + 'px';
      },
      ocultar: function () { tip.hidden = true; }
    };
  }

  // ===================================================================
  //  1. Línea: asistencia por día
  // ===================================================================
  function graficaDia(el, puntos, umbral) {
    el.innerHTML = '';
    if (!puntos.length) { htmlEl('p', 'nota', el, 'Sin datos.'); return; }

    var W = Math.max(el.clientWidth, 280);
    var H = 240;
    var m = { arriba: 16, derecha: 44, abajo: 28, izquierda: 40 };
    var iw = W - m.izquierda - m.derecha;
    var ih = H - m.arriba - m.abajo;
    var n = puntos.length;
    var x = function (i) { return m.izquierda + (n === 1 ? iw / 2 : (i / (n - 1)) * iw); };
    var y = function (v) { return m.arriba + ih - (v / 100) * ih; };

    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', height: H, class: 'svg-grafica' }, el);

    // Rejilla y eje Y (0, 25, 50, 75, 100)
    [0, 25, 50, 75, 100].forEach(function (v) {
      svgEl('line', { x1: m.izquierda, x2: W - m.derecha, y1: y(v), y2: y(v), class: 'rejilla' }, svg);
      var t = svgEl('text', { x: m.izquierda - 8, y: y(v) + 4, class: 'eje', 'text-anchor': 'end' }, svg);
      t.textContent = v + '%';
    });

    // Meta (umbral)
    svgEl('line', { x1: m.izquierda, x2: W - m.derecha, y1: y(umbral), y2: y(umbral), class: 'meta' }, svg);
    var tm = svgEl('text', { x: m.izquierda + 6, y: y(umbral) - 6, class: 'eje eje-meta' }, svg);
    tm.textContent = 'Meta ' + umbral + '%';

    // Área + línea
    var linea = puntos.map(function (p, i) { return (i ? 'L' : 'M') + x(i) + ',' + y(p.porcentaje); }).join(' ');
    if (n > 1) {
      svgEl('path', { d: linea + ' L' + x(n - 1) + ',' + y(0) + ' L' + x(0) + ',' + y(0) + ' Z', class: 'area' }, svg);
    }
    svgEl('path', { d: linea, class: 'linea' }, svg);

    // Etiquetas del eje X (se saltan si no caben)
    var paso = Math.ceil(n / Math.max(Math.floor(iw / 56), 1));
    puntos.forEach(function (p, i) {
      if (i % paso !== 0 && i !== n - 1) return;
      var t = svgEl('text', { x: x(i), y: H - 8, class: 'eje', 'text-anchor': 'middle' }, svg);
      t.textContent = fechaCorta(p.fecha);
    });

    // Puntos (con anillo del color de la superficie)
    var marcas = puntos.map(function (p, i) {
      return svgEl('circle', { cx: x(i), cy: y(p.porcentaje), r: i === n - 1 ? 5.5 : 4, class: 'punto' + (p.porcentaje < umbral ? ' punto-bajo' : '') }, svg);
    });

    // Valor del último punto (etiqueta directa sólo al final)
    var ult = puntos[n - 1];
    // Si el valor queda pegado a la meta, la etiqueta va del lado contrario para no encimarse
    var cercaDeMeta = Math.abs(ult.porcentaje - umbral) < 8;
    var abajo = cercaDeMeta ? ult.porcentaje < umbral : ult.porcentaje > 90;
    var tv = svgEl('text', { x: x(n - 1) + 8, y: y(ult.porcentaje) + (abajo ? 18 : -10), class: 'valor', 'text-anchor': 'start' }, svg);
    tv.textContent = ult.porcentaje + '%';

    // Interacción: cruz vertical + tooltip del día más cercano
    var guia = svgEl('line', { y1: m.arriba, y2: m.arriba + ih, class: 'guia', visibility: 'hidden' }, svg);
    var tip = crearTooltip(el);
    var zona = svgEl('rect', { x: m.izquierda - 10, y: 0, width: iw + 20, height: H, fill: 'transparent' }, svg);

    function mover(clientX) {
      var r = svg.getBoundingClientRect();
      var px = (clientX - r.left) * (W / r.width);
      var i = n === 1 ? 0 : Math.round(((px - m.izquierda) / iw) * (n - 1));
      i = Math.max(0, Math.min(n - 1, i));
      var p = puntos[i];
      guia.setAttribute('x1', x(i)); guia.setAttribute('x2', x(i));
      guia.setAttribute('visibility', 'visible');
      marcas.forEach(function (c, k) { c.classList.toggle('activo', k === i); });
      var escala = r.width / W;
      tip.mostrar(
        '<strong>' + fechaCorta(p.fecha) + '</strong> · ' + p.porcentaje + '%<br>' +
        p.presentes + ' de ' + p.esperados + ' presentes<br>' +
        p.sesiones + (p.sesiones === 1 ? ' sesión' : ' sesiones'),
        x(i) * escala, y(p.porcentaje) * escala
      );
    }
    function salir() {
      guia.setAttribute('visibility', 'hidden');
      marcas.forEach(function (c) { c.classList.remove('activo'); });
      tip.ocultar();
    }
    zona.addEventListener('mousemove', function (e) { mover(e.clientX); });
    zona.addEventListener('mouseleave', salir);
    zona.addEventListener('touchstart', function (e) { mover(e.touches[0].clientX); }, { passive: true });
    zona.addEventListener('touchend', salir);
  }

  // ===================================================================
  //  2. Barras horizontales: % por grupo o clase
  // ===================================================================
  function graficaGrupos(el, filas, umbral) {
    el.innerHTML = '';
    if (!filas.length) { htmlEl('p', 'nota', el, 'Sin datos.'); return; }
    var tip = crearTooltip(el);
    var lista = htmlEl('div', 'barras', el);

    filas.forEach(function (f) {
      var fila = htmlEl('div', 'barra-fila', lista);
      fila.tabIndex = 0;
      htmlEl('div', 'barra-nombre', fila, f.nombre).title = f.nombre;
      var pista = htmlEl('div', 'barra-pista', fila);
      var barra = htmlEl('div', 'barra-valor', pista);
      barra.style.width = '0%';
      requestAnimationFrame(function () { barra.style.width = f.porcentaje + '%'; });
      var meta = htmlEl('div', 'barra-meta', pista);
      meta.style.left = umbral + '%';
      var val = htmlEl('div', 'barra-num', fila);
      val.textContent = f.porcentaje + '%';
      if (f.porcentaje < umbral) {
        fila.classList.add('bajo');
        htmlEl('span', 'pastilla pastilla-error', val, '▼ bajo');
      }

      function mostrar() {
        var r = fila.getBoundingClientRect();
        var rc = el.getBoundingClientRect();
        tip.mostrar(
          '<strong>' + f.nombre + '</strong><br>' + f.porcentaje + '% de asistencia<br>' +
          f.presentes + ' de ' + f.esperados + ' · ' + f.sesiones + (f.sesiones === 1 ? ' sesión' : ' sesiones'),
          r.left - rc.left + r.width / 2, r.top - rc.top
        );
      }
      fila.addEventListener('mouseenter', mostrar);
      fila.addEventListener('focus', mostrar);
      fila.addEventListener('mouseleave', tip.ocultar);
      fila.addEventListener('blur', tip.ocultar);
    });
  }

  // ===================================================================
  //  3. Barra dividida: tarjeta vs. manual
  // ===================================================================
  function graficaMetodo(el, met) {
    el.innerHTML = '';
    var total = met.tarjeta + met.manual;
    if (!total) { htmlEl('p', 'nota', el, 'Aún no hay registros.'); return; }
    var pctT = met.pctTarjeta;
    var pctM = Math.round((100 - pctT) * 10) / 10;

    var grande = htmlEl('div', 'metodo-grande', el);
    htmlEl('strong', '', grande, pctT + '%');
    htmlEl('span', '', grande, 'de los registros se hicieron con la tarjeta universitaria');

    var tip = crearTooltip(el);
    var barra = htmlEl('div', 'barra-dividida', el);
    [['tarjeta', 'Tarjeta', met.tarjeta, pctT], ['manual', 'Manual', met.manual, pctM]].forEach(function (s) {
      if (!s[2]) return;
      var seg = htmlEl('div', 'segmento segmento-' + s[0], barra);
      seg.style.flexGrow = s[2];
      seg.tabIndex = 0;
      function mostrar() {
        var r = seg.getBoundingClientRect(), rc = el.getBoundingClientRect();
        tip.mostrar('<strong>' + s[1] + '</strong><br>' + s[2].toLocaleString('es-MX') + ' registros · ' + s[3] + '%',
          r.left - rc.left + r.width / 2, r.top - rc.top);
      }
      seg.addEventListener('mouseenter', mostrar);
      seg.addEventListener('focus', mostrar);
      seg.addEventListener('mouseleave', tip.ocultar);
      seg.addEventListener('blur', tip.ocultar);
    });

    var leyenda = htmlEl('ul', 'leyenda', el);
    [['tarjeta', 'Con tarjeta', met.tarjeta, pctT], ['manual', 'Captura manual', met.manual, pctM]].forEach(function (s) {
      var li = htmlEl('li', '', leyenda);
      htmlEl('span', 'muestra muestra-' + s[0], li);
      htmlEl('span', '', li, s[1]);
      htmlEl('strong', '', li, s[2].toLocaleString('es-MX') + ' (' + s[3] + '%)');
    });
  }

  // ===================================================================
  function dibujar() {
    var d = document.getElementById('grafica-dia');
    if (d) graficaDia(d, datos.porDia, datos.umbral);
  }
  dibujar();
  var g = document.getElementById('grafica-grupo');
  if (g) graficaGrupos(g, datos.porGrupo, datos.umbral);
  var me = document.getElementById('grafica-metodo');
  if (me) graficaMetodo(me, datos.metodo);

  // La línea se vuelve a dibujar al cambiar el ancho de la ventana
  var espera;
  window.addEventListener('resize', function () {
    clearTimeout(espera);
    espera = setTimeout(dibujar, 150);
  });
})();
