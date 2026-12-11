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
