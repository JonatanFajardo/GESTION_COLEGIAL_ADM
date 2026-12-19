/** Pagos masivos: vista previa del reparto y aplicación del mismo pago a varios alumnos. */
$(function () {
    var alumnos = [];
    var aud = CajaAudiencia.iniciar({ nivel: "#a-nivel", grado: "#a-grado", seccion: "#a-seccion", alCambiar: invalidar });
    var token = function () { return $('input[name="__RequestVerificationToken"]').first().val(); };

    function modo() { return $("input[name=p-modo]:checked").val(); }
    function invalidar() { $("#previa").addClass("d-none"); alumnos = []; }

    $("input[name=p-modo]").on("change", function () { $("#caja-monto").toggle(modo() === "Fijo"); invalidar(); });
    $("#p-monto, #p-soloDeuda").on("input change", invalidar);

    // Formas de pago
    $.getJSON("/FormasPago/DropdownAsync").done(function (r) {
        var d = Caja.filas(r);
        $("#p-forma").html('<option value="">-- Seleccione --</option>' + d.filter(function (f) { return f.EsActivo && !f.EsEliminado; })
            .map(function (f) { return '<option value="' + f.FormaPagoId + '">' + Caja.esc(f.Descripcion) + '</option>'; }).join(""));
    });

    function pintarResumen() {
        var marc = alumnos.filter(function (a) { return a._on; });
        var s = function (c) { return marc.reduce(function (t, a) { return t + (parseFloat(a[c]) || 0); }, 0); };
        $("#r-alumnos").text(marc.length);
        $("#r-pago").text(Caja.dinero(s("Pago")));
        $("#r-aplica").text(Caja.dinero(s("Aplicar")));
        $("#r-exc").text(Caja.dinero(s("Excedente")));
        $("#n-aplicar").text(marc.length);
        $("#btn-aplicar").prop("disabled", marc.length === 0);
    }

    $("#btn-previa").on("click", function () {
        var datos = $.extend(aud.filtro(), { Modo: modo(), Monto: parseFloat($("#p-monto").val()) || null, SoloConDeuda: $("#p-soloDeuda").is(":checked") });
        if (datos.Modo === "Fijo" && !datos.Monto) { Caja.avisar("warning", "Escriba el monto por alumno."); return; }
        var $b = $(this).prop("disabled", true);
        $.ajax({ url: "/PagosMasivos/PrevisualizarAsync", type: "POST", contentType: "application/json", data: JSON.stringify(datos) })
            .done(function (r) {
                alumnos = ((r.data || {}).Alumnos || []).map(function (a) { a._on = true; return a; });
                $("#resultado").addClass("d-none").empty();
                if (!alumnos.length) { $("#previa").addClass("d-none"); Caja.avisar("info", "Ningún alumno cumple: no hay a quién aplicar el pago."); return; }
                $("#previa-tbody").html(alumnos.map(function (a, i) {
                    return '<tr><td><input type="checkbox" class="m-uno" data-i="' + i + '" checked /></td>' +
                        '<td>' + Caja.esc(a.Nombre) + '<div class="small text-muted">' + Caja.esc(a.Identidad || "") + '</div></td>' +
                        '<td class="small">' + Caja.esc([a.Nivel, a.Grado, a.Seccion ? "Sec. " + a.Seccion : ""].filter(Boolean).join(" · ")) + '</td>' +
                        '<td class="text-right">' + Caja.dinero(a.Pendiente) + '</td>' +
                        '<td class="text-right">' + Caja.dinero(a.Pago) + '</td>' +
                        '<td class="text-right">' + Caja.dinero(a.Aplicar) + '</td>' +
                        '<td class="text-right ' + (a.Excedente > 0 ? 'text-info' : 'text-muted') + '">' + Caja.dinero(a.Excedente) + '</td></tr>';
                }).join(""));
                $("#m-todos").prop("checked", true);
                $("#previa").removeClass("d-none");
                pintarResumen();
            }).fail(function (xhr) { Caja.avisar("error", Caja.errorDe(xhr)); })
            .always(function () { $b.prop("disabled", false); });
    });

    $("#previa-tbody").on("change", ".m-uno", function () { alumnos[$(this).data("i")]._on = this.checked; pintarResumen(); });
    $("#m-todos").on("change", function () {
        var on = this.checked;
        alumnos.forEach(function (a) { a._on = on; });
        $(".m-uno").prop("checked", on);
        pintarResumen();
    });

    $("#btn-aplicar").on("click", function () {
        var marc = alumnos.filter(function (a) { return a._on; });
        if (!marc.length) return;
        if (!$("#p-tipo").val()) { Caja.avisar("warning", "Elija el tipo de pago."); return; }
        if (!$("#p-forma").val()) { Caja.avisar("warning", "Elija la forma de pago."); return; }
        var total = marc.reduce(function (t, a) { return t + (parseFloat(a.Pago) || 0); }, 0);
        if (!window.confirm("Se registrarán " + marc.length + " pagos por un total de " + Caja.dinero(total) + " (" + $("#p-tipo").val() + "). ¿Continuar?")) return;
        var datos = {
            Alumnos: marc.map(function (a) { return a.AlumnoId; }), Modo: modo(), Monto: parseFloat($("#p-monto").val()) || null,
            FormaPagoId: parseInt($("#p-forma").val(), 10), Tipo: $("#p-tipo").val(), Descripcion: $.trim($("#p-desc").val()),
            Referencia: $.trim($("#p-ref").val()), Filtro: aud.texto()
        };
        var $b = $(this).prop("disabled", true);
        $.ajax({ url: "/PagosMasivos/AplicarAsync", type: "POST", contentType: "application/json", data: JSON.stringify(datos), headers: { RequestVerificationToken: token() } })
            .done(function (r) {
                var d = r.data || {};
                $("#previa").addClass("d-none");
                $("#resultado").removeClass("d-none").html('<div class="alert alert-light-success">Listo: lote #' + d.LoteId + ' con <strong>' + d.Alumnos + '</strong> pagos por <strong>' +
                    Caja.dinero(d.Total) + '</strong> (aplicado a deuda ' + Caja.dinero(d.Aplicado) + ', a saldo a favor ' + Caja.dinero(d.Excedente) + '). Cada alumno tiene su recibo.</div>');
                Caja.avisar("success", "Pagos aplicados.");
                alumnos = []; cargarHistorial();
            }).fail(function (xhr) { Caja.avisar("error", Caja.errorDe(xhr)); })
            .always(function () { $b.prop("disabled", false); });
    });

    function cargarHistorial() {
        $.getJSON("/PagosMasivos/HistorialAsync").done(function (r) {
            var l = (r && r.data) || [];
            $("#historial").html(l.length ? l.map(function (x) {
                return '<tr><td>#' + x.LoteId + '</td><td class="text-nowrap">' + Caja.fechaHora(x.Fecha) + '</td><td>' + Caja.esc(x.Tipo) + '</td>' +
                    '<td>' + Caja.esc(x.Descripcion || "") + (x.Referencia ? '<div class="small text-muted">Ref. ' + Caja.esc(x.Referencia) + '</div>' : '') + '</td>' +
                    '<td>' + Caja.esc(x.FormaPago) + '</td><td class="small">' + Caja.esc(x.Filtro || "") + '</td><td class="text-right">' + x.Alumnos + '</td>' +
                    '<td class="text-right">' + Caja.dinero(x.Total) + '</td><td>' + Caja.esc(x.Usuario || "") + '</td></tr>';
            }).join("") : '<tr><td colspan="9" class="text-center text-muted">Todavía no se ha hecho ningún pago masivo.</td></tr>');
        }).fail(function () { $("#historial").html('<tr><td colspan="9" class="text-center text-muted">No se pudo cargar el historial.</td></tr>'); });
    }
    cargarHistorial();
});
