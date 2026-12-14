/* Cartas a padres — generar (plantilla, alumnos, vista previa, imprimir), plantillas (editor) e historial. */
(function ($) {
    "use strict";

    /* La hoja de impresión solo necesita el botón de imprimir. */
    $(document).on("click", "[data-imprimir]", function () { window.print(); });

    var $app = $("#crt-app");
    if (!$app.length) return;

    var puedeEditar = $app.data("editar") === 1 || $app.data("editar") === "1";
    var puedeSaldo = $app.data("saldo") === 1 || $app.data("saldo") === "1";
    var plantillas = [];
    var seleccion = [];          // ids de alumnos elegidos, en el orden en que se marcaron
    var visibles = [];           // alumnos de la última búsqueda
    var ultimoCampo = "cuerpo";  // dónde insertar un campo: "asunto" o "cuerpo"

    function esc(t) { return $("<div>").text(t == null ? "" : String(t)).html(); }
    function token() { return $app.find('input[name="__RequestVerificationToken"]').val(); }
    function url(n) { return $app.data("url-" + n); }

    function limpiarMensajes() { $("#crt-error").attr("hidden", true).text(""); $("#crt-aviso").attr("hidden", true).text(""); }
    function error(m) { $("#crt-aviso").attr("hidden", true); $("#crt-error").text(m).removeAttr("hidden"); window.scrollTo(0, 0); }
    function aviso(m) { $("#crt-error").attr("hidden", true); $("#crt-aviso").text(m).removeAttr("hidden"); }

    function pedir(tipo, ruta, datos) {
        var o = { url: url(ruta), type: tipo, dataType: "json" };
        if (tipo === "POST") {
            o.contentType = "application/json; charset=utf-8";
            o.data = JSON.stringify(datos);
            o.headers = { RequestVerificationToken: token() };
        } else if (datos) { o.data = datos; }
        return $.ajax(o);
    }

    function pedirHtml(datos) {
        return $.ajax({
            url: url("previa"), type: "POST", contentType: "application/json; charset=utf-8",
            data: JSON.stringify(datos), headers: { RequestVerificationToken: token() }
        });
    }

    /* Una respuesta de la vista previa es HTML (carta) o JSON con el motivo del fallo. */
    function mostrarPrevia($marco, datos, $boton) {
        $boton.prop("disabled", true);
        pedirHtml(datos).done(function (r) {
            if (typeof r === "object" && r && r.success === false) { $marco.empty(); error(r.message || "No se pudo armar la vista previa."); }
            else { limpiarMensajes(); $marco.html(r); }
        }).fail(function () { error("No se pudo conectar. Revise la conexión e intente de nuevo."); })
          .always(function () { $boton.prop("disabled", false); });
    }

    /* ───────────── Plantillas (lista, select) ───────────── */
    function cargarPlantillas(seleccionar) {
        return pedir("GET", "plantillas").done(function (r) {
            plantillas = (r && r.items) || [];
            var $sel = $("#crt-plantilla").empty().append('<option value="">Elija una plantilla…</option>');
            plantillas.forEach(function (p) {
                var $o = $("<option>").val(p.id).text(p.nombre + (p.usaSaldo ? " (usa el saldo)" : ""));
                if (!p.disponible) $o.prop("disabled", true).text(p.nombre + " (necesita acceso a cuentas por cobrar)");
                $sel.append($o);
            });
            if (seleccionar) $sel.val(String(seleccionar));
            notaPlantilla();
            pintarPlantillas();
            actualizarSeleccion();
        }).fail(function () { error("No se pudieron cargar las plantillas."); });
    }

    function plantillaActual() {
        var id = parseInt($("#crt-plantilla").val(), 10);
        return plantillas.filter(function (p) { return p.id === id; })[0] || null;
    }

    function notaPlantilla() {
        var p = plantillaActual();
        $("#crt-plantilla-nota").text(p ? "Asunto: " + p.asunto : "");
    }

    function pintarPlantillas() {
        var $t = $("#crt-filas-plantillas").empty();
        if (!plantillas.length) {
            $t.append('<tr><td colspan="4" class="text-muted">Todavía no hay plantillas.' + (puedeEditar ? " Cree una con «Nueva plantilla»." : "") + "</td></tr>");
            return;
        }
        plantillas.forEach(function (p) {
            var acciones = '<button type="button" class="btn btn-sm btn-outline-primary mr-1" data-usar="' + p.id + '"' + (p.disponible ? "" : " disabled") + '>Usar</button>';
            if (puedeEditar) {
                acciones += '<button type="button" class="btn btn-sm btn-outline-secondary mr-1" data-editar="' + p.id + '">Editar</button>'
                    + '<button type="button" class="btn btn-sm btn-outline-danger" data-quitar="' + p.id + '">Quitar</button>';
            }
            $t.append('<tr><td class="font-weight-bold">' + esc(p.nombre)
                + (p.usaSaldo ? ' <span class="badge badge-warning ml-1">Usa el saldo</span>' : "") + "</td><td>" + esc(p.asunto)
                + "</td><td>" + esc(p.fecha) + '</td><td class="text-right text-nowrap">' + acciones + "</td></tr>");
        });
    }

    $("#crt-plantilla").on("change", function () { notaPlantilla(); $("#crt-previa").empty(); actualizarSeleccion(); });

    $("#crt-filas-plantillas").on("click", "[data-usar]", function () {
        $("#crt-plantilla").val(String($(this).data("usar"))).trigger("change");
        $("#crt-tab-generar").tab("show");
    });

    /* ───────────── Filtros en cascada Nivel > Grado > Sección ───────────── */
    function opciones(tipo, padre) {
        return pedir("GET", "opciones", { tipo: tipo, padreId: padre || "" }).then(function (r) { return (r && r.items) || []; });
    }
    function llenar($sel, items, vacio) {
        $sel.empty().append($("<option>").val("").text(vacio));
        items.forEach(function (o) { $sel.append($("<option>").val(o.id).text(o.nombre)); });
    }
    function reiniciar($sel, texto) { $sel.empty().append($("<option>").val("").text(texto)).prop("disabled", true); }

    $("#crt-nivel").on("change", function () {
        reiniciar($("#crt-grado"), "Elija un nivel"); reiniciar($("#crt-seccion"), "Elija un grado");
        var n = $(this).val();
        if (!n) return;
        opciones("grados", n).then(function (items) { llenar($("#crt-grado"), items, "Todos los grados"); $("#crt-grado").prop("disabled", false); });
    });
    $("#crt-grado").on("change", function () {
        reiniciar($("#crt-seccion"), "Elija un grado");
        var g = $(this).val();
        if (!g) return;
        opciones("secciones", g).then(function (items) { llenar($("#crt-seccion"), items, "Todas las secciones"); $("#crt-seccion").prop("disabled", false); });
    });

    /* ───────────── Alumnos ───────────── */
    function dinero(v) { return v == null ? "" : "L " + Number(v).toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

    function pintarAlumnos() {
        var $b = $("#crt-filas").empty();
        visibles.forEach(function (a) {
            var marcado = seleccion.indexOf(a.id) >= 0;
            var celdaSaldo = puedeSaldo ? '<td class="text-right">' + (a.saldo > 0 ? esc(dinero(a.saldo)) : '<span class="text-muted">—</span>') + "</td>" : "";
            $b.append('<tr><td><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="crt-a-' + a.id + '" data-alumno="' + a.id + '"'
                + (marcado ? " checked" : "") + '><label class="custom-control-label" for="crt-a-' + a.id + '"><span class="sr-only">Elegir a ' + esc(a.nombre) + "</span></label></div></td>"
                + "<td>" + esc(a.nombre) + "</td><td>" + esc(a.identidad) + "</td><td>" + esc(a.grado) + " " + esc(a.seccion) + "</td><td>"
                + (a.encargado ? esc(a.encargado) : '<span class="text-muted">Sin encargado</span>') + "</td>" + celdaSaldo + "</tr>");
        });
        $("#crt-marcar-todos, #crt-quitar-todos").prop("disabled", visibles.length === 0 && seleccion.length === 0);
    }

    function actualizarSeleccion() {
        var n = seleccion.length, p = plantillaActual();
        $("#crt-seleccion").text(n === 0 ? "No hay alumnos elegidos." : (n === 1 ? "1 alumno elegido." : n + " alumnos elegidos.")
            + (p ? " Plantilla: " + p.nombre + "." : " Falta elegir la plantilla."));
        var listo = n > 0 && !!p;
        $("#crt-ver-previa, #crt-generar-btn").prop("disabled", !listo);
        $("#crt-generar-btn").html('<i class="bi bi-printer mr-1" aria-hidden="true"></i> Preparar e imprimir' + (n > 0 ? " (" + n + ")" : ""));
    }

    $("#crt-filas").on("change", "[data-alumno]", function () {
        var id = parseInt($(this).data("alumno"), 10), i = seleccion.indexOf(id);
        if (this.checked && i < 0) seleccion.push(id);
        if (!this.checked && i >= 0) seleccion.splice(i, 1);
        $("#crt-previa").empty();
        actualizarSeleccion();
    });
    $("#crt-marcar-todos").on("click", function () {
        visibles.forEach(function (a) { if (seleccion.indexOf(a.id) < 0) seleccion.push(a.id); });
        pintarAlumnos(); actualizarSeleccion();
    });
    $("#crt-quitar-todos").on("click", function () { seleccion = []; $("#crt-previa").empty(); pintarAlumnos(); actualizarSeleccion(); });

    $("#crt-estado").on("change", function () { /* se aplica al buscar */ });

    $("#crt-filtros").on("submit", function (e) {
        e.preventDefault();
        limpiarMensajes();
        var q = {
            nivId: $("#crt-nivel").val() || "", cunId: $("#crt-grado").val() || "", secId: $("#crt-seccion").val() || "",
            estId: $("#crt-estado").val() || "", buscar: $.trim($("#crt-buscar").val()),
            soloConSaldo: $("#crt-solo-saldo").is(":checked")
        };
        $("#crt-resumen").text("Buscando…");
        pedir("GET", "destinatarios", q).done(function (r) {
            if (!r || !r.success) { $("#crt-resumen").text(""); error((r && r.message) || "No se pudo buscar."); return; }
            visibles = r.items || [];
            $("#crt-lista").prop("hidden", visibles.length === 0);
            var txt = visibles.length === 0 ? "No hay alumnos con esos filtros." : visibles.length + (visibles.length === 1 ? " alumno." : " alumnos.");
            if (r.recortado) txt = "Hay " + r.total + " alumnos; se muestran los primeros " + r.maximo + ". Use más filtros para ver el resto.";
            $("#crt-resumen").text(txt);
            pintarAlumnos();
        }).fail(function () { $("#crt-resumen").text(""); error("No se pudo conectar. Revise la conexión e intente de nuevo."); });
    });

    /* ───────────── Vista previa y generar ───────────── */
    $("#crt-ver-previa").on("click", function () {
        var p = plantillaActual();
        if (!p || !seleccion.length) return;
        mostrarPrevia($("#crt-previa"), { PlantillaId: p.id, AluId: seleccion[0] }, $(this));
    });

    $("#crt-generar-btn").on("click", function () {
        var p = plantillaActual(), $b = $(this);
        if (!p || !seleccion.length) return;
        limpiarMensajes();
        $b.prop("disabled", true);
        pedir("POST", "generar", { PlantillaId: p.id, AluIds: seleccion }).done(function (r) {
            if (r && r.success) { window.location.href = r.redirect; return; }
            error((r && r.message) || "No se pudieron preparar las cartas.");
            $b.prop("disabled", false);
        }).fail(function () { error("No se pudo conectar. No se guardó nada; intente de nuevo."); $b.prop("disabled", false); });
    });

    /* ───────────── Editor de plantillas ───────────── */
    var $panel = $("#crt-editor-panel"), $cuerpo = $("#crt-ed-cuerpo"), $asunto = $("#crt-ed-asunto");

    function limpiarErroresEditor() {
        $panel.find("[data-error]").text("");
        $panel.find(".is-invalid").removeClass("is-invalid");
    }
    function errorEditor(campo, msg) {
        var $e = $panel.find('[data-error="' + campo + '"]');
        if ($e.length) { $e.text(msg); $panel.find("#crt-ed-" + campo).addClass("is-invalid"); } else { error(msg); }
    }

    function abrirEditor(p) {
        if (!puedeEditar) return;
        limpiarMensajes(); limpiarErroresEditor();
        $("#crt-ed-id").val(p ? p.id : "");
        $("#crt-ed-nombre").val(p ? p.nombre : "");
        $asunto.val(p ? p.asunto : "");
        $cuerpo.html(p ? p.cuerpo : "");
        $("#crt-ed-previa-marco").empty();
        $("#crt-editor-titulo").text(p ? "Editar plantilla" : "Nueva plantilla");
        $panel.removeAttr("hidden");
        $("#crt-tab-plantillas").tab("show");
        $("#crt-ed-nombre").trigger("focus");
        $panel[0].scrollIntoView({ behavior: "smooth", block: "start" });
    }
    function cerrarEditor() { $panel.attr("hidden", true); }

    $("#crt-nueva-plantilla").on("click", function () { abrirEditor(null); });
    $("#crt-filas-plantillas").on("click", "[data-editar]", function () {
        var id = parseInt($(this).data("editar"), 10);
        abrirEditor(plantillas.filter(function (p) { return p.id === id; })[0]);
    });
    $("#crt-ed-cancelar").on("click", cerrarEditor);

    $("#crt-filas-plantillas").on("click", "[data-quitar]", function () {
        var id = parseInt($(this).data("quitar"), 10);
        var p = plantillas.filter(function (x) { return x.id === id; })[0];
        if (!p || !window.confirm("¿Quitar la plantilla «" + p.nombre + "»? Las cartas ya emitidas se conservan en el historial.")) return;
        limpiarMensajes();
        pedir("POST", "eliminar", { Cpl_Id: id }).done(function (r) {
            if (r && r.success) { aviso(r.message); cargarPlantillas(); } else { error((r && r.message) || "No se pudo quitar la plantilla."); }
        }).fail(function () { error("No se pudo conectar. Intente de nuevo."); });
    });

    $asunto.on("focus", function () { ultimoCampo = "asunto"; });
    $cuerpo.on("focus", function () { ultimoCampo = "cuerpo"; });

    /* Los botones no le quitan el foco al texto. */
    $panel.on("mousedown", "[data-campo], [data-formato]", function (e) { e.preventDefault(); });

    $panel.on("click", "[data-campo]", function () {
        var texto = "{" + $(this).data("campo") + "}";
        if (ultimoCampo === "asunto") {
            var el = $asunto[0], ini = el.selectionStart == null ? el.value.length : el.selectionStart, fin = el.selectionEnd == null ? ini : el.selectionEnd;
            el.value = el.value.slice(0, ini) + texto + el.value.slice(fin);
            el.focus(); el.setSelectionRange(ini + texto.length, ini + texto.length);
        } else {
            $cuerpo.trigger("focus");
            document.execCommand("insertText", false, texto);
        }
    });

    $panel.on("click", "[data-formato]", function () {
        var f = $(this).data("formato");
        $cuerpo.trigger("focus");
        if (f === "titulo") {
            var sel = window.getSelection(), nodo = sel && sel.anchorNode ? (sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentNode : sel.anchorNode) : null;
            document.execCommand("formatBlock", false, nodo && $(nodo).closest("h3").length ? "p" : "h3");
        } else { document.execCommand(f, false, null); }
    });

    try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) { /* no pasa nada */ }

    /* Al pegar solo entra texto, sin el formato de otra página. */
    $cuerpo.on("paste", function (e) {
        var cb = (e.originalEvent || e).clipboardData;
        if (!cb) return;
        e.preventDefault();
        document.execCommand("insertText", false, cb.getData("text/plain"));
    });

    $("#crt-ed-previa").on("click", function () {
        mostrarPrevia($("#crt-ed-previa-marco"), { PlantillaId: 0, AluId: 0, Asunto: $asunto.val(), Cuerpo: $cuerpo.html() }, $(this));
    });

    $("#crt-ed-guardar").on("click", function () {
        limpiarMensajes(); limpiarErroresEditor();
        var $b = $(this), id = parseInt($("#crt-ed-id").val(), 10);
        $b.prop("disabled", true);
        pedir("POST", "guardar", {
            Cpl_Id: id > 0 ? id : null, Cpl_Nombre: $.trim($("#crt-ed-nombre").val()),
            Cpl_Asunto: $.trim($asunto.val()), Cpl_Cuerpo: $cuerpo.html()
        }).done(function (r) {
            if (r && r.success) { aviso(r.message); cerrarEditor(); cargarPlantillas(); return; }
            var msg = (r && r.message) || "No se pudo guardar.";
            if (r && r.field) errorEditor(r.field, msg); else error(msg);
        }).fail(function () { error("No se pudo conectar. No se guardó nada; intente de nuevo."); })
          .always(function () { $b.prop("disabled", false); });
    });

    /* ───────────── Historial ───────────── */
    function cargarHistorial() {
        pedir("GET", "historial").done(function (r) {
            var items = (r && r.items) || [], $t = $("#crt-filas-historial").empty(), base = url("imprimir");
            if (!items.length) { $t.append('<tr><td colspan="5" class="text-muted">Todavía no se ha generado ninguna carta.</td></tr>'); $("#crt-historial-nota").text(""); return; }
            items.forEach(function (h) {
                var acc = h.bloqueada
                    ? '<span class="text-muted" title="Usó el saldo pendiente y su usuario no ve cuentas por cobrar">Sin acceso</span>'
                    : '<a class="btn btn-sm btn-outline-primary mr-1" href="' + base + "?id=" + h.id + '">Ver</a>'
                      + (h.totalLote > 1 ? '<a class="btn btn-sm btn-outline-secondary" href="' + base + "?lote=" + esc(h.lote) + '">Lote (' + h.totalLote + ")</a>" : "");
                $t.append("<tr><td>" + esc(h.fecha) + "</td><td>" + esc(h.plantilla) + (h.conSaldo ? ' <span class="badge badge-warning ml-1">Saldo</span>' : "")
                    + "</td><td>" + esc(h.alumno) + '<small class="d-block text-muted">' + esc(h.grado) + " " + esc(h.seccion) + "</small></td><td>" + esc(h.usuario)
                    + '</td><td class="text-right text-nowrap">' + acc + "</td></tr>");
            });
            $("#crt-historial-nota").text("Se muestran las 300 cartas más recientes.");
        }).fail(function () { error("No se pudo cargar el historial."); });
    }
    $("#crt-tab-historial").on("shown.bs.tab", cargarHistorial);

    /* ───────────── Inicio ───────────── */
    opciones("niveles").then(function (items) { llenar($("#crt-nivel"), items, "Todos los niveles"); });
    opciones("estados").then(function (items) {
        llenar($("#crt-estado"), items, "Todos los estados");
        var activo = items.filter(function (o) { return /^activo/i.test(o.nombre); })[0];
        if (activo) $("#crt-estado").val(String(activo.id));
    });
    cargarPlantillas();
})(jQuery);
