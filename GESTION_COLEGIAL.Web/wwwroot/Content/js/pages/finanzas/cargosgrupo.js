/** Cargos masivos › Cargo a un grupo de alumnos: concepto, monto, vencimiento y comentario, con vista previa. */
$(function () {
    var alumnos = [];
    var aud = CajaAudiencia.iniciar({ nivel: "#a-nivel", grado: "#a-grado", seccion: "#a-seccion", alCambiar: invalidar });
    var token = function () { return $('input[name="__RequestVerificationToken"]').first().val(); };
    function invalidar() { $("#g-previa-panel").addClass("d-none"); alumnos = []; }

    $.getJSON("/ConceptosPago/DropdownAsync").done(function (r) {
        $("#g-concepto").html('<option value="">-- Seleccione --</option>' + Caja.filas(r).filter(function (c) { return c.EsActivo && !c.EsEliminado; })
            .map(function (c) { return '<option value="' + c.ConceptoPagoId + '">' + Caja.esc(c.Descripcion) + '</option>'; }).join(""));
    });
    $("#g-concepto, #g-monto, #g-vence").on("input change", invalidar);

    function datos() {
        return $.extend(aud.filtro(), { ConceptoId: parseInt($("#g-concepto").val(), 10) || 0, Monto: parseFloat($("#g-monto").val()) || 0, FechaVencimiento: $("#g-vence").val() || null });
    }
    function resumen() {
        var m = alumnos.filter(function (a) { return a._on; });
        var monto = parseFloat($("#g-monto").val()) || 0;
        var yaTienen = m.filter(function (a) { return a.YaTiene > 0; }).length;
        $("#g-n").text(m.length);
        $("#g-resumen").html('<strong>' + m.length + '</strong> alumnos × ' + Caja.dinero(monto) + ' = <strong>' + Caja.dinero(m.length * monto) + '</strong> (' + Caja.esc(aud.texto()) + ').' +
            (yaTienen ? ' <span class="text-danger">' + yaTienen + ' ya tienen un cargo de este concepto en ese mes: desmárquelos si no quiere duplicarlo.</span>' : ''));
        $("#g-generar").prop("disabled", m.length === 0);
    }

    $("#g-previa").on("click", function () {
        var d = datos();
        if (!d.ConceptoId) { Caja.avisar("warning", "Elija el concepto."); return; }
        if (d.Monto <= 0) { Caja.avisar("warning", "Escriba el monto del cargo."); return; }
        if (!d.FechaVencimiento) { Caja.avisar("warning", "Indique la fecha de vencimiento."); return; }
        $.ajax({ url: "/CuentasCobrar/CargosMasivosPrevisualizarAsync", type: "POST", contentType: "application/json", data: JSON.stringify(d) })
            .done(function (r) {
                alumnos = ((r.data || {}).Alumnos || []).map(function (a) { a._on = a.YaTiene === 0; return a; });
                if (!alumnos.length) { Caja.avisar("info", "No hay alumnos activos en ese grupo."); return; }
                $("#g-tbody").html(alumnos.map(function (a, i) {
                    return '<tr><td><input type="checkbox" class="g-uno" data-i="' + i + '"' + (a._on ? ' checked' : '') + ' /></td>' +
                        '<td>' + Caja.esc(a.Nombre) + '</td><td class="small">' + Caja.esc([a.Nivel, a.Grado, a.Seccion ? "Sec. " + a.Seccion : ""].filter(Boolean).join(" · ")) + '</td>' +
                        '<td class="text-right">' + Caja.dinero(a.Pendiente) + '</td>' +
                        '<td>' + (a.YaTiene > 0 ? '<span class="badge badge-warning">Ya tiene este cargo</span>' : '') + '</td></tr>';
                }).join(""));
                $("#g-todos").prop("checked", alumnos.every(function (a) { return a._on; }));
                $("#g-previa-panel").removeClass("d-none");
                resumen();
            }).fail(function (xhr) { Caja.avisar("error", Caja.errorDe(xhr)); });
    });
    $("#g-tbody").on("change", ".g-uno", function () { alumnos[$(this).data("i")]._on = this.checked; resumen(); });
    $("#g-todos").on("change", function () { var on = this.checked; alumnos.forEach(function (a) { a._on = on; }); $(".g-uno").prop("checked", on); resumen(); });

    $("#g-generar").on("click", function () {
        var m = alumnos.filter(function (a) { return a._on; });
        if (!m.length) return;
        var d = datos();
        if (!window.confirm("Se generará el cargo de " + Caja.dinero(d.Monto) + " a " + m.length + " alumnos. ¿Continuar?")) return;
        var cuerpo = { Alumnos: m.map(function (a) { return a.AlumnoId; }), ConceptoId: d.ConceptoId, Monto: d.Monto, FechaVencimiento: d.FechaVencimiento, Comentario: $.trim($("#g-coment").val()) };
        var $b = $(this).prop("disabled", true);
        $.ajax({ url: "/CuentasCobrar/CargosMasivosGenerarAsync", type: "POST", contentType: "application/json", data: JSON.stringify(cuerpo), headers: { RequestVerificationToken: token() } })
            .done(function (r) {
                var x = r.data || {};
                Caja.avisar("success", x.Generados + " cargos de " + x.Concepto + " generados por " + Caja.dinero(x.Total) + ".");
                invalidar();
            }).fail(function (xhr) { Caja.avisar("error", Caja.errorDe(xhr)); })
            .always(function () { $b.prop("disabled", false); });
    });
});
