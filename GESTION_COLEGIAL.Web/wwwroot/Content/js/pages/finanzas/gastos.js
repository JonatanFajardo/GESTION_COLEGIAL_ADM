/** Gastos: lista con filtros, indicadores, registrar/corregir/anular con historial, categorías y cierre de meses. */
$(function () {
    var $app = $("#gas-app");
    var HOY = String($app.data("hoy"));
    var PUEDE = $app.data("puedeRegistrar") === 1 || $app.data("puede-registrar") === 1 || String($app.attr("data-puede-registrar")) === "1";
    var PUEDE_CERRAR = String($app.attr("data-puede-cerrar")) === "1";
    var esc = Caja.esc, dinero = Caja.dinero;

    var estado = { categorias: [], formas: [], efectivoId: 0, caja: 0, filas: {}, editando: null, anulando: null, mesReabrir: null };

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

    /* ───────────── catálogos e indicadores ───────────── */

    function cargarCategorias() {
        return $.getJSON("/Gastos/CategoriasAsync", { anio: HOY.substring(0, 4) }).done(function (r) {
            estado.categorias = Caja.filas(r);
            var $f = $("#f-categoria"), actual = $f.val();
            $f.html('<option value="">Todas</option>' + estado.categorias.map(function (c) {
                return '<option value="' + c.Cga_Id + '">' + esc(c.Cga_Nombre) + (c.Cga_EsActiva ? "" : " (inactiva)") + "</option>";
            }).join("")).val(actual);
            pintarCategorias();
        });
    }

    function cargarFormas() {
        return $.getJSON("/Gastos/FormasPagoAsync").done(function (r) {
            estado.formas = Caja.filas(r).filter(function (f) { return f.EsActivo !== false && !f.EsEliminado; })
                .sort(function (a, b) { return a.FormaPagoId - b.FormaPagoId; });
            var ef = estado.formas.filter(function (f) { return /^efectivo/i.test(f.Descripcion || ""); })[0];
            estado.efectivoId = ef ? ef.FormaPagoId : 0;
            var opciones = estado.formas.map(function (f) { return '<option value="' + f.FormaPagoId + '">' + esc(f.Descripcion) + "</option>"; }).join("");
            $("#f-forma").html('<option value="">Todas</option>' + opciones);
            $("#gas-forma").html(opciones);
        });
    }

    function cargarResumen() {
        return $.getJSON("/Gastos/ResumenAsync").done(function (r) {
            if (!r || Array.isArray(r)) return;
            estado.caja = parseFloat(r.EfectivoSinDepositar) || 0;
            $("#k-mes").text(dinero(r.GastadoMes));
            var ant = parseFloat(r.GastadoMesAnterior) || 0;
            $("#k-mes-nota").text((r.CantidadMes === 1 ? "1 gasto" : r.CantidadMes + " gastos") + " · mes anterior " + dinero(ant));
            $("#k-anio").text(dinero(r.GastadoAnio));
            $("#k-cat").text(r.CategoriaPrincipal || "Sin gastos");
            $("#k-cat-nota").text(r.CategoriaPrincipal ? dinero(r.CategoriaPrincipalMonto) + " · " + r.CategoriaPrincipalPct + " % de lo gastado en el año" : "Todavía no hay gastos este año");
            $("#k-caja").text(dinero(estado.caja)).toggleClass("text-danger", estado.caja < 0);
        });
    }

    /* ───────────── lista de gastos ───────────── */

    var $desde = $("#f-desde"), $hasta = $("#f-hasta");
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    function rango(r) {
        var y = +HOY.substring(0, 4), m = +HOY.substring(5, 7);
        if (r === "anio") { $desde.val(y + "-01-01"); $hasta.val(HOY); }
        else if (r === "anterior") {
            var d = new Date(y, m - 2, 1), fin = new Date(y, m - 1, 0);
            $desde.val(Caja.iso(d)); $hasta.val(Caja.iso(fin));
        } else { $desde.val(y + "-" + pad(m) + "-01"); $hasta.val(HOY); }
    }
    function url() {
        return "/Gastos/ListAsync?desde=" + $desde.val() + "&hasta=" + $hasta.val()
            + ($("#f-categoria").val() ? "&cgaId=" + $("#f-categoria").val() : "")
            + ($("#f-forma").val() ? "&fpaId=" + $("#f-forma").val() : "");
    }
    function anulado(d) { return d.Gas_EsAnulado === true; }

    function alCargar(filas) {
        estado.filas = {};
        var total = 0, n = 0, anulados = 0;
        filas.forEach(function (f) {
            estado.filas[f.Gas_Id] = f;
            if (anulado(f)) { anulados++; return; }
            n++; total += parseFloat(f.Gas_Monto) || 0;
        });
        var d = $desde.val(), h = $hasta.val();
        $("#titulo-rango").text(d === h ? "Gastos del " + fecha(d) : "Gastos del " + fecha(d) + " al " + fecha(h));
        $("#total-rango").text((n === 1 ? "1 gasto" : n + " gastos") + " · " + dinero(total)
            + (anulados ? " · " + (anulados === 1 ? "1 anulado (no suma)" : anulados + " anulados (no suman)") : ""));
    }

    function acciones(d) {
        var b = '<div class="d-flex justify-content-center">' +
            '<button type="button" class="btn btn-sm btn-outline-primary px-2 mr-1 gas-ver" data-id="' + d.Gas_Id + '" title="Ver detalle e historial" aria-label="Ver detalle e historial"><i class="bi bi-eye"></i></button>';
        if (PUEDE && !anulado(d) && !d.MesCerrado) {
            b += '<button type="button" class="btn btn-sm btn-outline-primary px-2 mr-1 gas-editar" data-id="' + d.Gas_Id + '" title="Corregir" aria-label="Corregir"><i class="bi bi-pencil"></i></button>' +
                 '<button type="button" class="btn btn-sm btn-outline-danger px-2 gas-anular" data-id="' + d.Gas_Id + '" title="Anular" aria-label="Anular"><i class="bi bi-x-circle"></i></button>';
        }
        if (d.MesCerrado && !anulado(d)) b += '<span class="text-muted ml-1" title="El mes está cerrado"><i class="bi bi-lock"></i></span>';
        return b + "</div>";
    }

    rango("mes");
    var tabla;
    $.when(cargarCategorias(), cargarFormas(), cargarResumen()).always(function () {
        tabla = GcTabla.crear({
            elemento: "#tabla-gastos",
            nombre: "gastos",
            url: url(),
            archivo: "gastos",
            tituloPdf: "Gastos",
            vacio: "No hay gastos en este período. Pruebe con otro rango de fechas.",
            agrupar: [
                { campos: ["Categoria"], texto: "Categoría" },
                { campos: ["FormaPago"], texto: "Forma de pago" },
                { campos: ["FechaTexto"], texto: "Día" }
            ],
            buscarEn: ["Gas_Descripcion", "Gas_Proveedor", "Categoria", "FormaPago", "Gas_Factura", "Gas_Referencia", "Gas_Nota"],
            alCargar: alCargar,
            formatoFila: function (row) { if (anulado(row.getData())) row.getElement().classList.add("fila-anulada"); },
            ocultas: ["Gas_Proveedor", "Gas_Referencia", "Gas_Factura", "Gas_EsAnulado"],
            columnas: [
                { title: "Fecha", field: "Gas_Fecha", width: 110, sorter: "string",
                  mutator: function (v, d) { d.FechaTexto = fecha(v); return v; },
                  formatter: function (c) { return esc(fecha(c.getValue())); },
                  accessorDownload: function (v) { return fecha(v); } },
                { title: "Descripción", field: "Gas_Descripcion", minWidth: 220,
                  formatter: function (c) {
                      var d = c.getData();
                      var sub = anulado(d) ? "Anulado: " + (d.Gas_MotivoAnulacion || "") : (d.Gas_Proveedor || "");
                      return '<div class="text-truncate"><div class="text-truncate">' + esc(c.getValue()) + "</div>" +
                          (sub ? '<div class="small text-muted text-truncate">' + esc(sub) + "</div>" : "") + "</div>";
                  } },
                { title: "Proveedor", field: "Gas_Proveedor", minWidth: 140 },
                { title: "Categoría", field: "Categoria", minWidth: 150 },
                { title: "Pagado con", field: "FormaPago", minWidth: 130,
                  formatter: function (c) {
                      var d = c.getData();
                      return '<div class="text-truncate"><div>' + esc(c.getValue()) + "</div>" +
                          (d.Gas_Referencia ? '<div class="small text-muted text-truncate">' + esc(d.Gas_Referencia) + "</div>" : "") + "</div>";
                  } },
                { title: "Referencia", field: "Gas_Referencia", minWidth: 120 },
                { title: "Factura", field: "Gas_Factura", width: 110 },
                { title: "Monto", field: "Gas_Monto", gcDinero: true, width: 125, hozAlign: "right", sorter: "number",
                  formatter: function (c) { return anulado(c.getData()) ? dinero(c.getValue()) : "<strong>" + dinero(c.getValue()) + "</strong>"; } },
                { title: "Estado", field: "Gas_EsAnulado", width: 110,
                  formatter: function (c) {
                      var d = c.getData();
                      if (anulado(d)) return '<span class="badge badge-danger">Anulado</span>';
                      return d.MesCerrado ? '<span class="badge badge-secondary" title="El mes está cerrado"><i class="bi bi-lock mr-1"></i>Mes cerrado</span>' : "";
                  },
                  accessorDownload: function (v) { return v ? "Anulado" : "Válido"; } },
                { title: "Acciones", field: "Acciones", headerSort: false, hozAlign: "center", width: PUEDE ? 150 : 90, download: false,
                  formatter: function (c) { return acciones(c.getData()); } }
            ]
        });
    });

    function recargar() { if (tabla) tabla.tabla.setData(url()); }
    function recargarTodo() { recargar(); cargarResumen(); cargarCategorias(); }

    $("#f-rapido").on("click", "button", function () {
        $("#f-rapido button").removeClass("btn-primary").addClass("btn-outline-primary");
        $(this).removeClass("btn-outline-primary").addClass("btn-primary");
        rango($(this).data("r"));
        recargar();
    });
    $("#f-categoria, #f-forma").on("change", recargar);
    $("#btn-ver").on("click", function () {
        if (!$desde.val() || !$hasta.val()) { Caja.avisar("warning", "Elija las dos fechas del rango."); return; }
        if ($desde.val() > $hasta.val()) { Caja.avisar("warning", "La fecha «Desde» no puede ser posterior a «Hasta»."); return; }
        $("#f-rapido button").removeClass("btn-primary").addClass("btn-outline-primary");
        recargar();
    });

    /* ───────────── registrar / corregir ───────────── */

    var $m = $("#gas-modal");
    function opcionesCategoria(incluirId) {
        return '<option value="">Elija una categoría…</option>' + estado.categorias
            .filter(function (c) { return c.Cga_EsActiva || c.Cga_Id === incluirId; })
            .map(function (c) { return '<option value="' + c.Cga_Id + '">' + esc((c.Cga_Codigo ? c.Cga_Codigo + " · " : "") + c.Cga_Nombre) + "</option>"; })
            .join("");
    }
    function esEfectivo() { return +$("#gas-forma").val() === estado.efectivoId; }
    function pintarCaja() {
        var ef = esEfectivo();
        $("#gas-ref-req").attr("hidden", ef);
        $("#gas-referencia").attr("placeholder", ef ? "Opcional" : "Obligatoria");
        $("#gas-caja").attr("hidden", !ef);
        if (!ef) return;
        var hay = estado.caja;
        var e = estado.editando;
        if (e && e.EsEfectivo && !anulado(e)) hay += parseFloat(e.Gas_Monto) || 0;   // el saldo ya lo descuenta
        var monto = parseFloat($("#gas-monto").val());
        $("#gas-caja-hay").text(dinero(hay));
        var queda = isNaN(monto) ? null : hay - monto;
        $("#gas-caja-queda").text(queda === null ? "—" : dinero(queda)).toggleClass("egr-negativo", queda !== null && queda < 0);
    }
    function pintarAyudaSalarios() {
        var c = estado.categorias.filter(function (x) { return String(x.Cga_Id) === $("#gas-categoria").val(); })[0];
        $("#gas-ayuda-salarios").attr("hidden", !(c && /^sueldos/i.test(c.Cga_Nombre)));
    }
    function quitarConfirmacion() { $("#gas-confirmar-box").attr("hidden", true); $("#gas-confirmar").prop("checked", false); }

    function abrir(d) {
        estado.editando = d || null;
        error($("#gas-error"), "");
        quitarConfirmacion();
        $("#gas-modal-titulo").text(d ? "Corregir gasto" : "Registrar gasto");
        $("#gas-guardar").text(d ? "Guardar corrección" : "Registrar gasto");
        $("#gas-categoria").html(opcionesCategoria(d ? d.Cga_Id : 0));
        $("#gas-id").val(d ? d.Gas_Id : 0);
        $("#gas-descripcion").val(d ? d.Gas_Descripcion : "");
        $("#gas-fecha").val(d ? iso(d.Gas_Fecha) : HOY);
        $("#gas-monto").val(d ? (+d.Gas_Monto).toFixed(2) : "");
        $("#gas-forma").val(d ? d.Fpa_Id : (estado.efectivoId || $("#gas-forma option:first").val()));
        $("#gas-categoria").val(d ? d.Cga_Id : "");
        $("#gas-proveedor").val(d ? d.Gas_Proveedor || "" : "");
        $("#gas-factura").val(d ? d.Gas_Factura || "" : "");
        $("#gas-referencia").val(d ? d.Gas_Referencia || "" : "");
        $("#gas-nota").val(d ? d.Gas_Nota || "" : "");
        pintarCaja(); pintarAyudaSalarios();
        if (window.Adjuntos) Adjuntos.establecer("#adjuntos-gasto", d ? d.Gas_Id : 0);
        $m.modal("show");
    }

    $("#gas-nuevo").on("click", function () { abrir(null); });
    $("#gas-forma").on("change", function () { quitarConfirmacion(); pintarCaja(); });
    $("#gas-monto").on("input", function () { quitarConfirmacion(); pintarCaja(); });
    $("#gas-categoria").on("change", pintarAyudaSalarios);
    $m.on("shown.bs.modal", function () { $("#gas-descripcion").trigger("focus"); });
    $m.on("hidden.bs.modal", function () { $("#gas-error").removeClass("text-success").addClass("text-danger"); });

    $("#gas-guardar").on("click", function () {
        var $b = $(this), $e = $("#gas-error");
        var datos = {
            Gas_Id: +$("#gas-id").val() || 0,
            Cga_Id: +$("#gas-categoria").val() || 0,
            Fpa_Id: +$("#gas-forma").val() || 0,
            Gas_Fecha: $("#gas-fecha").val() || null,
            Gas_Monto: parseFloat($("#gas-monto").val()) || 0,
            Gas_Descripcion: $.trim($("#gas-descripcion").val()),
            Gas_Proveedor: $.trim($("#gas-proveedor").val()),
            Gas_Factura: $.trim($("#gas-factura").val()),
            Gas_Referencia: $.trim($("#gas-referencia").val()),
            Gas_Nota: $.trim($("#gas-nota").val()),
            Confirmado: $("#gas-confirmar").is(":checked")
        };
        if (!datos.Gas_Descripcion) { error($e, "Escriba qué se compró o pagó."); return; }
        if (!datos.Gas_Fecha) { error($e, "Indique la fecha del gasto."); return; }
        if (datos.Gas_Fecha > HOY) { error($e, "Un gasto no puede tener fecha futura."); return; }
        if (!(datos.Gas_Monto > 0)) { error($e, "El monto debe ser mayor que cero."); return; }
        if (!datos.Cga_Id) { error($e, "Elija en qué se gastó."); return; }
        if (!esEfectivo() && !datos.Gas_Referencia) { error($e, "Agregue la referencia del pago (número de cheque, transferencia o voucher de tarjeta)."); return; }
        error($e, "");
        $b.prop("disabled", true);
        enviar("/Gastos/GuardarAsync", datos).done(function (r) {
            if (r && r.success) {
                Caja.avisar("success", r.message); recargarTodo();
                if (!datos.Gas_Id && r.id && window.Adjuntos) {
                    // Gasto nuevo: se queda abierta la ventana para adjuntar la factura (ya tiene número).
                    $("#gas-id").val(r.id); estado.editando = null;
                    $("#gas-modal-titulo").text("Gasto registrado");
                    $("#gas-guardar").text("Guardar corrección");
                    Adjuntos.establecer("#adjuntos-gasto", r.id);
                    error($e, "");
                    $e.removeClass("text-danger").addClass("text-success").text("Registrado. Si tiene la factura, adjúntela aquí; si no, cierre la ventana.").removeAttr("hidden");
                } else { $m.modal("hide"); }
                return;
            }
            if (r && r.confirmar) $("#gas-confirmar-box").removeAttr("hidden");
            error($e, (r && r.message) || "No se pudo guardar el gasto.");
        }).fail(function (x) { error($e, Caja.errorDe(x)); }).always(function () { $b.prop("disabled", false); });
    });

    /* ───────────── detalle e historial ───────────── */

    var ACCIONES = { registrado: "Registrado", corregido: "Corregido", anulado: "Anulado" };
    function par(t, v) { return v ? "<dt>" + esc(t) + "</dt><dd>" + esc(v) + "</dd>" : ""; }

    $("#tabla-gastos").on("click", ".gas-ver", function () {
        var d = estado.filas[$(this).data("id")];
        if (!d) return;
        $("#gas-detalle-titulo").text(d.Gas_Descripcion);
        $("#gas-detalle-datos").html(
            par("Fecha", fecha(d.Gas_Fecha)) + par("Monto", dinero(d.Gas_Monto)) + par("Categoría", d.Categoria) +
            par("Pagado con", d.FormaPago) + par("Referencia del pago", d.Gas_Referencia) + par("Factura o recibo", d.Gas_Factura) +
            par("A quién se pagó", d.Gas_Proveedor) + par("Nota", d.Gas_Nota) +
            par("Registró", (d.UsuarioRegistra || "—") + " · " + Caja.fechaHora(d.Gas_FechaRegistra)) +
            (d.Gas_FechaModifica ? par("Última corrección", (d.UsuarioModifica || "—") + " · " + Caja.fechaHora(d.Gas_FechaModifica)) : "") +
            (anulado(d) ? par("Anulado", (d.UsuarioAnula || "—") + " · " + Caja.fechaHora(d.Gas_FechaAnulacion) + " · " + (d.Gas_MotivoAnulacion || "")) : ""));
        if (window.Adjuntos) Adjuntos.establecer("#adjuntos-gasto-detalle", d.Gas_Id);
        var $h = $("#gas-detalle-historial").html('<li class="text-muted">Cargando…</li>');
        $.getJSON("/Gastos/HistorialAsync", { id: d.Gas_Id }).done(function (r) {
            var filas = Caja.filas(r);
            $h.html(filas.length ? filas.map(function (x) {
                return "<li><div><strong>" + esc(ACCIONES[x.Ehi_Accion] || x.Ehi_Accion) + "</strong> · <span class=\"text-muted small\">" +
                    esc(Caja.fechaHora(x.Ehi_Fecha)) + " · " + esc(x.Usuario || "—") + "</span></div>" +
                    (x.Ehi_Detalle ? '<div class="small">' + esc(x.Ehi_Detalle) + "</div>" : "") + "</li>";
            }).join("") : '<li class="text-muted">Sin movimientos registrados.</li>');
        }).fail(function () { $h.html('<li class="text-danger">No se pudo cargar el historial.</li>'); });
        $("#gas-modal-detalle").modal("show");
    });

    $("#tabla-gastos").on("click", ".gas-editar", function () {
        var d = estado.filas[$(this).data("id")];
        if (d) abrir(d);
    });

    /* ───────────── anular ───────────── */

    $("#tabla-gastos").on("click", ".gas-anular", function () {
        var d = estado.filas[$(this).data("id")];
        if (!d) return;
        estado.anulando = d;
        $("#gas-anular-texto").text("«" + d.Gas_Descripcion + "» · " + dinero(d.Gas_Monto) + " · " + fecha(d.Gas_Fecha) + ". El gasto queda en la lista, tachado, y deja de sumar.");
        $("#gas-anular-motivo").val("");
        error($("#gas-anular-error"), "");
        $("#gas-modal-anular").modal("show");
    });
    $("#gas-anular-ok").on("click", function () {
        var $b = $(this), $e = $("#gas-anular-error"), motivo = $.trim($("#gas-anular-motivo").val());
        if (!motivo) { error($e, "Escriba por qué se anula el gasto."); return; }
        $b.prop("disabled", true);
        enviar("/Gastos/AnularAsync", { Id: estado.anulando.Gas_Id, Motivo: motivo }).done(function (r) {
            if (r && r.success) { $("#gas-modal-anular").modal("hide"); Caja.avisar("success", r.message); recargarTodo(); return; }
            error($e, (r && r.message) || "No se pudo anular el gasto.");
        }).fail(function (x) { error($e, Caja.errorDe(x)); }).always(function () { $b.prop("disabled", false); });
    });

    /* ───────────── categorías ───────────── */

    function pintarCategorias() {
        var cols = PUEDE ? 6 : 5;
        if (!estado.categorias.length) { $("#cat-filas").html(vacio(cols, "Todavía no hay categorías.")); return; }
        $("#cat-filas").html(estado.categorias.map(function (c) {
            return "<tr><td>" + esc(c.Cga_Codigo || "") + "</td>" +
                '<td><div class="font-weight-bold">' + esc(c.Cga_Nombre) + "</div>" + (c.Cga_Descripcion ? '<div class="small text-muted">' + esc(c.Cga_Descripcion) + "</div>" : "") + "</td>" +
                '<td class="text-right">' + c.GastosAnio + "</td>" +
                '<td class="text-right">' + dinero(c.MontoAnio) + "</td>" +
                "<td>" + (c.Cga_EsActiva ? '<span class="badge badge-success">Activa</span>' : '<span class="badge badge-secondary">Inactiva</span>') + "</td>" +
                (PUEDE ? '<td class="text-center"><button type="button" class="btn btn-sm btn-outline-primary cat-editar" data-id="' + c.Cga_Id + '" title="Editar" aria-label="Editar"><i class="bi bi-pencil"></i></button></td>' : "") +
                "</tr>";
        }).join(""));
    }
    function abrirCategoria(c) {
        $("#cat-modal-titulo").text(c ? "Editar categoría" : "Nueva categoría");
        $("#cat-id").val(c ? c.Cga_Id : 0);
        $("#cat-codigo").val(c ? c.Cga_Codigo || "" : "");
        $("#cat-nombre").val(c ? c.Cga_Nombre : "");
        $("#cat-descripcion").val(c ? c.Cga_Descripcion || "" : "");
        $("#cat-activa").prop("checked", c ? c.Cga_EsActiva : true);
        error($("#cat-error"), "");
        $("#cat-modal").modal("show");
    }
    $("#cat-nueva").on("click", function () { abrirCategoria(null); });
    $("#cat-filas").on("click", ".cat-editar", function () {
        var id = $(this).data("id");
        abrirCategoria(estado.categorias.filter(function (c) { return c.Cga_Id === id; })[0]);
    });
    $("#cat-guardar").on("click", function () {
        var $b = $(this), $e = $("#cat-error");
        var datos = { Cga_Id: +$("#cat-id").val() || 0, Cga_Codigo: $.trim($("#cat-codigo").val()), Cga_Nombre: $.trim($("#cat-nombre").val()),
                      Cga_Descripcion: $.trim($("#cat-descripcion").val()), Cga_EsActiva: $("#cat-activa").is(":checked") };
        if (!datos.Cga_Nombre) { error($e, "Escriba el nombre de la categoría."); return; }
        $b.prop("disabled", true);
        enviar("/Gastos/GuardarCategoriaAsync", datos).done(function (r) {
            if (r && r.success) { $("#cat-modal").modal("hide"); Caja.avisar("success", r.message); cargarCategorias(); return; }
            error($e, (r && r.message) || "No se pudo guardar la categoría.");
        }).fail(function (x) { error($e, Caja.errorDe(x)); }).always(function () { $b.prop("disabled", false); });
    });

    /* ───────────── cierre de meses ───────────── */

    function cargarMeses() {
        var anio = +$("#mes-anio").val();
        var cols = PUEDE_CERRAR ? 5 : 4;
        if (!(anio >= 2000 && anio <= 2100)) { $("#mes-filas").html(vacio(cols, "Escriba un año válido.")); return; }
        $("#mes-filas").html(vacio(cols, "Cargando…"));
        $.getJSON("/Gastos/MesesAsync", { anio: anio }).done(function (r) {
            var filas = Caja.filas(r);
            if (!filas.length) { $("#mes-filas").html(vacio(cols, "No se pudieron cargar los meses.")); return; }
            $("#mes-filas").html(filas.map(function (m) {
                var est;
                if (m.EstaCerrado) est = '<span class="badge badge-secondary"><i class="bi bi-lock mr-1"></i>Cerrado</span>' +
                    '<div class="small text-muted">' + esc((m.UsuarioCierra || "—") + " · " + Caja.fecha(m.FechaCierre)) + "</div>";
                else if (m.EsFuturo) est = '<span class="text-muted small">Todavía no empieza</span>';
                else est = '<span class="badge badge-success">Abierto</span>' +
                    (m.FechaReapertura ? '<div class="small text-muted">Reabierto por ' + esc(m.UsuarioReabre || "—") + ": " + esc(m.MotivoReapertura || "") + "</div>" : "");
                var acc = "";
                if (PUEDE_CERRAR) {
                    if (m.EstaCerrado) acc = '<button type="button" class="btn btn-sm btn-outline-primary mes-reabrir" data-mes="' + m.Mes + '" data-nombre="' + esc(m.NombreMes) + '">Reabrir</button>';
                    else if (m.YaTermino) acc = '<button type="button" class="btn btn-sm btn-outline-secondary mes-cerrar" data-mes="' + m.Mes + '" data-nombre="' + esc(m.NombreMes) + '"><i class="bi bi-lock mr-1"></i>Cerrar mes</button>';
                    acc = '<td class="text-center">' + acc + "</td>";
                }
                return "<tr><td class=\"font-weight-bold\">" + esc(m.NombreMes) + "</td>" +
                    '<td class="egr-num">' + dinero(m.Gastos) + '<div class="small text-muted">' + (m.CantidadGastos === 1 ? "1 gasto" : m.CantidadGastos + " gastos") + "</div></td>" +
                    '<td class="egr-num">' + dinero(m.Depositado) + '<div class="small text-muted">' + (m.CantidadDepositos === 1 ? "1 depósito" : m.CantidadDepositos + " depósitos") + "</div></td>" +
                    "<td>" + est + "</td>" + acc + "</tr>";
            }).join(""));
        }).fail(function () { $("#mes-filas").html(vacio(cols, "No se pudieron cargar los meses.")); });
    }
    function cambiarMes(mes, cerrar, motivo) {
        return enviar("/Gastos/CambiarMesAsync", { Anio: +$("#mes-anio").val(), Mes: mes, Cerrar: cerrar, Motivo: motivo || null });
    }
    $("#tab-meses-link").on("shown.bs.tab", cargarMeses);
    $("#mes-anio").on("change", cargarMeses);
    $("#mes-filas").on("click", ".mes-cerrar", function () {
        var $b = $(this), mes = +$b.data("mes"), nombre = $b.data("nombre");
        var pregunta = "¿Cerrar " + nombre + " " + $("#mes-anio").val() + "? Ya no se podrán registrar, corregir ni anular gastos ni depósitos de ese mes.";
        var seguir = function () {
            $b.prop("disabled", true);
            cambiarMes(mes, true).done(function (r) {
                Caja.avisar(r && r.success ? "success" : "error", (r && r.message) || "No se pudo cerrar el mes.");
                cargarMeses(); recargar();
            }).fail(function (x) { Caja.avisar("error", Caja.errorDe(x)); $b.prop("disabled", false); });
        };
        if (window.Swal) Swal.fire({ icon: "question", title: "Cerrar mes", text: pregunta, showCancelButton: true, confirmButtonText: "Cerrar mes", cancelButtonText: "Cancelar" })
            .then(function (x) { if (x.isConfirmed || x.value) seguir(); });
        else if (window.confirm(pregunta)) seguir();
    });
    $("#mes-filas").on("click", ".mes-reabrir", function () {
        estado.mesReabrir = +$(this).data("mes");
        $("#mes-modal-titulo").text("Reabrir " + $(this).data("nombre") + " " + $("#mes-anio").val());
        $("#mes-motivo").val("");
        error($("#mes-error"), "");
        $("#mes-modal").modal("show");
    });
    $("#mes-reabrir-ok").on("click", function () {
        var $b = $(this), $e = $("#mes-error"), motivo = $.trim($("#mes-motivo").val());
        if (!motivo) { error($e, "Escriba por qué se reabre el mes."); return; }
        $b.prop("disabled", true);
        cambiarMes(estado.mesReabrir, false, motivo).done(function (r) {
            if (r && r.success) { $("#mes-modal").modal("hide"); Caja.avisar("success", r.message); cargarMeses(); recargar(); return; }
            error($e, (r && r.message) || "No se pudo reabrir el mes.");
        }).fail(function (x) { error($e, Caja.errorDe(x)); }).always(function () { $b.prop("disabled", false); });
    });
});
