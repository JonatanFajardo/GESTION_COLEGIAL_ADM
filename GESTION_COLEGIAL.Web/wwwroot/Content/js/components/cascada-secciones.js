/* Filtros en cascada Nivel → Grado → Sección para los reportes académicos.
   Uso: <form data-cascada-secciones='[{"s":1,"sn":"Séptimo A","n":1,"nn":"Educación básica","c":1,"cn":"Séptimo"}]'>
        con tres selects marcados data-cascada="nivel", "grado" y "seccion". Cada uno arranca deshabilitado hasta que
        su padre tenga selección; al cambiar el padre, los hijos se limpian y recargan. */
(function ($) {
    "use strict";
    $("form[data-cascada-secciones]").each(function () {
        var $f = $(this), secciones = [];
        try { secciones = JSON.parse($f.attr("data-cascada-secciones") || "[]"); } catch (e) { secciones = []; }
        var $nivel = $f.find('[data-cascada="nivel"]'), $grado = $f.find('[data-cascada="grado"]'), $seccion = $f.find('[data-cascada="seccion"]');
        if (!$nivel.length || !$grado.length || !$seccion.length) return;

        function llenar($s, items, valor, texto, conPadre, sinPadre, hayPadre) {
            $s.empty().append($("<option>", { value: "", text: hayPadre ? conPadre : sinPadre }));
            if (hayPadre) {
                var vistos = {};
                items.forEach(function (it) {
                    if (vistos[it[valor]]) return;
                    vistos[it[valor]] = true;
                    $s.append($("<option>", { value: it[valor], text: it[texto] }));
                });
            }
            $s.prop("disabled", !hayPadre);
        }
        $nivel.on("change", function () {
            var niv = parseInt($nivel.val(), 10);
            llenar($grado, secciones.filter(function (x) { return x.n === niv; }).sort(function (a, b) { return a.c - b.c; }),
                "c", "cn", "Todos los grados", "Elija un nivel primero", !isNaN(niv));
            llenar($seccion, [], "s", "sn", "Todas las secciones", "Elija un grado primero", false);
        });
        $grado.on("change", function () {
            var niv = parseInt($nivel.val(), 10), cun = parseInt($grado.val(), 10);
            llenar($seccion, secciones.filter(function (x) { return x.n === niv && x.c === cun; })
                    .sort(function (a, b) { return String(a.sn).localeCompare(String(b.sn), "es"); }),
                "s", "sn", "Todas las secciones", "Elija un grado primero", !isNaN(cun));
        });
    });
}(jQuery));
