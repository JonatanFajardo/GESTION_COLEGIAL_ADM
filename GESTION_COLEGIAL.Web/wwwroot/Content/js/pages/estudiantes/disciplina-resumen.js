/* Resumen de disciplina: un desglose por pestaña (tipo, estado, mes, sección, alumnos), con filtros de fecha y exportación. */
var DisciplinaResumen = (function ($) {
    "use strict";
    var cfg, tablas = {};

    function esc(t) { return $("<div>").text(t == null ? "" : t).html(); }

    function url(por) {
        var q = ["por=" + por];
        if ($("#dr-desde").val()) q.push("desde=" + $("#dr-desde").val());
        if ($("#dr-hasta").val()) q.push("hasta=" + $("#dr-hasta").val());
        if ($("#dr-tipo").val()) q.push("tipo=" + $("#dr-tipo").val());
        return cfg.url + "?" + q.join("&");
    }

    function crear(por, titulo, conDetalle, alCargar) {
        var cols = [{ title: titulo, field: "Etiqueta", minWidth: 200 }];
        if (conDetalle) cols.push({ title: "Grado y sección", field: "Detalle", minWidth: 160 });
        cols.push({ title: "Casos", field: "Total", hozAlign: "center", width: 100, sorter: "number" });
        cols.push({ title: "Abiertos", field: "Abiertos", hozAlign: "center", width: 110, sorter: "number" });
        cols.push({ title: "Proporción", field: "Proporcion", headerSort: false, download: false, minWidth: 160,
            formatter: function (c) {
                var maxi = c.getTable()._drMax || 1;
                return '<div class="est-barra"><span style="width:' + Math.round(c.getData().Total * 100 / maxi) + '%"></span></div>';
            } });
        tablas[por] = GcTabla.crear({
            elemento: "#tabla-dr-" + por, nombre: "disciplina-" + por, url: url(por),
            archivo: "disciplina-por-" + por, tituloPdf: "Casos de disciplina: " + titulo.toLowerCase(),
            buscarEn: ["Etiqueta", "Detalle"], filasPorPagina: 50, vacio: "No hay casos con esos filtros.",
            columnas: cols,
            alCargar: function (filas) {
                tablas[por].tabla._drMax = Math.max.apply(null, [1].concat(filas.map(function (d) { return d.Total; })));
                if (alCargar) alCargar(filas);
                tablas[por].tabla.redraw(true);
            }
        });
    }

    function aplicar() { Object.keys(tablas).forEach(function (k) { tablas[k].tabla.setData(url(k)); }); }

    function limpiar() {
        var h = new Date(), p = function (n) { return ("0" + n).slice(-2); };
        var anio = h.getMonth() >= 1 ? h.getFullYear() : h.getFullYear() - 1;
        $("#dr-desde").val(anio + "-02-01");
        $("#dr-hasta").val(h.getFullYear() + "-" + p(h.getMonth() + 1) + "-" + p(h.getDate()));
        $("#dr-tipo").val("");
        aplicar();
    }

    return {
        init: function (c) {
            cfg = c;
            $(function () {
                // Los indicadores salen del desglose por estado (cuenta cada caso una vez).
                crear("estado", "Estado", false, function (filas) {
                    var total = 0, abiertos = 0;
                    filas.forEach(function (d) { total += d.Total; abiertos += d.Abiertos; });
                    $("#kpi-total").text(total); $("#kpi-abiertos").text(abiertos); $("#kpi-cerrados").text(total - abiertos);
                });
                crear("tipo", "Tipo de caso", false);
                crear("mes", "Mes", false);
                crear("seccion", "Sección", false);
                crear("alumno", "Alumno", true);
                $("#dr-aplicar").on("click", aplicar);
                $("#dr-limpiar").on("click", limpiar);
                $('a[data-toggle="tab"]').on("shown.bs.tab", function () { Object.keys(tablas).forEach(function (k) { tablas[k].tabla.redraw(true); }); });
            });
        }
    };
})(jQuery);
