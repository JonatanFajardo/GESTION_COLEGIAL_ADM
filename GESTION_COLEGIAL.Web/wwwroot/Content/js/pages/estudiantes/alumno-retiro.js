/* Retirar y reingresar un alumno: abre las ventanas de _ModalesRetiro y guarda con la API.
   Botones: data-retirar="<Alu_Id>" data-nombre="..."  ·  data-reingresar="<Alu_Id>" data-nombre="...".
   Al terminar dispara el evento "alumno:movimiento" en document y, si no hay quien lo escuche, recarga la página. */
(function ($) {
    "use strict";

    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }

    function hoy() {
        var d = new Date();
        return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    }

    function postJson(url, datos) {
        return $.ajax({
            url: url, type: "POST", contentType: "application/json; charset=utf-8", data: JSON.stringify(datos),
            headers: { RequestVerificationToken: token() }, dataType: "json"
        });
    }

    function limpiar($f) {
        $f.find("[data-error]").text("");
        $f.find(".is-invalid").removeClass("is-invalid");
        $f.find(".alert").attr("hidden", true).text("");
    }

    function error($f, r, $campos) {
        var $p = r.field ? $f.find('[data-error="' + r.field + '"]') : $();
        if ($p.length) { $p.text(r.message); $campos[r.field] && $campos[r.field].addClass("is-invalid").trigger("focus"); }
        else $f.find(".alert").text(r.message || "No se pudo guardar.").removeAttr("hidden");
    }

    function terminar(r) {
        if (window.toastr) toastr.success(r.message);
        $(".modal").modal("hide");
        var evento = $.Event("alumno:movimiento");
        $(document).trigger(evento, [r]);
        if (!evento.isDefaultPrevented() && !$(document).data("movimiento-escuchado")) setTimeout(function () { location.reload(); }, 700);
    }

    $(document).on("click", "[data-retirar]", function () {
        var $f = $("#form-retiro");
        limpiar($f);
        $("#retiro-alumno").val($(this).data("retirar"));
        $("#retiro-nombre").text($(this).data("nombre") || "este alumno");
        $("#retiro-fecha").val(hoy()).attr("max", hoy());
        $("#retiro-motivo").val("");
        $("#retiro-obs").val("");
        $("#retiro-obs-ayuda").text("(opcional)");
        $("#modal-retiro").modal("show");
    });

    $(document).on("change", "#retiro-motivo", function () {
        $("#retiro-obs-ayuda").text($(this).val() === "otro" ? "(obligatoria con este motivo)" : "(opcional)");
    });

    $(document).on("submit", "#form-retiro", function (e) {
        e.preventDefault();
        var $f = $(this); limpiar($f);
        var campos = { fecha: $("#retiro-fecha"), motivo: $("#retiro-motivo"), observacion: $("#retiro-obs") };
        var $b = $("#retiro-guardar").prop("disabled", true);
        postJson($f.data("url"), {
            Alu_Id: parseInt($("#retiro-alumno").val(), 10), Fecha: $("#retiro-fecha").val(),
            Motivo: $("#retiro-motivo").val(), Observacion: $("#retiro-obs").val()
        }).done(function (r) { r.success ? terminar(r) : error($f, r, campos); })
          .fail(function () { error($f, { message: "No se pudo conectar. Intente de nuevo." }, campos); })
          .always(function () { $b.prop("disabled", false); });
    });

    $(document).on("click", "[data-reingresar]", function () {
        var $f = $("#form-reingreso");
        limpiar($f);
        $("#reingreso-alumno").val($(this).data("reingresar"));
        $("#reingreso-nombre").text($(this).data("nombre") || "El alumno");
        $("#reingreso-fecha").val(hoy()).attr("max", hoy());
        $("#reingreso-obs").val("");
        $("#modal-reingreso").modal("show");
    });

    $(document).on("submit", "#form-reingreso", function (e) {
        e.preventDefault();
        var $f = $(this); limpiar($f);
        var campos = { fecha: $("#reingreso-fecha"), observacion: $("#reingreso-obs") };
        var $b = $("#reingreso-guardar").prop("disabled", true);
        postJson($f.data("url"), {
            Alu_Id: parseInt($("#reingreso-alumno").val(), 10), Fecha: $("#reingreso-fecha").val(), Observacion: $("#reingreso-obs").val()
        }).done(function (r) { r.success ? terminar(r) : error($f, r, campos); })
          .fail(function () { error($f, { message: "No se pudo conectar. Intente de nuevo." }, campos); })
          .always(function () { $b.prop("disabled", false); });
    });
})(jQuery);
