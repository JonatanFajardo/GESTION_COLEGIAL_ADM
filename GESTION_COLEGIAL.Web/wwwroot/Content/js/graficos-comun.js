/* Colores estándar de las estadísticas + ajustes comunes de Chart.js.
   Misma paleta que las tarjetas KPI (theme.css › kpi-*):
     indigo    alumnos / matrícula
     cian      personal y operación
     esmeralda dinero cobrado / lo que va bien
     ambar     pendiente / por atender
     rojo      riesgo / mora / vencido
     gris      comparación (año anterior) o sin dato */
(function () {
    'use strict';

    var C = {
        indigo: '#4f46e5',
        cian: '#06b6d4',
        esmeralda: '#10b981',
        ambar: '#f59e0b',
        rojo: '#ef4444',
        gris: '#94a3b8'
    };

    /* Para categorías sin significado propio (departamentos, formas de pago, rangos de edad…):
       los 4 colores base y luego sus tonos claros. El rojo queda fuera a propósito: significa riesgo. */
    C.serie = [C.indigo, C.cian, C.esmeralda, C.ambar, '#818cf8', '#67e8f9', '#6ee7b7', '#fcd34d', C.gris];

    /* Género con color fijo, sin importar el orden en que lleguen: labels.map(GCColores.genero) */
    C.genero = function (etiqueta) {
        var t = String(etiqueta || '').trim().toLowerCase();
        return t.indexOf('f') === 0 ? C.cian : t.indexOf('m') === 0 ? C.indigo : C.gris;
    };

    /* Relleno suave bajo una línea: GCColores.suave(GCColores.esmeralda, .12) */
    C.suave = function (hex, alfa) {
        var n = parseInt(hex.replace('#', ''), 16);
        return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + (alfa == null ? .12 : alfa) + ')';
    };

    window.GCColores = C;

    /* Piezas compartidas de los dashboards compactos (franja, "Por atender", listas con barra). */
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    var ORDEN_URG = { alta: 0, media: 1, baja: 2 };

    window.GCDash = {
        esc: esc,

        /* Dinero sin centavos, para la franja (las cifras grandes no caben con decimales). */
        dineroCorto: function (val) {
            if (val === null || val === undefined || val === '') return '—';
            var sim = window.GC && window.GC.currencySymbol ? window.GC.currencySymbol() : 'L';
            return sim + ' ' + Math.round(Number(val)).toLocaleString('es-HN');
        },

        /* Lista "Por atender": cada fila es un aviso que lleva a la pantalla dueña.
           items: [{ urg: 'alta'|'media'|'baja', area, texto, detalle?, href?, destino? }] */
        pendientes: function (ul, items, vacio) {
            if (typeof ul === 'string') ul = document.getElementById(ul);
            if (!ul) return;
            items = (items || []).slice().sort(function (x, y) {
                return (ORDEN_URG[x.urg] != null ? ORDEN_URG[x.urg] : 2) - (ORDEN_URG[y.urg] != null ? ORDEN_URG[y.urg] : 2);
            });
            if (!items.length) {
                ul.innerHTML = '<li class="lista-pendientes-vacio"><i class="bi bi-check-circle text-success mr-1"></i>' + esc(vacio || 'Nada por atender.') + '</li>';
                return;
            }
            var html = '';
            for (var i = 0; i < items.length; i++) {
                var it = items[i], urg = (it.urg || 'baja').toLowerCase();
                var cls = urg === 'alta' ? 'outline-badge-danger' : (urg === 'media' ? 'outline-badge-warning' : 'outline-badge-info');
                var prio = urg === 'alta' ? '<span class="text-danger font-weight-bold">Prioridad alta</span>'
                         : urg === 'media' ? '<span class="c-ambar font-weight-bold">Prioridad media</span>' : 'Aviso';
                var cuerpo = '<span><span class="badge ' + cls + '">' + esc(it.area || 'Aviso') + '</span></span>'
                    + '<span class="fila-quien"><div class="font-weight-bold">' + esc(it.texto) + '</div>'
                    + (it.detalle ? '<div class="small text-muted">' + esc(it.detalle) + '</div>' : '') + '</span>'
                    + '<span class="fila-cuando"><div>' + prio + '</div>' + (it.destino ? '<div>' + esc(it.destino) + '</div>' : '') + '</span>';
                html += it.href
                    ? '<li><a class="fila-pendiente" href="' + esc(it.href) + '"' + (it.destino ? ' title="Abrir ' + esc(it.destino) + '"' : '') + '>' + cuerpo + '<span class="fila-ir"><i class="bi bi-chevron-right"></i></span></a></li>'
                    : '<li><div class="fila-pendiente">' + cuerpo + '<span></span></div></li>';
            }
            ul.innerHTML = html;
        },

        /* Lista con barra proporcional (reemplaza donas y barras de pocas categorías).
           filas: [{ texto, valor, etiqueta? }]  color: un color de GCColores */
        barras: function (cont, filas, vacio, color) {
            if (typeof cont === 'string') cont = document.getElementById(cont);
            if (!cont) return;
            filas = (filas || []).filter(function (f) { return Number(f.valor) > 0; });
            if (!filas.length) { cont.innerHTML = '<p class="text-muted small mb-0">' + esc(vacio || 'Sin datos para este período.') + '</p>'; return; }
            var total = 0, max = 0;
            filas.forEach(function (f) { total += Number(f.valor); max = Math.max(max, Number(f.valor)); });
            var html = '<ul class="lista-barras">';
            for (var i = 0; i < filas.length; i++) {
                var f = filas[i], v = Number(f.valor);
                html += '<li><div class="lista-barras-fila"><span class="lista-barras-texto">' + esc(f.texto) + '</span>'
                    + '<span class="lista-barras-valor">' + esc(f.etiqueta != null ? f.etiqueta : v.toLocaleString('es-HN'))
                    + ' <small class="text-muted">' + Math.round(v / total * 100) + '%</small></span></div>'
                    + '<div class="progress"><div class="progress-bar" role="progressbar" style="width:' + (v / max * 100).toFixed(0) + '%;background:' + (f.color || color || C.indigo) + '"></div></div></li>';
            }
            cont.innerHTML = html + '</ul>';
        }
    };

    /* ── Columnas parejas ───────────────────────────────────────────────────
       Una fila .dash-equilibrar tiene dos .dash-columna del mismo ancho. Cuando cambia el alto de
       alguna tarjeta (llegan datos, se oculta el calendario, cambia el ancho), las tarjetas se
       reparten entre las dos columnas para que terminen a la misma altura y no quede un hueco.
       - Las tarjetas con data-fija no se mueven (p. ej. "Por atender", arriba a la izquierda).
       - Dentro de cada columna se respeta el orden original.
       - Con una sola columna (pantalla angosta) vuelve el orden original. */
    var SEPARACION = 16;   // = gap de .dash-columna

    function equilibrarFila(fila) {
        var cols = [];
        for (var c = 0; c < fila.children.length; c++) {
            if (fila.children[c].classList.contains('dash-columna')) cols.push(fila.children[c]);
        }
        if (cols.length !== 2) return;
        var L = cols[0], R = cols[1];

        if (!fila._tarjetas) {   // orden y lado originales, guardados la primera vez
            fila._tarjetas = [];
            [L, R].forEach(function (col, lado) {
                Array.prototype.forEach.call(col.children, function (el) { fila._tarjetas.push({ el: el, lado: lado }); });
            });
        }
        var ts = fila._tarjetas;
        var juntas = Math.abs(L.getBoundingClientRect().top - R.getBoundingClientRect().top) < 2
                  && L.getBoundingClientRect().left !== R.getBoundingClientRect().left;

        var asignar = ts.map(function (t) { return t.lado; });
        if (juntas) {
            var altos = ts.map(function (t) { return t.el.offsetParent === null ? -1 : t.el.getBoundingClientRect().height; });
            var movibles = [];
            ts.forEach(function (t, i) { if (!t.el.hasAttribute('data-fija') && altos[i] >= 0) movibles.push(i); });
            if (movibles.length <= 10) {
                var mejor = null, mejorPuntos = Infinity;
                for (var mask = 0; mask < (1 << movibles.length); mask++) {
                    var prueba = asignar.slice();
                    movibles.forEach(function (idx, b) { prueba[idx] = (mask >> b) & 1; });
                    var alto = [0, 0], cuantas = [0, 0], cambios = 0;
                    for (var i = 0; i < ts.length; i++) {
                        if (altos[i] < 0) continue;
                        alto[prueba[i]] += altos[i];
                        cuantas[prueba[i]]++;
                        if (prueba[i] !== ts[i].lado) cambios++;
                    }
                    alto[0] += Math.max(cuantas[0] - 1, 0) * SEPARACION;
                    alto[1] += Math.max(cuantas[1] - 1, 0) * SEPARACION;
                    // Lo que manda es que la columna más alta sea lo más baja posible; a igualdad, mover menos.
                    var puntos = Math.round(Math.max(alto[0], alto[1])) * 100 + cambios;
                    if (puntos < mejorPuntos) { mejorPuntos = puntos; mejor = prueba; }
                }
                if (mejor) asignar = mejor;
            }
        }

        // Solo se toca el DOM si algo cambia de columna (mover un elemento vuelve a disparar el observador).
        var cambia = ts.some(function (t, i) { return t.el.parentNode !== (asignar[i] ? R : L); });
        if (!cambia) return;
        ts.forEach(function (t, i) { (asignar[i] ? R : L).appendChild(t.el); });
    }

    var _pendiente = null;
    function programarEquilibrio() {
        clearTimeout(_pendiente);
        _pendiente = setTimeout(function () {
            Array.prototype.forEach.call(document.querySelectorAll('.dash-equilibrar'), equilibrarFila);
        }, 120);
    }

    function iniciarEquilibrio() {
        var filas = document.querySelectorAll('.dash-equilibrar');
        if (!filas.length) return;
        if (window.ResizeObserver) {
            var ro = new ResizeObserver(programarEquilibrio);
            Array.prototype.forEach.call(filas, function (fila) {
                Array.prototype.forEach.call(fila.querySelectorAll('.dash-columna > *'), function (el) { ro.observe(el); });
            });
        }
        window.addEventListener('resize', programarEquilibrio);
        programarEquilibrio();
    }
    window.GCDash.equilibrar = programarEquilibrio;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciarEquilibrio);
    else iniciarEquilibrio();

    if (!window.Chart) return;

    /* Un gráfico sin datos (todo en 0 o vacío) no dibuja ejes en cero: muestra un aviso. */
    function estaVacio(chart) {
        var ds = (chart.data && chart.data.datasets) || [];
        if (!ds.length) return true;
        for (var i = 0; i < ds.length; i++) {
            var d = ds[i].data || [];
            for (var j = 0; j < d.length; j++) {
                var v = d[j];
                if (v && typeof v === 'object') v = v.y != null ? v.y : v.x;
                if (v != null && Number(v) !== 0 && !isNaN(Number(v))) return false;
            }
        }
        return true;
    }

    /* Sin datos: el lienzo se oculta y queda una sola línea de texto, así la tarjeta no
       guarda el alto de un gráfico vacío. Vuelve a mostrarse solo cuando llegan datos. */
    function marcarVacio(chart) {
        if (chart.options && chart.options.plugins && chart.options.plugins.gcSinDatos === false) return;
        var cv = chart.canvas, padre = cv && cv.parentNode;
        if (!padre) return;
        var aviso = null;
        for (var i = 0; i < padre.children.length; i++) {
            if (padre.children[i].classList.contains('gc-sin-datos')) { aviso = padre.children[i]; break; }
        }
        if (estaVacio(chart)) {
            if (!aviso) {
                aviso = document.createElement('p');
                aviso.className = 'gc-sin-datos text-muted small mb-0';
                aviso.textContent = 'Sin datos para este período.';
                padre.insertBefore(aviso, cv);
            }
            cv.style.display = 'none';
            if (padre.classList.contains('dash-grafico')) padre.classList.add('dash-grafico-vacio');
        } else {
            if (aviso) padre.removeChild(aviso);
            if (cv.style.display === 'none') cv.style.display = '';
            padre.classList.remove('dash-grafico-vacio');
        }
    }

    Chart.register({
        id: 'gcSinDatos',
        afterInit: marcarVacio,
        afterUpdate: marcarVacio,
        beforeDraw: function (chart) {
            if (chart.options && chart.options.plugins && chart.options.plugins.gcSinDatos === false) return;
            if (!estaVacio(chart)) return;
            var ctx = chart.ctx, w = chart.width, h = chart.height;
            var oscuro = document.documentElement.classList.contains('gc-dark');
            ctx.save();
            ctx.clearRect(0, 0, w, h);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = oscuro ? '#64748b' : '#94a3b8';
            ctx.font = '600 13px ' + (Chart.defaults.font.family || 'sans-serif');
            ctx.fillText('Sin datos para este período', w / 2, h / 2);
            ctx.restore();
            return false;
        }
    });
})();
