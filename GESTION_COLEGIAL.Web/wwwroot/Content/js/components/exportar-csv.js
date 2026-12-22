/* Exportar a Excel (CSV) las tablas de un contenedor, hecho en el navegador.
   Uso: <button data-exportar-csv="#contenedor" data-archivo="ranking.csv">. Las celdas o columnas con
   data-csv-omitir no salen. Si el contenedor tiene varias tablas, salen una tras otra con una línea en blanco. */
(function ($) {
    "use strict";
    function texto(td) { return $(td).text().replace(/\s+/g, " ").trim(); }
    function campo(v) { return /[";\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    function filas(tabla) {
        var omitir = [], out = [];
        $(tabla).find("thead tr").first().children().each(function (i) { if (this.hasAttribute("data-csv-omitir")) omitir.push(i); });
        $(tabla).find("tr").each(function () {
            if (this.hidden) return;
            var c = [];
            $(this).children("th,td").each(function (i) { if (omitir.indexOf(i) < 0) c.push(campo(texto(this))); });
            out.push(c.join(";"));
        });
        return out;
    }
    $(document).on("click", "[data-exportar-csv]", function () {
        var $cont = $(this.getAttribute("data-exportar-csv"));
        if (!$cont.length) return;
        var bloques = [];
        $cont.find("table").each(function () {
            var cab = $(this).closest("[data-csv-titulo]").attr("data-csv-titulo");
            var f = filas(this);
            if (f.length) bloques.push((cab ? campo(cab) + "\r\n" : "") + f.join("\r\n"));
        });
        if (!bloques.length) return;
        var blob = new Blob(["﻿" + bloques.join("\r\n\r\n")], { type: "text/csv;charset=utf-8" });
        var url = URL.createObjectURL(blob), a = document.createElement("a");
        a.href = url; a.download = this.getAttribute("data-archivo") || "reporte.csv";
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
}(jQuery));
