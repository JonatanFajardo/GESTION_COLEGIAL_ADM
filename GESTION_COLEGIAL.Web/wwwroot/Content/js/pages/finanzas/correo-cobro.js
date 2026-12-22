/** Enviar por correo el recibo de un pago o el estado de cuenta (pieza compartida; ver Views/Shared/_EnviarCorreoCobro.cshtml). */
var CorreoCobro = (function () {
    var obj = {}, actual = null;

    function esc(t) { return $("<div>").text(t == null ? "" : String(t)).html(); }
    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }
    function mensaje(x, defecto) {
        try { var j = JSON.parse(x.responseText); if (j && j.message) return j.message; } catch (e) { }
        return defecto;
    }
    function resultado(texto, ok) {
        $("#cc-resultado").removeAttr("hidden").toggleClass("text-success", !!ok).toggleClass("text-danger", !ok).text(texto);
    }

    obj.abrir = function (op) {
        actual = op;
        var esRecibo = op.tipo === "recibo";
        $("#cc-titulo").text(esRecibo ? "Enviar el recibo por correo" : "Enviar el estado de cuenta por correo");
        $("#cc-lista").html('<span class="text-muted small">Cargando…</span>');
        $("#cc-resultado").attr("hidden", true).text("");
        $("#cc-prueba").attr("hidden", true);
        $("#cc-cerrar").text("Cancelar");
        $("#cc-enviar").show().prop("disabled", true);
        $("#cc-modal").modal("show");
        if (!op.alumnoId && !op.pagoId) { $("#cc-lista").html('<span class="text-danger small">No se sabe de qué alumno es.</span>'); return; }
        $.getJSON("/CorreosCobro/DestinatariosAsync", { alumnoId: op.alumnoId || 0, pagoId: op.alumnoId ? 0 : (op.pagoId || 0) }).done(function (r) {
            var cs = (r && r.data && r.data.correos) || [];
            if (!cs.length) {
                $("#cc-lista").html('<span class="text-danger small">Ningún encargado de este alumno tiene correo registrado. Agregue el correo en la ficha del encargado.</span>');
                return;
            }
            $("#cc-lista").html(cs.map(function (c) {
                return '<div class="custom-control custom-checkbox mb-1"><input type="checkbox" class="custom-control-input cc-enc" id="cc-enc-' + c.Enc_Id + '" value="' + c.Enc_Id + '" checked />' +
                    '<label class="custom-control-label" for="cc-enc-' + c.Enc_Id + '">' + esc(c.Nombre) + ' <span class="text-muted small">' + esc(c.Correo) + '</span></label></div>';
            }).join(""));
            $("#cc-prueba").removeAttr("hidden");
            $("#cc-enviar").prop("disabled", false);
        }).fail(function (x) { $("#cc-lista").html('<span class="text-danger small">' + esc(mensaje(x, "No se pudieron cargar los correos.")) + '</span>'); });
    };

    $(document).on("click", "#cc-enviar", function () {
        if (!actual) return;
        var $b = $(this);
        var ids = $(".cc-enc:checked").map(function () { return +this.value; }).get();
        if (!ids.length) { resultado("Elija al menos un encargado.", false); return; }
        var esRecibo = actual.tipo === "recibo";
        $b.prop("disabled", true);
        $.ajax({
            url: esRecibo ? "/CorreosCobro/EnviarReciboAsync" : "/CorreosCobro/EnviarEstadoCuentaAsync", type: "POST",
            contentType: "application/json; charset=utf-8", dataType: "json", headers: { RequestVerificationToken: token() },
            data: JSON.stringify({ PagoId: actual.pagoId || 0, AlumnoId: actual.alumnoId || 0, Encargados: ids })
        }).done(function (r) {
            resultado((r && r.message) || "Listo.", r && r.success);
            if (r && r.success) { $b.hide(); $("#cc-cerrar").text("Cerrar"); } else { $b.prop("disabled", false); }
        }).fail(function (x) { resultado(mensaje(x, "No se pudo enviar el correo."), false); $b.prop("disabled", false); });
    });

    return obj;
})();
