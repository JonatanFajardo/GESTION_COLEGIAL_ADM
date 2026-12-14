/* Comentarios del docente en el boletín (espejo de RosarioSIS "Report Card Comments") — hub "Notas y Boletín".
   - Tab 1 (cuaderno): columna "Comentario" por alumno de la materia y parcial cargados (evento "cuaderno:filas"
     de notasadm.js). Hasta N códigos del banco + texto libre corto.
   - Tab 2 (Comentario del guía): comentario general por alumno del parcial; solo el docente guía de la sección
     (admin y director, todas). La pestaña se oculta si el usuario no es guía de ninguna sección.
   - Banco de comentarios: lo ven todos los que capturan; lo cambia quien tiene "Editar banco de comentarios".
   Un parcial cerrado (Cierre de parciales) es solo lectura. Todo se vuelve a validar en el servidor. */
var CuadernoComentarios = (function () {
    var urls = {};
    var banco = [], categorias = [], config = { MaxCodigos: 3, MaxTexto: 250 }, puedeEditar = false;
    var bancoListo = $.Deferred();

    // Captura: "materia" (columna del cuaderno) y "general" (pestaña del guía).
    var lotes = {
        materia: { ctx: null, filas: {}, orden: [], cerrado: false, mensaje: "" },
        general: { ctx: null, filas: {}, orden: [], cerrado: false, mensaje: "" }
    };
    var secciones = [];
    var edicion = null;          // { modo, aluId, elegidos: [{Id, Codigo, Texto}] }
    var tablaBanco = null;

    function esc(s) {
        return String(s === null || s === undefined ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function codigos(json) {
        if (!json) return [];
        if ($.isArray(json)) return json;
        try { var v = JSON.parse(json); return $.isArray(v) ? v : []; } catch (e) { return []; }
    }

    function ordinal(t) {
        t = String(t || "").trim();
        return t.toLowerCase() === "primero" ? "Primer" : t;
    }

    function textoOpcion(sel) {
        var t = $(sel).find("option:selected").text();
        return $(sel).val() ? t : "";
    }

    function avisoCierre(mensaje) {
        return '<div class="alert alert-light-warning mb-4" role="alert"><i class="bi bi-lock-fill mr-1" aria-hidden="true"></i>' +
               "<strong>Solo lectura.</strong> " + esc(mensaje) + "</div>";
    }

    // ───────────────────────── Banco ─────────────────────────

    function cargarBanco() {
        return $.getJSON(urls.banco).done(function (res) {
            banco = (res && res.data) || [];
            categorias = (res && res.categorias) || [];
            config = (res && res.config) || config;
            puedeEditar = !!(res && res.puedeEditar);
            $(".cb-max-texto").text(config.MaxCodigos);
            pintarAdminBanco();
            bancoListo.resolve();
        }).fail(function () { bancoListo.resolve(); });
    }

    function pintarAdminBanco() {
        $("#cb-admin").prop("hidden", !puedeEditar);
        $("#cb-nuevo").prop("hidden", !puedeEditar);
        $("#cb-solo-lectura").prop("hidden", puedeEditar);
        $("#cb-max").val(config.MaxCodigos);

        var $cat = $("#cb-cat"), actual = $cat.val();
        $cat.find("option:not(:first)").remove();
        var $mb = $("#mb-cat").empty();
        var $lista = $("#cb-categorias").empty();
        $.each(categorias, function (_, c) {
            $cat.append('<option value="' + c.Cca_Id + '">' + esc(c.Cca_Nombre) + "</option>");
            $mb.append('<option value="' + c.Cca_Id + '">' + esc(c.Cca_Nombre) + "</option>");
            $lista.append(
                '<li class="list-group-item d-flex align-items-center justify-content-between">' +
                '<span>' + esc(c.Cca_Nombre) + ' <span class="text-muted small">(' + c.Codigos + (c.Codigos === 1 ? " comentario" : " comentarios") + ")</span></span>" +
                '<span class="text-nowrap">' +
                '<button type="button" class="btn btn-sm btn-outline-primary mr-1 cb-cat-editar" data-id="' + c.Cca_Id + '">Editar</button>' +
                '<button type="button" class="btn btn-sm btn-outline-danger cb-cat-borrar" data-id="' + c.Cca_Id + '"' +
                (c.Codigos > 0 ? ' disabled title="Tiene comentarios"' : "") + ">Borrar</button></span></li>");
        });
        if (!categorias.length) $lista.append('<li class="list-group-item text-muted">Todavía no hay categorías.</li>');
        $cat.val(actual);
    }

    function crearTablaBanco() {
        if (tablaBanco || !window.GcTabla) return;
        var columnas = [
            { title: "Código", field: "Cbo_Codigo", width: 100,
              formatter: function (c) { return '<span class="badge outline-badge-primary">' + esc(c.getValue()) + "</span>"; } },
            { title: "Comentario", field: "Cbo_Texto", minWidth: 260, widthGrow: 3, cssClass: "cb-celda-texto" },
            { title: "Categoría", field: "Cca_Nombre", minWidth: 130 }
        ];
        if (puedeEditar) {
            columnas.push({ title: "Estado", field: "EstadoTexto", width: 110,
                mutator: function (v, d) { return d.Cbo_EsActivo ? "Activo" : "Inactivo"; },
                formatter: function (c) {
                    return c.getData().Cbo_EsActivo ? '<span class="badge outline-badge-success">Activo</span>' : '<span class="badge outline-badge-dark">Inactivo</span>';
                } });
            columnas.push({ title: "Usos", field: "Usos", hozAlign: "center", width: 80 });
            columnas.push({ title: "Acciones", field: "Acciones", headerSort: false, download: false, width: 170,
                formatter: function (c) {
                    var d = c.getData();
                    return '<button type="button" class="btn btn-sm btn-outline-primary mr-1 cb-editar" data-id="' + d.Cbo_Id + '">Editar</button>' +
                           '<button type="button" class="btn btn-sm btn-outline-danger cb-borrar" data-id="' + d.Cbo_Id + '"' +
                           (d.Usos > 0 ? ' disabled title="Ya se usó en boletines: desactívelo en lugar de borrarlo"' : "") + ">Borrar</button>";
                } });
        }
        tablaBanco = GcTabla.crear({
            elemento: "#cb-tabla", nombre: "banco-comentarios", url: urls.banco,
            archivo: "banco-de-comentarios", tituloPdf: "Banco de comentarios del boletín",
            buscarEn: ["Cbo_Codigo", "Cbo_Texto", "Cca_Nombre"],
            filtroExtra: function (d) { return !$("#cb-cat").val() || String(d.Cca_Id) === String($("#cb-cat").val()); },
            columnas: columnas
        });
    }

    function recargarBanco() {
        cargarBanco().done(function () { if (tablaBanco) tablaBanco.recargar(); });
    }

    function post(url, datos, alTerminar) {
        $.post(url, datos).done(function (r) {
            if (r && r.success) alTerminar(r);
            else toastr.error((r && r.message) || "No se pudo guardar.");
        }).fail(function (x) {
            toastr.error(x.status === 403 || x.status === 302 ? "Su perfil no permite hacer este cambio." : "No se pudo conectar. Intente de nuevo.");
        });
    }

    function initBanco() {
        $("#cb-cat").on("change", function () { if (tablaBanco) tablaBanco.filtrar(); });

        $("#cb-nuevo").on("click", function () {
            $("#mb-titulo").text("Nuevo comentario");
            $("#mb-id").val("");
            $("#mb-codigo").val("");
            $("#mb-texto").val("").trigger("input");
            $("#mb-cat").val($("#cb-cat").val() || (categorias[0] && categorias[0].Cca_Id));
            $("#mb-activo").prop("checked", true);
            $("#modal-banco").modal("show");
        });
        $(document).on("click", ".cb-editar", function () {
            var d = banco.filter(function (b) { return String(b.Cbo_Id) === String($(this).data("id")); }, this)[0];
            if (!d) return;
            $("#mb-titulo").text("Editar comentario " + d.Cbo_Codigo);
            $("#mb-id").val(d.Cbo_Id);
            $("#mb-codigo").val(d.Cbo_Codigo);
            $("#mb-texto").val(d.Cbo_Texto).trigger("input");
            $("#mb-cat").val(d.Cca_Id);
            $("#mb-activo").prop("checked", !!d.Cbo_EsActivo);
            $("#modal-banco").modal("show");
        });
        $("#mb-texto").on("input", function () { $("#mb-largo").text($(this).val().length); });
        $("#mb-form").on("submit", function (e) {
            e.preventDefault();
            var codigo = $.trim($("#mb-codigo").val()).toUpperCase(), texto = $.trim($("#mb-texto").val());
            if (!/^[A-Z0-9]{1,10}$/.test(codigo)) { toastr.warning("El código debe tener de 1 a 10 letras o números, sin espacios (ej. D1)."); return; }
            if (texto.length < 3) { toastr.warning("Escriba el texto del comentario."); return; }
            if (!$("#mb-cat").val()) { toastr.warning("Primero cree una categoría."); return; }
            post(urls.bancoGuardar, {
                Cbo_Id: $("#mb-id").val() || null, Cca_Id: $("#mb-cat").val(), Codigo: codigo, Texto: texto,
                EsActivo: $("#mb-activo").is(":checked")
            }, function () {
                $("#modal-banco").modal("hide");
                toastr.success("Comentario del banco guardado.");
                recargarBanco();
            });
        });
        $(document).on("click", ".cb-borrar", function () {
            var d = banco.filter(function (b) { return String(b.Cbo_Id) === String($(this).data("id")); }, this)[0];
            if (!d || !confirm("¿Borrar el comentario " + d.Cbo_Codigo + " del banco?")) return;
            post(urls.bancoEliminar, { Cbo_Id: d.Cbo_Id }, function () { toastr.success("Comentario borrado del banco."); recargarBanco(); });
        });

        $("#cb-max-guardar").on("click", function () {
            var n = parseInt($("#cb-max").val(), 10);
            if (isNaN(n) || n < 0 || n > 6) { toastr.warning("La cantidad debe estar entre 0 y 6."); return; }
            post(urls.configGuardar, { MaxCodigos: n }, function () { toastr.success("Cantidad guardada."); recargarBanco(); });
        });

        $("#cb-nueva-cat").on("click", function () {
            $("#mk-titulo").text("Nueva categoría");
            $("#mk-id").val("");
            $("#mk-nombre").val("");
            $("#mk-orden").val(categorias.length + 1);
            $("#modal-categoria").modal("show");
        });
        $(document).on("click", ".cb-cat-editar", function () {
            var c = categorias.filter(function (x) { return String(x.Cca_Id) === String($(this).data("id")); }, this)[0];
            if (!c) return;
            $("#mk-titulo").text("Editar categoría");
            $("#mk-id").val(c.Cca_Id);
            $("#mk-nombre").val(c.Cca_Nombre);
            $("#mk-orden").val(c.Cca_Orden);
            $("#modal-categoria").modal("show");
        });
        $("#mk-form").on("submit", function (e) {
            e.preventDefault();
            var nombre = $.trim($("#mk-nombre").val());
            if (nombre.length < 3) { toastr.warning("El nombre debe tener al menos 3 letras."); return; }
            post(urls.catGuardar, { Cca_Id: $("#mk-id").val() || null, Nombre: nombre, Orden: parseInt($("#mk-orden").val(), 10) || 0 }, function () {
                $("#modal-categoria").modal("hide");
                toastr.success("Categoría guardada.");
                recargarBanco();
            });
        });
        $(document).on("click", ".cb-cat-borrar", function () {
            var c = categorias.filter(function (x) { return String(x.Cca_Id) === String($(this).data("id")); }, this)[0];
            if (!c || !confirm("¿Borrar la categoría " + c.Cca_Nombre + "?")) return;
            post(urls.catEliminar, { Cca_Id: c.Cca_Id }, function () { toastr.success("Categoría borrada."); recargarBanco(); });
        });

        // La tabla se crea al abrir la pestaña (Tabulator no mide bien dentro de un panel oculto).
        $("#nb-tabs .nav-link[data-tab=banco]").on("click", function () {
            bancoListo.done(function () { setTimeout(crearTablaBanco, 0); });
        });
    }

    // ───────────────────────── Resumen en la tabla ─────────────────────────

    function resumenHtml(modo, f) {
        var lista = codigos(f.Codigos), lote = lotes[modo], html = "";
        if (lista.length || f.Cbl_Texto) {
            html += '<div class="nc-resumen">';
            $.each(lista, function (_, k) {
                html += '<span class="badge outline-badge-primary mr-1" title="' + esc(k.Texto) + '">' + esc(k.Codigo) + "</span>";
            });
            if (f.Cbl_Texto) html += '<span class="nc-texto" title="' + esc(f.Cbl_Texto) + '">' + esc(f.Cbl_Texto) + "</span>";
            html += "</div>";
        }
        var tiene = !!(lista.length || f.Cbl_Texto);
        var etiqueta = lote.cerrado ? "Ver" : (tiene ? "Editar" : "Escribir");
        if (lote.cerrado && !tiene) return '<span class="text-muted small">Sin comentario</span>';
        return '<div class="d-flex align-items-center nc-celda">' +
               '<button type="button" class="btn btn-sm ' + (tiene ? "btn-outline-primary" : "btn-outline-secondary") + ' nc-abrir mr-2" data-modo="' + modo + '" data-alu="' + f.Alu_Id + '">' +
               '<i class="bi bi-chat-square-text mr-1" aria-hidden="true"></i>' + etiqueta + "</button>" + html + "</div>";
    }

    function pintarCelda(modo, aluId) {
        var f = lotes[modo].filas[aluId];
        if (!f) return;
        if (modo === "materia") $('#tbody-notas td.nb-comentario[data-alu="' + aluId + '"]').html(resumenHtml(modo, f));
        else $('#cg-tbody td.cg-comentario[data-alu="' + aluId + '"]').html(resumenHtml(modo, f));
    }

    function revisarCierre(lote, anio, sem, par, alTerminar) {
        lote.cerrado = false; lote.mensaje = "";
        $.getJSON(urls.periodo, { anio: anio, semId: sem, pacId: par }).done(function (r) {
            lote.cerrado = !!(r && r.cerrado);
            lote.mensaje = (r && r.mensaje) || "";
        }).always(alTerminar);
    }

    // ───────────────────────── Captura: materia (cuaderno) ─────────────────────────

    function initMateria() {
        $(document).on("cuaderno:limpiar", function () { lotes.materia.ctx = null; lotes.materia.filas = {}; lotes.materia.orden = []; });

        $(document).on("cuaderno:filas", function (_, ctx) {
            var lote = lotes.materia;
            lote.ctx = {
                Hor_Id: ctx.Hor_Id, Par_Id: ctx.Par_Id, Anio: ctx.Anio, Sem_Id: ctx.Sem_Id,
                titulo: textoOpcion("#f-hor").replace(/\s*\(.*\)\s*$/, ""),
                periodo: ordinal(textoOpcion("#f-par")) + " parcial · " + ordinal(textoOpcion("#f-sem")) + " semestre"
            };
            var pedido = lote.ctx;
            $("#tbody-notas td.nb-comentario").html('<span class="text-muted small">Cargando…</span>');
            revisarCierre(lote, ctx.Anio, ctx.Sem_Id, ctx.Par_Id, function () {
                $.getJSON(urls.materia, { Hor_Id: ctx.Hor_Id, Par_Id: ctx.Par_Id }).done(function (data) {
                    if (lote.ctx !== pedido) return;
                    if (data && data.success === false) {
                        $("#tbody-notas td.nb-comentario").html('<span class="text-muted small">' + esc(data.message) + "</span>");
                        return;
                    }
                    lote.filas = {}; lote.orden = [];
                    $.each(data || [], function (_, f) { lote.filas[f.Alu_Id] = f; lote.orden.push(f.Alu_Id); });
                    $.each(lote.orden, function (_, id) { pintarCelda("materia", id); });
                }).fail(function () {
                    $("#tbody-notas td.nb-comentario").html('<span class="text-muted small">No se pudieron cargar los comentarios.</span>');
                });
            });
        });
    }

    // ───────────────────────── Captura: comentario general (guía) ─────────────────────────

    function initGeneral() {
        var $sea = $("#cg-sea"), $sem = $("#cg-sem"), $par = $("#cg-par");

        $.getJSON(urls.secciones).done(function (res) {
            secciones = (res && res.data) || [];
            if (!secciones.length) return;   // no es guía de ninguna sección: la pestaña queda oculta
            $("#nb-tab-guia").removeAttr("hidden");
            $.each(secciones, function (_, s) {
                $sea.append('<option value="' + s.Sea_Id + '">' + esc(s.Seccion) + " (" + s.Alumnos + (s.Alumnos === 1 ? " alumno" : " alumnos") + ")</option>");
            });
            if (secciones.length === 1) $sea.val(secciones[0].Sea_Id).trigger("change");
        });

        // Semestres y parciales: los mismos del cuaderno (se copian cuando notasadm.js los carga).
        $(document).on("cuaderno:listo", function () {
            $sem.find("option:not(:first)").remove();
            $("#f-sem option").each(function () { if (this.value) $sem.append($(this).clone().text(ordinal($(this).text()))); });
            $par.find("option:not(:first)").remove();
            $("#f-par option").each(function () { if (this.value) $par.append($(this).clone().text(ordinal($(this).text()))); });
        });

        function limpiar() {
            lotes.general.ctx = null; lotes.general.filas = {}; lotes.general.orden = [];
            $("#cg-panel").attr("hidden", true);
            $("#cg-tbody").empty();
            $("#cg-aviso-cierre").attr("hidden", true).empty();
        }

        // Cascada: sección → semestre → parcial.
        $sea.on("change", function () {
            var s = secciones.filter(function (x) { return String(x.Sea_Id) === String($sea.val()); })[0];
            $("#cg-guia").text(s ? (s.Guia ? "Docente guía: " + s.Guia + "." : "Esta sección todavía no tiene docente guía asignado.") : "");
            $sem.prop("disabled", !$sea.val());
            if (!$sea.val()) { $sem.val(""); $par.val("").prop("disabled", true); }
            limpiar();
        });
        $sem.on("change", function () {
            $par.prop("disabled", !$sem.val());
            if (!$sem.val()) $par.val("");
            limpiar();
        });
        $par.on("change", limpiar);

        $("#cg-cargar").on("click", function () {
            var sea = $sea.val(), sem = $sem.val(), par = $par.val();
            if (!sea || !sem || !par) { toastr.warning("Seleccione la sección, el semestre y el parcial."); return; }
            var s = secciones.filter(function (x) { return String(x.Sea_Id) === String(sea); })[0];
            var lote = lotes.general;
            lote.ctx = { Sea_Id: sea, Sem_Id: sem, Par_Id: par, Anio: s ? s.Anio : new Date().getFullYear(),
                         titulo: "Comentario general · " + textoOpcion("#cg-sea").replace(/\s*\(.*\)\s*$/, ""),
                         periodo: textoOpcion("#cg-par") + " parcial · " + textoOpcion("#cg-sem") + " semestre" };
            var pedido = lote.ctx;
            revisarCierre(lote, lote.ctx.Anio, sem, par, function () {
                if (lote.ctx !== pedido) return;
                var $aviso = $("#cg-aviso-cierre");
                if (lote.cerrado) $aviso.html(avisoCierre(lote.mensaje)).removeAttr("hidden"); else $aviso.attr("hidden", true).empty();
                $.getJSON(urls.general, { Sea_Id: sea, Sem_Id: sem, Par_Id: par }).done(function (data) {
                    if (lote.ctx !== pedido) return;
                    var $tb = $("#cg-tbody").empty();
                    $("#cg-panel").removeAttr("hidden");
                    if (data && data.success === false) {
                        $tb.append('<tr><td colspan="2" class="text-center text-muted">' + esc(data.message) + "</td></tr>");
                        return;
                    }
                    lote.filas = {}; lote.orden = [];
                    if (!data || !data.length) {
                        $tb.append('<tr><td colspan="2" class="text-center text-muted">No hay alumnos matriculados en esta sección.</td></tr>');
                        return;
                    }
                    $.each(data, function (_, f) {
                        lote.filas[f.Alu_Id] = f; lote.orden.push(f.Alu_Id);
                        $tb.append("<tr><td>" + esc(f.Alu_NombreCompleto) + '</td><td class="cg-comentario" data-alu="' + f.Alu_Id + '"></td></tr>');
                        pintarCelda("general", f.Alu_Id);
                    });
                }).fail(function () { toastr.error("No se pudo cargar la lista de alumnos."); });
            });
        });
    }

    // ───────────────────────── Ventana del comentario ─────────────────────────

    function pintarElegidos() {
        var max = config.MaxCodigos, n = edicion.elegidos.length, soloLectura = lotes[edicion.modo].cerrado;
        var $e = $("#mc-elegidos").empty();
        if (!n) $e.append('<span class="text-muted small">' + (max > 0 ? "Ninguno elegido." : "El banco está apagado: solo comentario libre.") + "</span>");
        $.each(edicion.elegidos, function (_, k) {
            $e.append('<span class="mc-chip"><span class="badge outline-badge-primary mr-1">' + esc(k.Codigo) + "</span>" + esc(k.Texto) +
                      (soloLectura ? "" : '<button type="button" class="close ml-2 mc-quitar-codigo" data-id="' + k.Id + '" aria-label="Quitar ' + esc(k.Codigo) + '"><span aria-hidden="true">&times;</span></button>') +
                      "</span>");
        });
        $("#mc-contador").text(max > 0 ? n + " de " + max : "");
        pintarBancoModal();
    }

    function pintarBancoModal() {
        var max = config.MaxCodigos, soloLectura = lotes[edicion.modo].cerrado;
        $("#mc-zona-banco").prop("hidden", soloLectura || max === 0);
        if (soloLectura || max === 0) return;
        var q = $.trim($("#mc-buscar").val()).toLowerCase(), lleno = edicion.elegidos.length >= max;
        var ids = {}; $.each(edicion.elegidos, function (_, k) { ids[k.Id] = true; });
        var html = "", cat = null;
        $.each(banco, function (_, b) {
            if (!b.Cbo_EsActivo) return;
            if (q && (b.Cbo_Codigo + " " + b.Cbo_Texto + " " + b.Cca_Nombre).toLowerCase().indexOf(q) < 0) return;
            if (b.Cca_Id !== cat) { cat = b.Cca_Id; html += '<div class="mc-categoria">' + esc(b.Cca_Nombre) + "</div>"; }
            var marcado = !!ids[b.Cbo_Id];
            html += '<div class="custom-control custom-checkbox mc-opcion">' +
                    '<input type="checkbox" class="custom-control-input mc-codigo" id="mc-c-' + b.Cbo_Id + '" value="' + b.Cbo_Id + '"' +
                    (marcado ? " checked" : "") + (!marcado && lleno ? " disabled" : "") + ">" +
                    '<label class="custom-control-label" for="mc-c-' + b.Cbo_Id + '"><span class="badge outline-badge-primary mr-1">' + esc(b.Cbo_Codigo) + "</span>" + esc(b.Cbo_Texto) + "</label></div>";
        });
        $("#mc-banco").html(html || '<p class="text-muted small mb-0">' + (banco.length ? "Nada coincide con la búsqueda." : "El banco de comentarios está vacío.") + "</p>");
    }

    function abrir(modo, aluId) {
        var lote = lotes[modo], f = lote.filas[aluId];
        if (!f || !lote.ctx) return;
        edicion = { modo: modo, aluId: aluId, elegidos: codigos(f.Codigos).slice() };
        $("#mc-titulo").text(f.Alu_NombreCompleto);
        $("#mc-subtitulo").text(lote.ctx.titulo + " · " + lote.ctx.periodo);
        $("#mc-texto").val(f.Cbl_Texto || "").prop("disabled", lote.cerrado).trigger("input");
        $("#mc-buscar").val("");
        $("#mc-aviso").html(lote.cerrado ? avisoCierre(lote.mensaje).replace("mb-4", "mb-3") : "").prop("hidden", !lote.cerrado);
        var tiene = !!(edicion.elegidos.length || f.Cbl_Texto);
        $("#mc-guardar, #mc-siguiente").prop("hidden", lote.cerrado);
        $("#mc-quitar").prop("hidden", lote.cerrado || !tiene);
        var pos = lote.orden.indexOf(aluId);
        $("#mc-siguiente").prop("disabled", pos < 0 || pos >= lote.orden.length - 1);
        bancoListo.done(pintarElegidos);
        $("#modal-comentario").modal("show");
    }

    function guardar(quitar, seguir) {
        if (!edicion) return;
        var lote = lotes[edicion.modo], ctx = lote.ctx, aluId = edicion.aluId;
        if (lote.cerrado) { toastr.warning(lote.mensaje); return; }
        var texto = quitar ? "" : $.trim($("#mc-texto").val());
        if (texto.length > 250) { toastr.warning("El comentario libre admite hasta 250 letras."); return; }
        var elegidos = quitar ? [] : edicion.elegidos.slice();
        var datos = {
            Alu_Id: aluId, Par_Id: ctx.Par_Id, Anio: ctx.Anio, Sem_Id: ctx.Sem_Id,
            Codigos: $.map(elegidos, function (k) { return k.Id; }).join(","), Texto: texto
        };
        if (edicion.modo === "materia") datos.Hor_Id = ctx.Hor_Id; else datos.Sea_Id = ctx.Sea_Id;
        var $btns = $("#mc-guardar, #mc-siguiente, #mc-quitar").prop("disabled", true);
        $.post(urls.guardar, datos).done(function (r) {
            if (!r || !r.success) {
                toastr.error((r && r.message) || "No se pudo guardar el comentario.");
                if (r && r.cerrado) { lote.cerrado = true; lote.mensaje = r.message; abrir(edicion.modo, aluId); $.each(lote.orden, function (_, id) { pintarCelda(edicion.modo, id); }); }
                return;
            }
            var f = lote.filas[aluId];
            f.Codigos = elegidos;
            f.Cbl_Texto = texto || null;
            pintarCelda(edicion.modo, aluId);
            toastr.success(r.estado === "quitado" ? "Comentario quitado." : "Comentario guardado.");
            var pos = lote.orden.indexOf(aluId);
            if (seguir && pos >= 0 && pos < lote.orden.length - 1) abrir(edicion.modo, lote.orden[pos + 1]);
            else $("#modal-comentario").modal("hide");
        }).fail(function () {
            toastr.error("No se pudo guardar el comentario. Intente de nuevo.");
        }).always(function () {
            $btns.prop("disabled", false);
            if (edicion) {
                var p = lote.orden.indexOf(edicion.aluId);
                $("#mc-siguiente").prop("disabled", p < 0 || p >= lote.orden.length - 1);
            }
        });
    }

    function initModal() {
        $(document).on("click", ".nc-abrir", function () { abrir($(this).data("modo"), $(this).data("alu")); });
        $("#mc-buscar").on("input", pintarBancoModal);
        $("#mc-texto").on("input", function () { $("#mc-largo").text($(this).val().length); });
        $(document).on("change", ".mc-codigo", function () {
            var id = parseInt(this.value, 10);
            if (this.checked) {
                if (edicion.elegidos.length >= config.MaxCodigos) { this.checked = false; return; }
                var b = banco.filter(function (x) { return x.Cbo_Id === id; })[0];
                if (b) edicion.elegidos.push({ Id: b.Cbo_Id, Codigo: b.Cbo_Codigo, Texto: b.Cbo_Texto });
            } else {
                edicion.elegidos = edicion.elegidos.filter(function (k) { return k.Id !== id; });
            }
            pintarElegidos();
        });
        $(document).on("click", ".mc-quitar-codigo", function () {
            var id = parseInt($(this).data("id"), 10);
            edicion.elegidos = edicion.elegidos.filter(function (k) { return k.Id !== id; });
            pintarElegidos();
        });
        $("#mc-guardar").on("click", function () { guardar(false, false); });
        $("#mc-siguiente").on("click", function () { guardar(false, true); });
        $("#mc-quitar").on("click", function () {
            if (confirm("¿Quitar el comentario de este alumno en este parcial?")) guardar(true, false);
        });
    }

    function init(cfg) {
        urls = {
            banco: cfg.urlBanco, materia: cfg.urlMateria, secciones: cfg.urlSecciones, general: cfg.urlGeneral,
            periodo: cfg.urlPeriodo, guardar: cfg.urlGuardar, bancoGuardar: cfg.urlBancoGuardar,
            bancoEliminar: cfg.urlBancoEliminar, catGuardar: cfg.urlCatGuardar, catEliminar: cfg.urlCatEliminar,
            configGuardar: cfg.urlConfigGuardar
        };
        cargarBanco();
        initBanco();
        initMateria();
        initGeneral();
        initModal();
    }

    return { init: init };
}());
