/** Otros ingresos (pestaña de Gastos): lista con filtros, indicadores, registrar/corregir/anular con historial y categorías. */
$(function () {
    var $pane = $("#tab-ingresos");
    if (!$pane.length) return;
    var $app = $("#gas-app");
    var HOY = String($app.data("hoy"));
    var PUEDE = String($pane.attr("data-puede-registrar")) === "1";
    var esc = Caja.esc, dinero = Caja.dinero;

    var estado = { categorias: [], formas: [], efectivoId: 0, filas: {}, editando: null, anulando: null, cargado: false, tabla: null };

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
    function anulado(d) { return d.Oin_EsAnulado === true; }
    function msgError(x) {
        try { var j = JSON.parse(x.responseText); if (j && j.message) return j.message; } catch (e) { }
        return Caja.errorDe(x);
    }

    /* ───────────── catálogos ───────────── */

    function cargarCategorias() {
        return $.getJSON("/OtrosIngresos/CategoriasAsync", { anio: HOY.substring(0, 4) }).done(function (r) {
            estado.categorias = (r && r.data) || [];
            var $f = $("#if-categoria"), actual = $f.val();
            $f.html('<option value="">Todas</option>' + estado.categorias.map(function (c) {
                return '<option value="' + c.Cin_Id + '">' + esc(c.Cin_Nombre) + (c.Cin_EsActiva ? "" : " (inactiva)") + "</option>";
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
            $("#if-forma").html('<option value="">Todas</option>' + opciones);
            $("#ing-forma").html(opciones);
        });
    }

    /* ───────────── lista ───────────── */

    var $desde = $("#if-desde"), $hasta = $("#if-hasta");
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    function rango(r) {
        var y = +HOY.substring(0, 4), m = +HOY.substring(5, 7);
        if (r === "anio") { $desde.val(y + "-01-01"); $hasta.val(HOY); }
        else if (r === "anterior") {
            var d = new Date(y, m - 2, 1), fin = new Date(y, m - 1, 0);
            $desde.val(Caja.iso(d)); $hasta.val(Caja.iso(fin));
        } else { $desde.val(y + "-" + pad(m) + "-01"); $hasta.val(HOY); }
    }

    function barras($c, filas, claveNombre) {
        if (!filas || !filas.length) { $c.html('<span class="text-muted small">Sin ingresos en este período.</span>'); return; }
        var total = filas.reduce(function (s, f) { return s + (parseFloat(f.Total) || 0); }, 0) || 1;
        $c.html(filas.map(function (f) {
            var pct = Math.round((parseFloat(f.Total) || 0) * 100 / total);
            return '<div class="mb-2"><div class="d-flex justify-content-between small"><span>' + esc(f[claveNombre]) + ' <span class="text-muted">(' + f.Cantidad + ')</span></span><strong>' + dinero(f.Total) + '</strong></div>' +
                '<div class="progress" style="height:6px"><div class="progress-bar bg-gradient-primary" role="progressbar" style="width:' + pct + '%"></div></div></div>';
        }).join(""));
    }

    function pintarResumen(d) {
        var k = d.kpi || {}, r = d.resumen || {};
        $("#ik-mes").text(dinero(k.IngresadoMes));
        var ant = parseFloat(k.IngresadoMesAnterior) || 0;
        $("#ik-mes-nota").text((k.CantidadMes === 1 ? "1 ingreso" : (k.CantidadMes || 0) + " ingresos") + " · mes anterior " + dinero(ant));
        $("#ik-anio").text(dinero(k.IngresadoAnio));
        $("#ik-cat").text(k.CategoriaPrincipal || "Sin ingresos");
        $("#ik-cat-nota").text(k.CategoriaPrincipal ? "La que más aportó este año" : "Todavía no hay ingresos este año");
        $("#ik-rango").text(dinero(r.Total));
        $("#ik-rango-nota").text((r.Cantidad === 1 ? "1 ingreso" : (r.Cantidad || 0) + " ingresos") + (r.Anulados ? " · " + r.Anulados + " anulado(s)" : ""));
        var dd = $desde.val(), hh = $hasta.val();
        $("#ing-titulo-rango").text(dd === hh ? "Otros ingresos del " + fecha(dd) : "Otros ingresos del " + fecha(dd) + " al " + fecha(hh));
        $("#ing-total-rango").text(dinero(r.Total) + (r.Anulados ? " · " + r.Anulados + " anulado(s) no suman" : ""));
        barras($("#ing-por-categoria"), d.porCategoria, "Categoria");
        barras($("#ing-por-forma"), d.porForma, "FormaPago");
    }

    function recargar() {
        var q = { desde: $desde.val(), hasta: $hasta.val(), categoriaId: $("#if-categoria").val() || null, formaPagoId: $("#if-forma").val() || null };
        return $.getJSON("/OtrosIngresos/ListAsync", q).done(function (r) {
            var d = (r && r.data) || { filas: [] };
            estado.filas = {};
            (d.filas || []).forEach(function (f) { estado.filas[f.Oin_Id] = f; });
            pintarResumen(d);
            if (estado.tabla) estado.tabla.tabla.setData(d.filas || []);
        }).fail(function (x) { Caja.avisar("error", msgError(x)); });
    }

    function acciones(d) {
        var b = '<div class="d-flex justify-content-center">' +
            '<button type="button" class="btn btn-sm btn-outline-primary px-2 mr-1 ing-ver" data-id="' + d.Oin_Id + '" title="Ver detalle e historial" aria-label="Ver detalle e historial"><i class="bi bi-eye"></i></button>';
        if (PUEDE && !anulado(d) && !d.MesCerrado) {
            b += '<button type="button" class="btn btn-sm btn-outline-primary px-2 mr-1 ing-editar" data-id="' + d.Oin_Id + '" title="Corregir" aria-label="Corregir"><i class="bi bi-pencil"></i></button>' +
                 '<button type="button" class="btn btn-sm btn-outline-danger px-2 ing-anular" data-id="' + d.Oin_Id + '" title="Anular" aria-label="Anular"><i class="bi bi-x-circle"></i></button>';
        }
        if (d.MesCerrado && !anulado(d)) b += '<span class="text-muted ml-1" title="El mes está cerrado"><i class="bi bi-lock"></i></span>';
        return b + "</div>";
    }

    function iniciar() {
        if (estado.cargado) return;
        estado.cargado = true;
        rango("mes");
        $.when(cargarCategorias(), cargarFormas()).always(function () {
            estado.tabla = GcTabla.crear({
                elemento: "#tabla-ingresos",
                nombre: "otros-ingresos",
                archivo: "otros-ingresos",
                tituloPdf: "Otros ingresos",
                vacio: "No hay otros ingresos en este período. Pruebe con otro rango de fechas.",
                agrupar: [
                    { campos: ["Categoria"], texto: "Categoría" },
                    { campos: ["FormaPago"], texto: "Forma de pago" }
                ],
                buscarEn: ["Oin_Descripcion", "Oin_Pagador", "Categoria", "FormaPago", "Oin_Referencia", "Oin_Nota"],
                formatoFila: function (row) { if (anulado(row.getData())) row.getElement().classList.add("fila-anulada"); },
                ocultas: ["Oin_Pagador", "Oin_Referencia", "Oin_EsAnulado"],
                columnas: [
                    { title: "Fecha", field: "Oin_Fecha", width: 110, sorter: "string",
                      formatter: function (c) { return esc(fecha(c.getValue())); },
                      accessorDownload: function (v) { return fecha(v); } },
                    { title: "Descripción", field: "Oin_Descripcion", minWidth: 220,
                      formatter: function (c) {
                          var d = c.getData();
                          var sub = anulado(d) ? "Anulado: " + (d.Oin_MotivoAnulacion || "") : (d.Oin_Pagador || "");
                          return '<div class="text-truncate"><div class="text-truncate">' + esc(c.getValue()) + "</div>" +
                              (sub ? '<div class="small text-muted text-truncate">' + esc(sub) + "</div>" : "") + "</div>";
                      } },
                    { title: "Quién pagó", field: "Oin_Pagador", minWidth: 140 },
                    { title: "Categoría", field: "Categoria", minWidth: 150 },
                    { title: "Recibido con", field: "FormaPago", minWidth: 130,
                      formatter: function (c) {
                          var d = c.getData();
                          return '<div class="text-truncate"><div>' + esc(c.getValue()) + "</div>" +
                              (d.Oin_Referencia ? '<div class="small text-muted text-truncate">' + esc(d.Oin_Referencia) + "</div>" : "") + "</div>";
                      } },
                    { title: "Referencia", field: "Oin_Referencia", minWidth: 120 },
                    { title: "Monto", field: "Oin_Monto", gcDinero: true, width: 125, hozAlign: "right", sorter: "number",
                      formatter: function (c) { return anulado(c.getData()) ? dinero(c.getValue()) : '<strong class="text-success">' + dinero(c.getValue()) + "</strong>"; } },
                    { title: "Estado", field: "Oin_EsAnulado", width: 110,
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
            recargar();
        });
    }

    // Se carga la primera vez que se abre la pestaña.
    $('a[href="#tab-ingresos"]').on("shown.bs.tab", iniciar);

    $("#if-rapido").on("click", "button", function () {
        $("#if-rapido button").removeClass("btn-primary").addClass("btn-outline-primary");
        $(this).removeClass("btn-outline-primary").addClass("btn-primary");
        rango($(this).data("r"));
        recargar();
    });
    $("#if-categoria, #if-forma").on("change", recargar);
    $("#if-ver").on("click", function () {
        if (!$desde.val() || !$hasta.val()) { Caja.avisar("warning", "Elija las dos fechas del rango."); return; }
        if ($desde.val() > $hasta.val()) { Caja.avisar("warning", "La fecha «Desde» no puede ser posterior a «Hasta»."); return; }
        $("#if-rapido button").removeClass("btn-primary").addClass("btn-outline-primary");
        recargar();
    });

    /* ───────────── registrar / corregir ───────────── */

    var $m = $("#ing-modal");
    function opcionesCategoria(incluirId) {
        return '<option value="">Elija un tipo…</option>' + estado.categorias
            .filter(function (c) { return c.Cin_EsActiva || c.Cin_Id === incluirId; })
            .map(function (c) { return '<option value="' + c.Cin_Id + '">' + esc(c.Cin_Nombre) + "</option>"; }).join("");
    }
    function esEfectivo() { return +$("#ing-forma").val() === estado.efectivoId; }
    function pintarRef() {
        var ef = esEfectivo();
        $("#ing-ref-req").attr("hidden", ef);
        $("#ing-referencia").attr("placeholder", ef ? "Opcional" : "Obligatoria");
    }

    function abrir(d) {
        estado.editando = d || null;
        error($("#ing-error"), "");
        $("#ing-modal-titulo").text(d ? "Corregir ingreso" : "Registrar ingreso");
        $("#ing-guardar").text(d ? "Guardar corrección" : "Registrar ingreso");
        $("#ing-categoria").html(opcionesCategoria(d ? d.Cin_Id : 0));
        $("#ing-id").val(d ? d.Oin_Id : 0);
        $("#ing-descripcion").val(d ? d.Oin_Descripcion : "");
        $("#ing-fecha").val(d ? iso(d.Oin_Fecha) : HOY);
        $("#ing-monto").val(d ? (+d.Oin_Monto).toFixed(2) : "");
        $("#ing-forma").val(d ? d.Fpa_Id : (estado.efectivoId || $("#ing-forma option:first").val()));
        $("#ing-categoria").val(d ? d.Cin_Id : "");
        $("#ing-pagador").val(d ? d.Oin_Pagador || "" : "");
        $("#ing-referencia").val(d ? d.Oin_Referencia || "" : "");
        $("#ing-nota").val(d ? d.Oin_Nota || "" : "");
        pintarRef();
        if (window.Adjuntos) Adjuntos.establecer("#adjuntos-otroingreso", d ? d.Oin_Id : 0);
        $m.modal("show");
    }

    $("#ing-nuevo").on("click", function () { abrir(null); });
    $("#ing-forma").on("change", pintarRef);
    $m.on("shown.bs.modal", function () { $("#ing-descripcion").trigger("focus"); });

    $("#ing-guardar").on("click", function () {
        var $b = $(this), $e = $("#ing-error");
        var datos = {
            Id: +$("#ing-id").val() || 0,
            CategoriaId: +$("#ing-categoria").val() || 0,
            FormaPagoId: +$("#ing-forma").val() || 0,
            Fecha: $("#ing-fecha").val() || null,
            Monto: parseFloat($("#ing-monto").val()) || 0,
            Descripcion: $.trim($("#ing-descripcion").val()),
            Pagador: $.trim($("#ing-pagador").val()),
            Referencia: $.trim($("#ing-referencia").val()),
            Nota: $.trim($("#ing-nota").val())
        };
        if (!datos.Descripcion) { error($e, "Escriba de qué es el ingreso."); return; }
        if (!datos.Fecha) { error($e, "Indique la fecha del ingreso."); return; }
        if (datos.Fecha > HOY) { error($e, "Un ingreso no puede tener fecha futura."); return; }
        if (!(datos.Monto > 0)) { error($e, "El monto debe ser mayor que cero."); return; }
        if (!datos.CategoriaId) { error($e, "Elija el tipo de ingreso."); return; }
        if (!esEfectivo() && !datos.Referencia) { error($e, "Agregue la referencia (número de cheque, transferencia o voucher)."); return; }
        error($e, "");
        $b.prop("disabled", true);
        enviar("/OtrosIngresos/GuardarAsync", datos).done(function (r) {
            if (r && r.success) {
                var nuevo = !datos.Id;
                Caja.avisar("success", r.message);
                recargar(); cargarCategorias();
                // Un ingreso nuevo se queda abierto para poder adjuntar el comprobante.
                if (nuevo && r.data && r.data.Id && window.Adjuntos) {
                    estado.editando = { Oin_Id: r.data.Id };
                    $("#ing-id").val(r.data.Id);
                    $("#ing-modal-titulo").text("Ingreso registrado");
                    $("#ing-guardar").text("Guardar corrección");
                    Adjuntos.establecer("#adjuntos-otroingreso", r.data.Id);
                    error($e, "");
                    $e.removeClass("text-danger").addClass("text-success").text("Registrado. Si tiene el comprobante, adjúntelo aquí; si no, cierre la ventana.").removeAttr("hidden");
                } else { $m.modal("hide"); }
                return;
            }
            error($e, (r && r.message) || "No se pudo guardar el ingreso.");
        }).fail(function (x) { error($e, msgError(x)); }).always(function () { $b.prop("disabled", false); });
    });
    $m.on("hidden.bs.modal", function () { $("#ing-error").removeClass("text-success").addClass("text-danger"); });

    /* ───────────── detalle e historial ───────────── */

    var ACCIONES = { registrado: "Registrado", corregido: "Corregido", anulado: "Anulado" };
    function par(t, v) { return v ? "<dt>" + esc(t) + "</dt><dd>" + esc(v) + "</dd>" : ""; }

    $("#tabla-ingresos").on("click", ".ing-ver", function () {
        var d = estado.filas[$(this).data("id")];
        if (!d) return;
        $("#ing-detalle-titulo").text(d.Oin_Descripcion);
        $("#ing-detalle-datos").html(
            par("Fecha", fecha(d.Oin_Fecha)) + par("Monto", dinero(d.Oin_Monto)) + par("Tipo de ingreso", d.Categoria) +
            par("Recibido con", d.FormaPago) + par("Referencia", d.Oin_Referencia) + par("Quién pagó", d.Oin_Pagador) + par("Nota", d.Oin_Nota) +
            par("Registró", (d.UsuarioRegistra || "—") + " · " + Caja.fechaHora(d.Oin_FechaRegistra)) +
            (d.Oin_FechaModifica ? par("Última corrección", (d.UsuarioModifica || "—") + " · " + Caja.fechaHora(d.Oin_FechaModifica)) : "") +
            (anulado(d) ? par("Anulado", (d.UsuarioAnula || "—") + " · " + Caja.fechaHora(d.Oin_FechaAnulacion) + " · " + (d.Oin_MotivoAnulacion || "")) : ""));
        if (window.Adjuntos) Adjuntos.establecer("#adjuntos-otroingreso-detalle", d.Oin_Id);
        var $h = $("#ing-detalle-historial").html('<li class="text-muted">Cargando…</li>');
        $.getJSON("/OtrosIngresos/HistorialAsync", { id: d.Oin_Id }).done(function (r) {
            var filas = (r && r.data) || [];
            $h.html(filas.length ? filas.map(function (x) {
                return "<li><div><strong>" + esc(ACCIONES[x.Ehi_Accion] || x.Ehi_Accion) + "</strong> · <span class=\"text-muted small\">" +
                    esc(Caja.fechaHora(x.Ehi_Fecha)) + " · " + esc(x.Usuario || "—") + "</span></div>" +
                    (x.Ehi_Detalle ? '<div class="small">' + esc(x.Ehi_Detalle) + "</div>" : "") + "</li>";
            }).join("") : '<li class="text-muted">Sin movimientos registrados.</li>');
        }).fail(function () { $h.html('<li class="text-danger">No se pudo cargar el historial.</li>'); });
        $("#ing-modal-detalle").modal("show");
    });

    $("#tabla-ingresos").on("click", ".ing-editar", function () {
        var d = estado.filas[$(this).data("id")];
        if (d) abrir(d);
    });

    /* ───────────── anular ───────────── */

    $("#tabla-ingresos").on("click", ".ing-anular", function () {
        var d = estado.filas[$(this).data("id")];
        if (!d) return;
        estado.anulando = d;
        $("#ing-anular-texto").text("«" + d.Oin_Descripcion + "» · " + dinero(d.Oin_Monto) + " · " + fecha(d.Oin_Fecha) + ". El ingreso queda en la lista, tachado, y deja de sumar.");
        $("#ing-anular-motivo").val("");
        error($("#ing-anular-error"), "");
        $("#ing-modal-anular").modal("show");
    });
    $("#ing-anular-ok").on("click", function () {
        var $b = $(this), $e = $("#ing-anular-error"), motivo = $.trim($("#ing-anular-motivo").val());
        if (!motivo) { error($e, "Escriba por qué se anula el ingreso."); return; }
        $b.prop("disabled", true);
        enviar("/OtrosIngresos/AnularAsync", { Id: estado.anulando.Oin_Id, Motivo: motivo }).done(function (r) {
            if (r && r.success) { $("#ing-modal-anular").modal("hide"); Caja.avisar("success", r.message); recargar(); cargarCategorias(); return; }
            error($e, (r && r.message) || "No se pudo anular el ingreso.");
        }).fail(function (x) { error($e, msgError(x)); }).always(function () { $b.prop("disabled", false); });
    });

    /* ───────────── categorías ───────────── */

    function pintarCategorias() {
        var $t = $("#ing-cats-filas");
        if (!$t.length) return;
        if (!estado.categorias.length) { $t.html('<tr><td colspan="5" class="text-center text-muted py-4">Todavía no hay categorías.</td></tr>'); return; }
        $t.html(estado.categorias.map(function (c) {
            return "<tr>" +
                '<td><div class="font-weight-bold">' + esc(c.Cin_Nombre) + "</div>" + (c.Cin_Descripcion ? '<div class="small text-muted">' + esc(c.Cin_Descripcion) + "</div>" : "") + "</td>" +
                '<td class="text-right">' + c.IngresosAnio + "</td>" +
                '<td class="text-right">' + dinero(c.MontoAnio) + "</td>" +
                "<td>" + (c.Cin_EsActiva ? '<span class="badge badge-success">Activa</span>' : '<span class="badge badge-secondary">Inactiva</span>') + "</td>" +
                '<td class="text-center"><button type="button" class="btn btn-sm btn-outline-primary ing-cat-editar" data-id="' + c.Cin_Id + '" title="Editar" aria-label="Editar"><i class="bi bi-pencil"></i></button></td></tr>';
        }).join(""));
    }
    function limpiarCategoria(c) {
        $("#ing-cat-form-titulo").text(c ? "Editar categoría" : "Nueva categoría");
        $("#ing-cat-id").val(c ? c.Cin_Id : 0);
        $("#ing-cat-nombre").val(c ? c.Cin_Nombre : "");
        $("#ing-cat-descripcion").val(c ? c.Cin_Descripcion || "" : "");
        $("#ing-cat-activa").prop("checked", c ? c.Cin_EsActiva : true);
        error($("#ing-cat-error"), "");
    }
    $("#ing-cats-abrir").on("click", function () { limpiarCategoria(null); pintarCategorias(); $("#ing-modal-cats").modal("show"); });
    $("#ing-cat-cancelar").on("click", function () { limpiarCategoria(null); });
    $("#ing-cats-filas").on("click", ".ing-cat-editar", function () {
        var id = $(this).data("id");
        limpiarCategoria(estado.categorias.filter(function (c) { return c.Cin_Id === id; })[0]);
    });
    $("#ing-cat-guardar").on("click", function () {
        var $b = $(this), $e = $("#ing-cat-error");
        var datos = { Id: +$("#ing-cat-id").val() || 0, Nombre: $.trim($("#ing-cat-nombre").val()),
                      Descripcion: $.trim($("#ing-cat-descripcion").val()), EsActiva: $("#ing-cat-activa").is(":checked") };
        if (!datos.Nombre) { error($e, "Escriba el nombre de la categoría."); return; }
        $b.prop("disabled", true);
        enviar("/OtrosIngresos/GuardarCategoriaAsync", datos).done(function (r) {
            if (r && r.success) { Caja.avisar("success", r.message); limpiarCategoria(null); cargarCategorias(); return; }
            error($e, (r && r.message) || "No se pudo guardar la categoría.");
        }).fail(function (x) { error($e, msgError(x)); }).always(function () { $b.prop("disabled", false); });
    });
});
