(function ($) {
    "use strict";
    var BASE = "/misrecuperaciones/";

    function esc(s) {
        return String(s === null || s === undefined ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function num(n) { return n === null || n === undefined ? "—" : Number(n).toLocaleString("es-HN", { maximumFractionDigits: 0 }); }
    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }
    function avisar(ok, msg) {
        try { if (window.toastr) { toastr[ok ? "success" : "error"](msg); return; } } catch (e) { }
        window.alert(msg);
    }
    var TXT = { aprobado: "Aprobada", recuperacion: "En recuperación", reprobado: "Reprobada" };
    var CLS = { aprobado: "badge-success", recuperacion: "badge-warning", reprobado: "badge-danger" };

    function pintar(filas) {
        var $b = $("#mr-cuerpo");
        if (!filas.length) {
            $b.html('<tr><td colspan="7" class="text-center text-muted">No tiene materias en recuperación para registrar. Aparecen aquí cuando Dirección inicia el cierre del año y calcula los resultados.</td></tr>');
            return;
        }
        $b.html(filas.map(function (x) {
            var nota;
            if (x.Editable) {
                nota = '<div class="input-group input-group-sm"><input type="number" class="form-control" min="0" max="100" step="1" value="' +
                    (x.NotaRecuperacion === null ? "" : esc(Number(x.NotaRecuperacion))) + '" aria-label="Nota de recuperación de ' + esc(x.Alumno) + ' en ' + esc(x.Materia) + '">' +
                    '<div class="input-group-append"><button type="button" class="btn btn-primary mr-guardar">Guardar</button>' +
                    (x.NotaRecuperacion !== null ? '<button type="button" class="btn btn-outline-danger mr-quitar" title="Quitar la nota de recuperación">Quitar</button>' : "") +
                    "</div></div>";
            } else {
                nota = (x.NotaRecuperacion === null ? "—" : esc(num(x.NotaRecuperacion))) + ' <span class="small text-muted">decisión confirmada</span>';
            }
            return '<tr data-rea="' + x.Rea_Id + '"><td>' + esc(x.Alumno) + '<div class="small text-muted">' + esc(x.Identidad) + "</div></td>" +
                "<td>" + esc(x.Grado) + " · " + esc(x.Seccion) + "</td><td>" + esc(x.Materia) + "</td>" +
                '<td class="text-right">' + esc(num(x.Promedio)) + '</td><td class="text-right">' + esc(num(x.NotaMinima)) + "</td>" +
                "<td>" + nota + '</td><td><span class="badge ' + (CLS[x.Resultado] || "badge-secondary") + '">' + esc(TXT[x.Resultado] || x.Resultado) + "</span>" +
                (x.NotaRecuperacion !== null && x.AproboRecuperacion === false ? ' <span class="small text-danger">no aprobó</span>' : "") + "</td></tr>";
        }).join(""));
    }

    function cargar() {
        $.getJSON(BASE + "listasync").done(function (r) {
            pintar((r && r.data) ? r.data : (Array.isArray(r) ? r : []));
        }).fail(function () {
            $("#mr-cuerpo").html('<tr><td colspan="7" class="text-center text-danger">No se pudo cargar. Intente de nuevo.</td></tr>');
        });
    }

    function guardar($b, quitar) {
        var $tr = $b.closest("tr"), valor = $tr.find("input[type=number]").val();
        if (!quitar && (valor === "" || isNaN(valor))) { avisar(false, "Escriba la nota de recuperación (0 a 100)."); return; }
        $b.prop("disabled", true);
        $.ajax({
            url: BASE + "guardarasync", type: "POST", contentType: "application/json; charset=utf-8",
            data: JSON.stringify({ Rea_Id: parseInt($tr.data("rea"), 10), Nota: quitar ? null : parseFloat(valor) }),
            headers: { RequestVerificationToken: token() }, dataType: "json"
        }).done(function (r) {
            avisar(!!r.success, r.message);
            if (r.success) cargar(); else $b.prop("disabled", false);
        }).fail(function () { avisar(false, "No se pudo guardar. Intente de nuevo."); $b.prop("disabled", false); });
    }

    $(function () {
        $("#mr-cuerpo").on("click", ".mr-guardar", function () { guardar($(this), false); });
        $("#mr-cuerpo").on("click", ".mr-quitar", function () { guardar($(this), true); });
        cargar();
    });
})(jQuery);
