/** Depósitos al banco: lista, registrar/anular, efectivo cobrado vs depositado y cuentas del banco. */
$(function () {
    var $app = $("#dep-app");
    var HOY = String($app.attr("data-hoy"));
    var PUEDE = String($app.attr("data-puede-registrar")) === "1";
    var ADMIN = String($app.attr("data-puede-administrar")) === "1";
    var SALDO = String($app.attr("data-puede-saldo")) === "1";
    var esc = Caja.esc, dinero = Caja.dinero;
    var estado = { cuentas: [], caja: 0, filas: {}, anulando: null };

    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }
    function enviar(url, datos) {
        return $.ajax({
            url: url, type: "POST", contentType: "application/json; charset=utf-8",
            data: JSON.stringify(datos), headers: { RequestVerificationToken: token() }, dataType: "json"
        });
    }
    function error($p, texto) { if (!texto) $p.attr("hidden", true).text(""); else $p.text(texto).removeAttr("hidden"); }
    function iso(v) { return v ? String(v).substring(0, 10) : ""; }
    function fecha(v) { return v ? Caja.fecha(iso(v) + "T00:00:00") : ""; }
    function vacio(cols, texto) { return '<tr><td colspan="' + cols + '" class="text-center text-muted py-4">' + esc(texto) + "</td></tr>"; }
    function pad(n) { return (n < 10 ? "0" : "") + n; }

    /* ───────────── indicadores y cuentas ───────────── */

    function cargarEfectivo() {
        return $.getJSON("/DepositosBanco/EfectivoAsync").done(function (r) {
            if (!r || Array.isArray(r)) return;
            estado.caja = parseFloat(r.EfectivoSinDepositar) || 0;
            $("#k-caja").text(dinero(estado.caja)).toggleClass("text-danger", estado.caja < 0);
            $("#k-cobrado").text(dinero(r.CobradoEfectivoMes));
            $("#k-cobrado-nota").text("Gastos pagados en efectivo: " + dinero(r.GastosEfectivoMes));
            $("#k-depositado").text(dinero(r.DepositadoMes));
            $("#k-depositado-nota").text(r.DepositosMes === 1 ? "1 depósito" : r.DepositosMes + " depósitos");
            if (r.UltimoDepositoFecha) {
                $("#k-ultimo").text(fecha(r.UltimoDepositoFecha));
                var dias = r.DiasDesdeUltimo === 0 ? "hoy" : (r.DiasDesdeUltimo === 1 ? "hace 1 día" : "hace " + r.DiasDesdeUltimo + " días");
                $("#k-ultimo-nota").text(dinero(r.UltimoDepositoMonto) + " · " + dias);
            } else { $("#k-ultimo").text("Ninguno"); $("#k-ultimo-nota").text("Todavía no hay depósitos"); }
            $("#dep-sin-cuentas").attr("hidden", r.CuentasActivas > 0);
        });
    }

    function cargarCuentas() {
        return $.getJSON("/DepositosBanco/CuentasAsync").done(function (r) {
            estado.cuentas = Caja.filas(r);
            var $f = $("#f-cuenta"), actual = $f.val();
            $f.html('<option value="">Todas</option>' + estado.cuentas.map(function (c) {
                return '<option value="' + c.Cba_Id + '">' + esc(c.Cuenta) + (c.Cba_EsActiva ? "" : " (inactiva)") + "</option>";
            }).join("")).val(actual);
            var activas = estado.cuentas.filter(function (c) { return c.Cba_EsActiva; });
            $("#dep-cuenta").html((activas.length === 1 ? "" : '<option value="">Elija la cuenta…</option>') +
                activas.map(function (c) { return '<option value="' + c.Cba_Id + '">' + esc(c.Cuenta) + "</option>"; }).join(""));
            var cols = ADMIN ? 7 : 6;
            $("#cta-filas").html(estado.cuentas.length ? estado.cuentas.map(function (c) {
                return "<tr><td class=\"font-weight-bold\">" + esc(c.Cba_Banco) + "</td><td>" + esc(c.Cba_Numero) + "</td><td>" + esc(c.Cba_Nombre || "") + "</td>" +
                    '<td class="text-right">' + c.Depositos + '</td><td class="text-right">' + dinero(c.MontoDepositado) + "</td>" +
                    "<td>" + (c.Cba_EsActiva ? '<span class="badge badge-success">Activa</span>' : '<span class="badge badge-secondary">Inactiva</span>') + "</td>" +
                    (ADMIN ? '<td class="text-center"><button type="button" class="btn btn-sm btn-outline-primary cta-editar" data-id="' + c.Cba_Id + '" title="Editar" aria-label="Editar"><i class="bi bi-pencil"></i></button></td>' : "") + "</tr>";
            }).join("") : vacio(cols, "Todavía no hay cuentas del banco."));
        });
    }

    /* ───────────── lista ───────────── */

    var $desde = $("#f-desde"), $hasta = $("#f-hasta");
    function rango(r, $d, $h) {
        var y = +HOY.substring(0, 4), m = +HOY.substring(5, 7);
        if (r === "anio") { $d.val(y + "-01-01"); $h.val(HOY); }
        else if (r === "anterior") { $d.val(Caja.iso(new Date(y, m - 2, 1))); $h.val(Caja.iso(new Date(y, m - 1, 0))); }
        else { $d.val(y + "-" + pad(m) + "-01"); $h.val(HOY); }
    }
    function url() {
        return "/DepositosBanco/ListAsync?desde=" + $desde.val() + "&hasta=" + $hasta.val() + ($("#f-cuenta").val() ? "&cbaId=" + $("#f-cuenta").val() : "");
    }
    function anulado(d) { return d.Dep_EsAnulado === true; }
    function alCargar(filas) {
        estado.filas = {};
        var total = 0, n = 0, anulados = 0;
        filas.forEach(function (f) {
            estado.filas[f.Dep_Id] = f;
            if (anulado(f)) { anulados++; return; }
            n++; total += parseFloat(f.Dep_Monto) || 0;
        });
        $("#titulo-rango").text("Depósitos del " + fecha($desde.val()) + " al " + fecha($hasta.val()));
        $("#total-rango").text((n === 1 ? "1 depósito" : n + " depósitos") + " · " + dinero(total) +
            (anulados ? " · " + (anulados === 1 ? "1 anulado (no suma)" : anulados + " anulados (no suman)") : ""));
    }

    rango("mes", $desde, $hasta);
    rango("mes", $("#c-desde"), $("#c-hasta"));
    var tabla;
    $.when(cargarCuentas(), cargarEfectivo()).always(function () {
        tabla = GcTabla.crear({
            elemento: "#tabla-depositos", nombre: "depositos-banco", url: url(),
            archivo: "depositos-banco", tituloPdf: "Depósitos al banco",
            vacio: "No hay depósitos en este período.",
            agrupar: [{ campos: ["Cuenta"], texto: "Cuenta" }],
            buscarEn: ["Dep_Referencia", "Cuenta", "Dep_Nota", "UsuarioRegistra"],
            alCargar: alCargar,
            formatoFila: function (row) { if (anulado(row.getData())) row.getElement().classList.add("fila-anulada"); },
            columnas: [
                { title: "Fecha", field: "Dep_Fecha", width: 110, sorter: "string",
                  formatter: function (c) { return esc(fecha(c.getValue())); }, accessorDownload: function (v) { return fecha(v); } },
                { title: "Cuenta", field: "Cuenta", minWidth: 200,
                  formatter: function (c) {
                      var d = c.getData(), sub = anulado(d) ? "Anulado: " + (d.Dep_MotivoAnulacion || "") : (d.Dep_Nota || "");
                      return '<div class="text-truncate"><div class="text-truncate">' + esc(c.getValue()) + "</div>" +
                          (sub ? '<div class="small text-muted text-truncate">' + esc(sub) + "</div>" : "") + "</div>";
                  } },
                { title: "Boleta", field: "Dep_Referencia", width: 140 },
                { title: "Monto", field: "Dep_Monto", gcDinero: true, width: 125, hozAlign: "right", sorter: "number",
                  formatter: function (c) { return anulado(c.getData()) ? dinero(c.getValue()) : "<strong>" + dinero(c.getValue()) + "</strong>"; } },
                { title: "Registró", field: "UsuarioRegistra", width: 130 },
                { title: "Estado", field: "Dep_EsAnulado", width: 115,
                  formatter: function (c) {
                      var d = c.getData();
                      if (anulado(d)) return '<span class="badge badge-danger">Anulado</span>';
                      return d.MesCerrado ? '<span class="badge badge-secondary"><i class="bi bi-lock mr-1"></i>Mes cerrado</span>' : "";
                  },
                  accessorDownload: function (v) { return v ? "Anulado" : "Válido"; } },
                { title: "Acciones", field: "Acciones", headerSort: false, hozAlign: "center", width: ADMIN ? 115 : 90, download: false,
                  formatter: function (c) {
                      var d = c.getData();
                      return '<div class="d-flex justify-content-center"><button type="button" class="btn btn-sm btn-outline-primary px-2 mr-1 dep-ver" data-id="' + d.Dep_Id + '" title="Ver detalle e historial" aria-label="Ver detalle e historial"><i class="bi bi-eye"></i></button>' +
                          (ADMIN && !anulado(d) && !d.MesCerrado ? '<button type="button" class="btn btn-sm btn-outline-danger px-2 dep-anular" data-id="' + d.Dep_Id + '" title="Anular" aria-label="Anular"><i class="bi bi-x-circle"></i></button>' : "") + "</div>";
                  } }
            ]
        });
    });
    function recargar() { if (tabla) tabla.tabla.setData(url()); }

    $("#f-rapido").on("click", "button", function () {
        $("#f-rapido button").removeClass("btn-primary").addClass("btn-outline-primary");
        $(this).removeClass("btn-outline-primary").addClass("btn-primary");
        rango($(this).data("r"), $desde, $hasta);
        recargar();
    });
    $("#f-cuenta").on("change", recargar);
    $("#btn-ver").on("click", function () {
        if (!$desde.val() || !$hasta.val() || $desde.val() > $hasta.val()) { Caja.avisar("warning", "Elija un rango de fechas válido."); return; }
        $("#f-rapido button").removeClass("btn-primary").addClass("btn-outline-primary");
        recargar();
    });

    /* ───────────── registrar ───────────── */

    function pintarCaja() {
        var monto = parseFloat($("#dep-monto").val());
        $("#dep-caja-hay").text(dinero(estado.caja));
        var queda = isNaN(monto) ? null : estado.caja - monto;
        $("#dep-caja-queda").text(queda === null ? "—" : dinero(queda)).toggleClass("egr-negativo", queda !== null && queda < 0);
    }
    function quitarConfirmacion() { $("#dep-confirmar-box").attr("hidden", true); $("#dep-confirmar").prop("checked", false); }

    $("#dep-nuevo").on("click", function () {
        if (!estado.cuentas.some(function (c) { return c.Cba_EsActiva; })) {
            Caja.avisar("warning", "Primero hay que agregar la cuenta del banco (pestaña «Cuentas del banco»).");
            return;
        }
        $("#dep-fecha").val(HOY); $("#dep-monto").val(""); $("#dep-referencia").val(""); $("#dep-nota").val("");
        if ($("#dep-cuenta option").length > 1) $("#dep-cuenta").val("");
        error($("#dep-error"), ""); quitarConfirmacion(); pintarCaja();
        modoRegistro(true);
        if (window.Adjuntos) Adjuntos.establecer("#adjuntos-deposito", 0);
        $("#dep-modal").modal("show");
    });
    $("#dep-monto").on("input", function () { quitarConfirmacion(); pintarCaja(); });
    // Registrado el depósito, la ventana se queda para adjuntar la boleta (un depósito no se corrige: se anula).
    function modoRegistro(registro) {
        $("#dep-guardar").toggle(registro);
        $("#dep-modal-titulo").text(registro ? "Registrar depósito" : "Depósito registrado");
        $("#dep-modal .form-control, #dep-modal .custom-select").prop("disabled", !registro);
        $("#dep-modal [data-dismiss=modal]").first().text(registro ? "Cancelar" : "Cerrar");
        if (registro) $("#dep-error").removeClass("text-success").addClass("text-danger");
    }
    $("#dep-guardar").on("click", function () {
        var $b = $(this), $e = $("#dep-error");
        var datos = { Cba_Id: +$("#dep-cuenta").val() || 0, Dep_Fecha: $("#dep-fecha").val() || null, Dep_Monto: parseFloat($("#dep-monto").val()) || 0,
                      Dep_Referencia: $.trim($("#dep-referencia").val()), Dep_Nota: $.trim($("#dep-nota").val()), Confirmado: $("#dep-confirmar").is(":checked") };
        if (!datos.Dep_Fecha) { error($e, "Indique la fecha del depósito."); return; }
        if (datos.Dep_Fecha > HOY) { error($e, "Un depósito no puede tener fecha futura."); return; }
        if (!(datos.Dep_Monto > 0)) { error($e, "El monto debe ser mayor que cero."); return; }
        if (!datos.Cba_Id) { error($e, "Elija la cuenta del banco donde se depositó."); return; }
        if (!datos.Dep_Referencia) { error($e, "Escriba el número de la boleta de depósito."); return; }
        error($e, "");
        $b.prop("disabled", true);
        enviar("/DepositosBanco/GuardarAsync", datos).done(function (r) {
            if (r && r.success) {
                Caja.avisar("success", r.message); recargar(); cargarEfectivo(); cargarCuentas();
                if (r.id && window.Adjuntos) {
                    modoRegistro(false);
                    Adjuntos.establecer("#adjuntos-deposito", r.id);
                    $e.removeClass("text-danger").addClass("text-success").text("Registrado. Si tiene la boleta, adjúntela aquí; si no, cierre la ventana.").removeAttr("hidden");
                } else { $("#dep-modal").modal("hide"); }
                return;
            }
            if (r && r.confirmar) $("#dep-confirmar-box").removeAttr("hidden");
            error($e, (r && r.message) || "No se pudo registrar el depósito.");
        }).fail(function (x) { error($e, Caja.errorDe(x)); }).always(function () { $b.prop("disabled", false); });
    });

    /* ───────────── detalle / anular ───────────── */

    var ACCIONES = { registrado: "Registrado", anulado: "Anulado" };
    function par(t, v) { return v ? "<dt>" + esc(t) + "</dt><dd>" + esc(v) + "</dd>" : ""; }
    $("#tabla-depositos").on("click", ".dep-ver", function () {
        var d = estado.filas[$(this).data("id")];
        if (!d) return;
        $("#dep-detalle-titulo").text("Depósito del " + fecha(d.Dep_Fecha));
        $("#dep-detalle-datos").html(par("Fecha", fecha(d.Dep_Fecha)) + par("Monto", dinero(d.Dep_Monto)) + par("Cuenta", d.Cuenta) +
            par("Boleta", d.Dep_Referencia) + par("Nota", d.Dep_Nota) + par("Registró", (d.UsuarioRegistra || "—") + " · " + Caja.fechaHora(d.Dep_FechaRegistra)) +
            (anulado(d) ? par("Anulado", (d.UsuarioAnula || "—") + " · " + Caja.fechaHora(d.Dep_FechaAnulacion) + " · " + (d.Dep_MotivoAnulacion || "")) : ""));
        var $h = $("#dep-detalle-historial").html('<li class="text-muted">Cargando…</li>');
        $.getJSON("/DepositosBanco/HistorialAsync", { id: d.Dep_Id }).done(function (r) {
            var filas = Caja.filas(r);
            $h.html(filas.length ? filas.map(function (x) {
                return "<li><div><strong>" + esc(ACCIONES[x.Ehi_Accion] || x.Ehi_Accion) + '</strong> · <span class="text-muted small">' +
                    esc(Caja.fechaHora(x.Ehi_Fecha)) + " · " + esc(x.Usuario || "—") + "</span></div>" +
                    (x.Ehi_Detalle ? '<div class="small">' + esc(x.Ehi_Detalle) + "</div>" : "") + "</li>";
            }).join("") : '<li class="text-muted">Sin movimientos registrados.</li>');
        }).fail(function () { $h.html('<li class="text-danger">No se pudo cargar el historial.</li>'); });
        if (window.Adjuntos) Adjuntos.establecer("#adjuntos-deposito-detalle", d.Dep_Id);
        $("#dep-modal-detalle").modal("show");
    });
    $("#tabla-depositos").on("click", ".dep-anular", function () {
        var d = estado.filas[$(this).data("id")];
        if (!d) return;
        estado.anulando = d;
        $("#dep-anular-texto").text(dinero(d.Dep_Monto) + " · " + d.Cuenta + " · boleta " + d.Dep_Referencia + " · " + fecha(d.Dep_Fecha) + ". El depósito queda en la lista, tachado, y deja de sumar.");
        $("#dep-anular-motivo").val(""); error($("#dep-anular-error"), "");
        $("#dep-modal-anular").modal("show");
    });
    $("#dep-anular-ok").on("click", function () {
        var $b = $(this), $e = $("#dep-anular-error"), motivo = $.trim($("#dep-anular-motivo").val());
        if (!motivo) { error($e, "Escriba por qué se anula el depósito."); return; }
        $b.prop("disabled", true);
        enviar("/DepositosBanco/AnularAsync", { Id: estado.anulando.Dep_Id, Motivo: motivo }).done(function (r) {
            if (r && r.success) { $("#dep-modal-anular").modal("hide"); Caja.avisar("success", r.message); recargar(); cargarEfectivo(); cargarCuentas(); return; }
            error($e, (r && r.message) || "No se pudo anular el depósito.");
        }).fail(function (x) { error($e, Caja.errorDe(x)); }).always(function () { $b.prop("disabled", false); });
    });

    /* ───────────── saldo inicial de efectivo ───────────── */

    function cargarSaldoInicial() {
        return $.getJSON("/DepositosBanco/SaldoInicialAsync").done(function (r) {
            var s = (r && !Array.isArray(r) && r.Sie_Id) ? r : null;
            $("#si-texto").html(s
                ? '<i class="bi bi-cash-coin mr-1" aria-hidden="true"></i><strong>Saldo inicial de efectivo:</strong> ' + esc(dinero(s.Sie_Monto)) + " al " + esc(fecha(s.Sie_Fecha)) +
                  ' · <span class="text-muted">' + esc(s.Sie_Motivo) + (s.RegistradoPor ? " (" + esc(s.RegistradoPor) + ")" : "") + "</span>"
                : '<i class="bi bi-cash-coin mr-1" aria-hidden="true"></i>No hay saldo inicial de efectivo. Si al empezar a usar el sistema ya había efectivo sin depositar, ' + (SALDO ? "regístrelo (una sola vez)." : "pida a contabilidad que lo registre."));
            $("#si-registrar").prop("hidden", !!s || !SALDO);
            $("#si-anular").prop("hidden", !s || !SALDO);
        }).fail(function () { $("#si-texto").text("No se pudo cargar el saldo inicial."); });
    }
    $("#si-registrar").on("click", function () {
        $("#si-fecha").val(HOY); $("#si-monto").val(""); $("#si-motivo").val("");
        error($("#si-error"), "");
        $("#si-modal").modal("show");
    });
    $("#si-guardar").on("click", function () {
        var $b = $(this), $e = $("#si-error");
        var datos = { Fecha: $("#si-fecha").val(), Monto: parseFloat($("#si-monto").val()), Motivo: $.trim($("#si-motivo").val()) };
        if (!datos.Fecha) { error($e, "Indique la fecha del saldo inicial."); return; }
        if (isNaN(datos.Monto) || datos.Monto <= 0) { error($e, "Escriba un monto mayor que cero."); return; }
        if (!datos.Motivo) { error($e, "Escriba el motivo."); return; }
        $b.prop("disabled", true);
        enviar("/DepositosBanco/GuardarSaldoInicialAsync", datos).done(function (r) {
            if (r && r.success) { $("#si-modal").modal("hide"); Caja.avisar("success", r.message); cargarSaldoInicial(); cargarEfectivo(); cargarCuadre(); return; }
            error($e, (r && r.message) || "No se pudo registrar el saldo inicial.");
        }).fail(function (x) { error($e, Caja.errorDe(x)); }).always(function () { $b.prop("disabled", false); });
    });
    $("#si-anular").on("click", function () { $("#si-anular-motivo").val(""); error($("#si-anular-error"), ""); $("#si-modal-anular").modal("show"); });
    $("#si-anular-ok").on("click", function () {
        var $b = $(this), $e = $("#si-anular-error"), motivo = $.trim($("#si-anular-motivo").val());
        if (!motivo) { error($e, "Escriba por qué se anula el saldo inicial."); return; }
        $b.prop("disabled", true);
        enviar("/DepositosBanco/AnularSaldoInicialAsync", { Motivo: motivo }).done(function (r) {
            if (r && r.success) { $("#si-modal-anular").modal("hide"); Caja.avisar("success", r.message); cargarSaldoInicial(); cargarEfectivo(); cargarCuadre(); return; }
            error($e, (r && r.message) || "No se pudo anular el saldo inicial.");
        }).fail(function (x) { error($e, Caja.errorDe(x)); }).always(function () { $b.prop("disabled", false); });
    });

    /* ───────────── efectivo vs depositado ───────────── */

    function cargarCuadre() {
        var d = $("#c-desde").val(), h = $("#c-hasta").val(), a = $("#c-agrupar").val();
        if (!d || !h || d > h) { $("#c-filas").html(vacio(6, "Elija un rango de fechas válido.")); return; }
        $("#c-filas").html(vacio(6, "Cargando…"));
        $.getJSON("/DepositosBanco/ConciliacionAsync", { desde: d, hasta: h, agrupar: a }).done(function (r) {
            if (r && r.success === false) { $("#c-filas").html(vacio(6, r.message)); return; }
            var filas = Caja.filas(r);
            if (!filas.length) { $("#c-filas").html(vacio(6, "Sin cobros en efectivo, gastos en efectivo ni depósitos en este rango.")); return; }
            var t = { c: 0, g: 0, d: 0, a: 0 };
            var html = '<tr class="text-muted"><td colspan="5">Por depositar al empezar el rango</td><td class="egr-num">' + dinero(filas[0].SaldoInicial) + "</td></tr>";
            html += filas.map(function (f) {
                t.c += +f.EfectivoCobrado; t.g += +f.GastosEfectivo; t.d += +f.Depositado;
                var dif = +f.Diferencia, pd = +f.PorDepositar;
                t.a += +f.SaldoApertura || 0;
                return "<tr><td>" + esc(a === "mes" ? f.Etiqueta : fecha(f.Periodo)) +
                    (+f.SaldoApertura > 0 ? ' <span class="small text-muted">(incluye saldo inicial de ' + esc(dinero(f.SaldoApertura)) + ")</span>" : "") + "</td>" +
                    '<td class="egr-num">' + dinero(f.EfectivoCobrado) + "</td>" +
                    '<td class="egr-num">' + dinero(f.GastosEfectivo) + "</td>" +
                    '<td class="egr-num">' + dinero(f.Depositado) + (f.Depositos > 1 ? ' <span class="small text-muted">(' + f.Depositos + ")</span>" : "") + "</td>" +
                    '<td class="egr-num ' + (dif < 0 ? "text-danger" : "") + '">' + dinero(dif) + "</td>" +
                    '<td class="egr-num font-weight-bold ' + (pd < 0 ? "text-danger" : "") + '">' + dinero(pd) + "</td></tr>";
            }).join("");
            var fin = +filas[filas.length - 1].PorDepositar;
            html += '<tr class="font-weight-bold"><td>Total del rango</td><td class="egr-num">' + dinero(t.c) + '</td><td class="egr-num">' + dinero(t.g) +
                '</td><td class="egr-num">' + dinero(t.d) + '</td><td class="egr-num">' + dinero(t.a + t.c - t.g - t.d) + '</td><td class="egr-num">' + dinero(fin) + "</td></tr>";
            $("#c-filas").html(html);
        }).fail(function () { $("#c-filas").html(vacio(6, "No se pudo cargar el cuadre.")); });
    }
    $("#tab-cuadre-link").on("shown.bs.tab", function () { cargarSaldoInicial(); cargarCuadre(); });
    $("#c-ver").on("click", cargarCuadre);

    /* ───────────── cuentas ───────────── */

    function abrirCuenta(c) {
        $("#cta-modal-titulo").text(c ? "Editar cuenta" : "Nueva cuenta");
        $("#cta-id").val(c ? c.Cba_Id : 0);
        $("#cta-banco").val(c ? c.Cba_Banco : ""); $("#cta-numero").val(c ? c.Cba_Numero : ""); $("#cta-nombre").val(c ? c.Cba_Nombre || "" : "");
        $("#cta-activa").prop("checked", c ? c.Cba_EsActiva : true);
        error($("#cta-error"), "");
        $("#cta-modal").modal("show");
    }
    $("#cta-nueva").on("click", function () { abrirCuenta(null); });
    $("#cta-filas").on("click", ".cta-editar", function () {
        var id = $(this).data("id");
        abrirCuenta(estado.cuentas.filter(function (c) { return c.Cba_Id === id; })[0]);
    });
    $("#cta-guardar").on("click", function () {
        var $b = $(this), $e = $("#cta-error");
        var datos = { Cba_Id: +$("#cta-id").val() || 0, Cba_Banco: $.trim($("#cta-banco").val()), Cba_Numero: $.trim($("#cta-numero").val()),
                      Cba_Nombre: $.trim($("#cta-nombre").val()), Cba_EsActiva: $("#cta-activa").is(":checked") };
        if (!datos.Cba_Banco) { error($e, "Escriba el nombre del banco."); return; }
        if (!datos.Cba_Numero) { error($e, "Escriba el número de cuenta."); return; }
        $b.prop("disabled", true);
        enviar("/DepositosBanco/GuardarCuentaAsync", datos).done(function (r) {
            if (r && r.success) { $("#cta-modal").modal("hide"); Caja.avisar("success", r.message); cargarCuentas(); cargarEfectivo(); return; }
            error($e, (r && r.message) || "No se pudo guardar la cuenta.");
        }).fail(function (x) { error($e, Caja.errorDe(x)); }).always(function () { $b.prop("disabled", false); });
    });
});
