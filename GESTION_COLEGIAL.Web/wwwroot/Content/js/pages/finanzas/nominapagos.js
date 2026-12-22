/** Nómina de docentes: cerrar la planilla del mes, registrar pagos por docente, saldos e historial.
 *  Se apoya en nominadocentes.js (filtros #filtroAnio / #filtroSemestre y las tarjetas de docentes). */
var NominaPagos = (function () {
    var obj = {};
    var $panel, PUEDE = false;
    var esc = Caja.esc, dinero = Caja.dinero;
    var st = { planilla: null, detalle: [], horas: {}, formas: [], efectivoId: 0, anioHoras: 0, mesHoras: 0, pago: null, anular: null, hist: null };
    var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

    function anio() { return +$("#filtroAnio").val(); }
    function semestre() { return +$("#filtroSemestre").val(); }
    function mes() { return +$("#npMes").val(); }
    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }
    function msgError(x, def) {
        try { var j = JSON.parse(x.responseText); if (j && j.message) return j.message; } catch (e) { }
        return def || "No se pudo completar la operación.";
    }
    function enviar(url, datos) {
        return $.ajax({ url: url, type: "POST", contentType: "application/json; charset=utf-8", dataType: "json",
                        data: JSON.stringify(datos), headers: { RequestVerificationToken: token() } });
    }
    function error($p, t) { if (!t) $p.attr("hidden", true).text(""); else $p.text(t).removeAttr("hidden"); }
    function hoy() { return Caja.iso(new Date()); }
    function nombreMes() { return MESES[mes() - 1] + " " + anio(); }

    /* ───────────── carga ───────────── */

    function cargarFormas() {
        return $.getJSON("/NominaDocentes/FormasPagoAsync").done(function (r) {
            st.formas = Caja.filas(r).filter(function (f) { return f.EsActivo !== false && !f.EsEliminado; })
                .sort(function (a, b) { return a.FormaPagoId - b.FormaPagoId; });
            var ef = st.formas.filter(function (f) { return /^efectivo/i.test(f.Descripcion || ""); })[0];
            st.efectivoId = ef ? ef.FormaPagoId : 0;
            $("#npPagoForma").html(st.formas.map(function (f) { return '<option value="' + f.FormaPagoId + '">' + esc(f.Descripcion) + "</option>"; }).join(""));
        });
    }

    function cargarHoras() {
        return $.getJSON("/NominaDocentes/HorasSustituidasAsync", { anio: anio(), mes: mes() }).done(function (r) {
            st.horas = {};
            ((r && r.data) || []).forEach(function (h) { st.horas[h.Emp_Id] = h; });
        }).fail(function () { st.horas = {}; });
    }

    function cargarPlanilla() {
        return $.getJSON("/NominaDocentes/PlanillaCerradaAsync", { anio: anio(), semestre: semestre(), mes: mes() }).done(function (r) {
            var d = (r && r.data) || {};
            st.planilla = d.planilla || null;
            st.detalle = d.detalle || [];
        }).fail(function () { st.planilla = null; st.detalle = []; });
    }

    function refrescar() {
        $("#npEstado").html('<span class="text-muted">Cargando…</span>');
        $.when(cargarPlanilla(), cargarHoras()).always(function () { pintar(); decorarTarjetas(); });
    }

    /* ───────────── pintar ───────────── */

    function horasTxt(h) {
        if (!h) return "—";
        return (parseFloat(h.Horas) || 0).toLocaleString("es-HN", { maximumFractionDigits: 2 }) + " h";
    }

    function pintar() {
        var p = st.planilla, $e = $("#npEstado");
        if (!p) {
            var bot = PUEDE ? ' <button type="button" class="btn btn-primary btn-sm ml-2" id="npCerrarBtn"><i class="bi bi-lock mr-1"></i> Cerrar planilla de ' + esc(nombreMes()) + "</button>" : "";
            $e.html('<span class="badge badge-secondary">Abierta</span> La planilla de ' + esc(nombreMes()) + " todavía no está cerrada (el cálculo de abajo es en vivo)." + bot);
            $("#npTablaWrap").attr("hidden", true);
            return;
        }
        var neto = parseFloat(p.TotalNeto) || 0, pag = parseFloat(p.TotalPagado) || 0, saldo = neto - pag;
        $e.html('<span class="badge badge-' + (saldo <= 0 ? "success" : "info") + '">Cerrada</span> ' +
            esc(p.NombreMes) + " " + p.Npl_Anio + " · " + p.Docentes + " docentes · neto " + dinero(neto) + " · pagado " + dinero(pag) +
            " · <strong class=\"" + (saldo > 0 ? "text-danger" : "text-success") + '">' + (saldo > 0 ? "falta " + dinero(saldo) : "todo pagado") + "</strong>" +
            ' <span class="text-muted small">(cerrada ' + esc(Caja.fechaHora(p.Npl_FechaCierre)) + (p.UsuarioCierra ? " por " + esc(p.UsuarioCierra) : "") + ")</span>");
        $("#npTablaWrap").removeAttr("hidden");
        $("#npTablaTitulo").text("Pagos de la planilla de " + nombreMes());
        $("#npPagarTodo").toggle(PUEDE && saldo > 0);
        $("#npFilas").html(st.detalle.map(function (d) {
            var cls = d.Estado === "pagado" ? "success" : (d.Estado === "parcial" ? "warning" : "secondary");
            var txt = d.Estado === "pagado" ? "Pagado" : (d.Estado === "parcial" ? "Parcial" : "Pendiente");
            var h = d.HorasSustituidas;
            return "<tr><td>" + esc(d.Nombre) + "</td>" +
                '<td class="text-right">' + dinero(d.Neto) + "</td>" +
                '<td class="text-right">' + dinero(d.Pagado) + "</td>" +
                '<td class="text-right font-weight-bold ' + (d.Saldo > 0 ? "text-danger" : "") + '">' + dinero(d.Saldo) + "</td>" +
                '<td class="text-right">' + (h == null ? "—" : (parseFloat(h) || 0).toLocaleString("es-HN", { maximumFractionDigits: 2 }) + " h") + "</td>" +
                '<td><span class="badge badge-' + cls + '">' + txt + "</span></td>" +
                '<td class="text-center text-nowrap">' +
                (PUEDE && d.Saldo > 0 ? '<button type="button" class="btn btn-sm btn-outline-primary mr-1 np-pagar" data-id="' + d.Npd_Id + '"><i class="bi bi-cash-coin mr-1"></i>Pagar</button>' : "") +
                '<button type="button" class="btn btn-sm btn-outline-primary np-hist" data-id="' + d.Npd_Id + '" title="Ver pagos" aria-label="Ver pagos"><i class="bi bi-clock-history"></i></button></td></tr>';
        }).join("") || '<tr><td colspan="7" class="text-center text-muted py-3">Sin docentes en la planilla.</td></tr>');
    }

    // Texto extra en cada tarjeta de docente: horas sustituidas del mes y, si hay planilla, lo pagado.
    function decorarTarjetas() {
        $(".nd-extra").each(function () {
            var emp = +$(this).data("emp"), partes = [];
            var h = st.horas[emp];
            if (h && (parseFloat(h.Horas) || 0) > 0)
                partes.push('<div class="d-flex justify-content-between"><span class="text-muted">Horas sustituidas en ' + esc(MESES[mes() - 1]) + '</span><b class="text-info">' + horasTxt(h) + "</b></div>");
            var d = st.detalle.filter(function (x) { return x.Emp_Id === emp; })[0];
            if (d) partes.push('<div class="d-flex justify-content-between"><span class="text-muted">' + (d.Estado === "pagado" ? "Pagado" : "Saldo pendiente") + '</span><b class="' + (d.Saldo > 0 ? "text-danger" : "text-success") + '">' + dinero(d.Saldo > 0 ? d.Saldo : d.Pagado) + "</b></div>");
            $(this).html(partes.join(""));
        });
    }

    obj.alRender = function () { if ($panel) decorarTarjetas(); };

    /* ───────────── cerrar planilla ───────────── */

    $(document).on("click", "#npCerrarBtn", function () {
        var n = $("#ndContador").text();
        var conHoras = Object.keys(st.horas).length;
        $("#npCerrarTitulo").text("Cerrar la planilla de " + nombreMes());
        $("#npCerrarTexto").html("Se guarda una foto del cálculo de <strong>" + esc(nombreMes()) + "</strong> (año " + anio() + ", semestre " + semestre() + ") para todos los docentes de la lista (" + esc(n) + ")." +
            (conHoras ? " Se anotan también las horas sustituidas del mes (" + conHoras + " docente" + (conHoras === 1 ? "" : "s") + ")." : "") +
            " Una planilla cerrada <strong>no se vuelve a calcular</strong>: si cambian los horarios después, la planilla queda como estaba.");
        $("#npCerrarNota").val(""); error($("#npCerrarError"), "");
        $("#npModalCerrar").modal("show");
    });
    $("#npCerrarOk").on("click", function () {
        var $b = $(this);
        $b.prop("disabled", true);
        enviar("/NominaDocentes/CerrarPlanillaAsync", { Anio: anio(), Semestre: semestre(), Mes: mes(), Nota: $.trim($("#npCerrarNota").val()) }).done(function (r) {
            if (r && r.success) { $("#npModalCerrar").modal("hide"); Caja.avisar("success", r.message); refrescar(); return; }
            error($("#npCerrarError"), (r && r.message) || "No se pudo cerrar la planilla.");
        }).fail(function (x) { error($("#npCerrarError"), msgError(x)); }).always(function () { $b.prop("disabled", false); });
    });

    /* ───────────── pagar ───────────── */

    function pintarRef() {
        var ef = +$("#npPagoForma").val() === st.efectivoId;
        $("#npPagoRefReq").attr("hidden", ef);
        $("#npPagoRef").attr("placeholder", ef ? "Opcional" : "Obligatoria");
    }
    $("#npPagoForma").on("change", pintarRef);

    function abrirPago(modo, d) {
        st.pago = { modo: modo, d: d };
        error($("#npPagoError"), "");
        $("#npPagoFecha").val(hoy()).attr("max", hoy());
        $("#npPagoForma").val(st.efectivoId || $("#npPagoForma option:first").val());
        $("#npPagoRef").val(""); $("#npPagoNota").val("");
        if (modo === "uno") {
            $("#npPagoTitulo").text("Pagar a " + d.Nombre);
            $("#npPagoTexto").html("Neto " + dinero(d.Neto) + " · pagado " + dinero(d.Pagado) + " · <strong>saldo " + dinero(d.Saldo) + "</strong>");
            $("#npPagoMontoBox, #npPagoNotaBox").show();
            $("#npPagoMonto").val((+d.Saldo).toFixed(2)).attr("max", d.Saldo);
            $("#npPagoOk").text("Registrar pago");
        } else {
            var pend = st.detalle.filter(function (x) { return x.Saldo > 0; });
            var total = pend.reduce(function (s, x) { return s + (+x.Saldo); }, 0);
            $("#npPagoTitulo").text("Pagar toda la planilla de " + nombreMes());
            $("#npPagoTexto").html("Se paga el saldo de <strong>" + pend.length + "</strong> docente(s): <strong>" + dinero(total) + "</strong>, con la misma fecha, forma y referencia.");
            $("#npPagoMontoBox, #npPagoNotaBox").hide();
            $("#npPagoOk").text("Pagar " + dinero(total));
        }
        pintarRef();
        $("#npModalPago").modal("show");
    }
    $(document).on("click", ".np-pagar", function () {
        var id = +$(this).data("id");
        abrirPago("uno", st.detalle.filter(function (x) { return x.Npd_Id === id; })[0]);
    });
    $(document).on("click", "#npPagarTodo", function () { abrirPago("lote"); });

    $("#npPagoOk").on("click", function () {
        var $b = $(this), $e = $("#npPagoError"), p = st.pago;
        var fecha = $("#npPagoFecha").val(), forma = +$("#npPagoForma").val() || 0, ref = $.trim($("#npPagoRef").val());
        if (!fecha) { error($e, "Indique la fecha del pago."); return; }
        if (fecha > hoy()) { error($e, "Un pago no puede tener fecha futura."); return; }
        if (!forma) { error($e, "Elija cómo se pagó."); return; }
        if (forma !== st.efectivoId && !ref) { error($e, "Agregue la referencia del pago (número de cheque o transferencia)."); return; }
        var url, datos;
        if (p.modo === "uno") {
            var monto = parseFloat($("#npPagoMonto").val()) || 0;
            if (!(monto > 0)) { error($e, "El monto debe ser mayor que cero."); return; }
            if (monto > p.d.Saldo + 0.001) { error($e, "El monto pasa del saldo pendiente (" + dinero(p.d.Saldo) + ")."); return; }
            url = "/NominaDocentes/RegistrarPagoAsync";
            datos = { DetalleId: p.d.Npd_Id, Fecha: fecha, Monto: monto, FormaPagoId: forma, Referencia: ref, Nota: $.trim($("#npPagoNota").val()) };
        } else {
            url = "/NominaDocentes/PagarPlanillaAsync";
            datos = { PlanillaId: st.planilla.Npl_Id, Fecha: fecha, FormaPagoId: forma, Referencia: ref };
        }
        error($e, "");
        $b.prop("disabled", true);
        enviar(url, datos).done(function (r) {
            if (r && r.success) { $("#npModalPago").modal("hide"); Caja.avisar("success", r.message); refrescar(); return; }
            error($e, (r && r.message) || "No se pudo registrar el pago.");
        }).fail(function (x) { error($e, msgError(x)); }).always(function () { $b.prop("disabled", false); });
    });

    /* ───────────── historial / anular ───────────── */

    function pintarHist(filas) {
        $("#npHistFilas").html(filas.length ? filas.map(function (g) {
            var anul = g.Npg_EsAnulado === true;
            return "<tr" + (anul ? ' class="text-muted"' : "") + "><td>" + esc(Caja.fecha(g.Npg_Fecha)) + "</td>" +
                "<td>" + esc(g.NombreMes) + " " + g.Npl_Anio + "</td>" +
                "<td>" + esc(g.FormaPago) + (g.Npg_Referencia ? '<div class="small text-muted">' + esc(g.Npg_Referencia) + "</div>" : "") + "</td>" +
                '<td class="text-right">' + (anul ? "<s>" + dinero(g.Npg_Monto) + "</s>" : "<strong>" + dinero(g.Npg_Monto) + "</strong>") + "</td>" +
                "<td>" + esc(g.UsuarioRegistra || "—") + '<div class="small text-muted">' + esc(Caja.fechaHora(g.Npg_FechaRegistra)) + "</div></td>" +
                '<td class="text-center">' + (anul ? '<span class="badge badge-danger" title="' + esc(g.Npg_MotivoAnulacion || "") + '">Anulado</span>'
                    : (PUEDE ? '<button type="button" class="btn btn-sm btn-outline-danger np-anular" data-id="' + g.Npg_Id + '" title="Anular"><i class="bi bi-x-circle"></i></button>' : "")) + "</td></tr>";
        }).join("") : '<tr><td colspan="6" class="text-center text-muted py-3">Todavía no hay pagos registrados.</td></tr>');
    }
    function cargarHist() {
        var q = st.hist;
        $("#npHistFilas").html('<tr><td colspan="6" class="text-center text-muted py-3">Cargando…</td></tr>');
        $.getJSON("/NominaDocentes/HistorialPagosAsync", q).done(function (r) { pintarHist((r && r.data) || []); })
            .fail(function (x) { $("#npHistFilas").html('<tr><td colspan="6" class="text-danger py-3">' + esc(msgError(x, "No se pudo cargar.")) + "</td></tr>"); });
    }
    $(document).on("click", ".np-hist", function () {
        var id = +$(this).data("id");
        var d = st.detalle.filter(function (x) { return x.Npd_Id === id; })[0];
        st.hist = { detalleId: id };
        $("#npHistTitulo").text("Pagos de " + (d ? d.Nombre : "") + " · " + nombreMes());
        $("#npAnular").attr("hidden", true);
        cargarHist();
        $("#npModalHist").modal("show");
    });
    $(document).on("click", ".np-anular", function () {
        st.anular = +$(this).data("id");
        $("#npAnularMotivo").val(""); error($("#npAnularError"), "");
        $("#npAnular").removeAttr("hidden");
        $("#npAnularMotivo").trigger("focus");
    });
    $("#npAnularNo").on("click", function () { $("#npAnular").attr("hidden", true); });
    $("#npAnularOk").on("click", function () {
        var motivo = $.trim($("#npAnularMotivo").val()), $b = $(this);
        if (!motivo) { error($("#npAnularError"), "Escriba por qué se anula el pago."); return; }
        $b.prop("disabled", true);
        enviar("/NominaDocentes/AnularPagoAsync", { PagoId: st.anular, Motivo: motivo }).done(function (r) {
            if (r && r.success) { $("#npAnular").attr("hidden", true); Caja.avisar("success", r.message); cargarHist(); refrescar(); return; }
            error($("#npAnularError"), (r && r.message) || "No se pudo anular el pago.");
        }).fail(function (x) { error($("#npAnularError"), msgError(x)); }).always(function () { $b.prop("disabled", false); });
    });

    /* ───────────── saldos del año ───────────── */

    $(document).on("click", "#npSaldosBtn", function () {
        $("#npSaldosTitulo").text("Saldos por docente · " + anio());
        $("#npSaldosFilas").html('<tr><td colspan="6" class="text-center text-muted py-3">Cargando…</td></tr>');
        $("#npModalSaldos").modal("show");
        $.getJSON("/NominaDocentes/SaldosAsync", { anio: anio() }).done(function (r) {
            var f = (r && r.data) || [];
            $("#npSaldosFilas").html(f.length ? f.map(function (s) {
                return "<tr><td>" + esc(s.Nombre) + '</td><td class="text-right">' + s.Planillas + '</td><td class="text-right">' + dinero(s.Neto) + '</td><td class="text-right">' + dinero(s.Pagado) +
                    '</td><td class="text-right font-weight-bold ' + (s.Saldo > 0 ? "text-danger" : "text-success") + '">' + dinero(s.Saldo) + "</td><td>" + esc(s.UltimoPago ? Caja.fecha(s.UltimoPago) : "—") + "</td></tr>";
            }).join("") : '<tr><td colspan="6" class="text-center text-muted py-3">No hay planillas cerradas en ' + anio() + ".</td></tr>");
        }).fail(function (x) { $("#npSaldosFilas").html('<tr><td colspan="6" class="text-danger py-3">' + esc(msgError(x, "No se pudo cargar.")) + "</td></tr>"); });
    });

    /* ───────────── arranque ───────────── */

    $(function () {
        $panel = $("#npPanel");
        if (!$panel.length) return;
        PUEDE = String($panel.attr("data-puede-pagar")) === "1";
        cargarFormas();
        $("#npMes").on("change", refrescar);
        $("#filtroAnio, #filtroSemestre").on("change", refrescar);
        refrescar();
    });

    return obj;
})();
