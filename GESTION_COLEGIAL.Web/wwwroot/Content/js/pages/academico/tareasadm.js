/* Tareas y entregas: panel de tareas del docente, crear la misma tarea en varios grupos, adjuntos,
   entregas por alumno (entregada / tarde / sin entregar con fecha y nota) y pasar la nota al cuaderno.
   Todo lo valida de nuevo el servidor; el docente solo recibe sus propios grupos. */
(function ($) {
    "use strict";
    var $app = $("#tar-app");
    if (!$app.length) return;

    var URL = {
        grupos: $app.data("url-grupos"), panel: $app.data("url-panel"), entregas: $app.data("url-entregas"),
        crear: $app.data("url-crear"), editar: $app.data("url-editar"), quitar: $app.data("url-quitar"),
        guardarEntregas: $app.data("url-guardar-entregas"), copiarAdjuntos: $app.data("url-copiar-adjuntos"),
        parciales: $app.data("url-parciales"), cuaderno: $app.data("url-cuaderno"),
        guardarActividad: $app.data("url-guardar-actividad"), guardarPuntos: $app.data("url-guardar-puntos"),
        pantallaCuaderno: $app.data("url-cuaderno-pantalla")
    };
    var HOY = String($app.data("hoy"));
    var VER_TODAS = String($app.data("ver-todas")) === "1";

    var grupos = [], anio = null, tabla = null, copiarIds = [];
    var ent = null;   // entregas abiertas: { tarea, alumnos[], original{} }

    // ───────────── Utilidades ─────────────
    function esc(t) { return $("<div>").text(t == null ? "" : String(t)).html(); }
    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }
    function enviar(url, datos) {
        return $.ajax({
            url: url, type: "POST", contentType: "application/json; charset=utf-8",
            data: JSON.stringify(datos), headers: { RequestVerificationToken: token() }, dataType: "json"
        });
    }
    function avisar(tipo, texto) { if (window.toastr) window.toastr[tipo](texto); else window.alert(texto); }
    function mensajeError(xhr) {
        try { var j = JSON.parse(xhr.responseText); if (j && j.message) return j.message; } catch (e) { }
        return "No se pudo completar la acción. Intente de nuevo.";
    }
    function mostrarError($p, texto) {
        if (!texto) { $p.attr("hidden", true).text(""); return; }
        $p.text(texto).removeAttr("hidden");
    }
    function fechaCorta(iso) {
        if (!iso) return "—";
        var p = String(iso).substring(0, 10).split("-");
        return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : iso;
    }
    function sumarDia(iso, n) {
        var p = iso.split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
        return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2);
    }
    function textoGrupo(g) { return g.Materia + " · " + g.Grado + " " + g.Seccion + (VER_TODAS && g.Docente ? " — " + g.Docente : ""); }

    // ───────────── Grupos y filtros ─────────────
    function cargarGrupos(anioPedido) {
        var q = anioPedido ? "?anio=" + anioPedido : "";
        return $.getJSON(URL.grupos + q).done(function (r) {
            r = r || {};
            anio = r.Anio || anioPedido || new Date().getFullYear();
            grupos = r.Grupos || [];
            var anios = (r.Anios || []).map(function (a) { return a.Anio; });
            if (anios.indexOf(anio) < 0) anios.unshift(anio);
            $("#tar-anio").html(anios.map(function (a) { return '<option value="' + a + '"' + (a === anio ? " selected" : "") + ">" + a + "</option>"; }).join(""));
            var $g = $("#tar-grupo").empty().append('<option value="">' + (VER_TODAS ? "Todos los grupos" : "Todos mis grupos") + "</option>");
            grupos.forEach(function (g) { $g.append('<option value="' + g.Hor_Id + '">' + esc(textoGrupo(g)) + "</option>"); });
            $("#tar-nueva").prop("disabled", grupos.length === 0);
        });
    }

    function urlTabla() {
        var q = "?anio=" + (anio || "");
        var h = $("#tar-grupo").val();
        if (h) q += "&horId=" + h;
        return URL.panel + q;
    }

    function indicadores(filas) {
        var activas = 0, vencidas = 0, proximas = 0, tope = sumarDia(HOY, 7);
        (filas || []).forEach(function (t) {
            if (t.Tar_Estado === "Activa") {
                activas++;
                var f = String(t.Tar_FechaEntrega).substring(0, 10);
                if (f >= HOY && f <= tope) proximas++;
            }
            if (t.Vencida) vencidas++;
        });
        $("#tar-kpi-activas").text(activas); $("#tar-kpi-vencidas").text(vencidas); $("#tar-kpi-proximas").text(proximas);
    }
    function contar() { if (tabla) setTimeout(function () { $("#tar-total").text(tabla.tabla.getData("active").length); }, 0); }

    // ───────────── Tabla de tareas ─────────────
    function celda(html) { return '<div class="py-1">' + html + "</div>"; }

    function crearTabla() {
        tabla = GcTabla.crear({
            elemento: "#tabla-tareas", nombre: "tareas", url: urlTabla(), archivo: "tareas", tituloPdf: "Tareas y entregas",
            buscador: "#tar-buscar", buscarEn: ["Tar_Titulo", "Materia", "Grado", "Seccion", "Docente"],
            vacio: "No hay tareas con estos filtros. Use «Nueva tarea» para crear la primera.",
            filtroExtra: function (t) { return !$("#tar-solo-pendientes").is(":checked") || (t.Sin > 0 && t.Tar_Estado === "Activa"); },
            alCargar: function (filas) { indicadores(filas); tabla && tabla.filtrar(); contar(); },
            columnas: [
                { title: "Tarea", field: "Tar_Titulo", minWidth: 200, formatter: function (c) {
                    var d = c.getData();
                    return celda('<span class="tar-titulo">' + esc(d.Tar_Titulo) + "</span>" +
                        (d.Adjuntos > 0 ? ' <i class="bi bi-paperclip" title="' + d.Adjuntos + ' archivo(s) adjunto(s)"></i>' : "") +
                        (d.Tar_Descripcion ? '<span class="tar-sub text-truncate" style="max-width:340px">' + esc(d.Tar_Descripcion) + "</span>" : ""));
                } },
                { title: "Grupo", field: "Materia", minWidth: 180, formatter: function (c) {
                    var d = c.getData();
                    return celda(esc(d.Materia) + '<span class="tar-sub">' + esc(d.Grado + " " + d.Seccion) + (VER_TODAS && d.Docente ? " · " + esc(d.Docente) : "") + "</span>");
                } },
                { title: "Entrega", field: "Tar_FechaEntrega", width: 130, formatter: function (c) {
                    var d = c.getData();
                    return celda(fechaCorta(d.Tar_FechaEntrega) +
                        (d.Vencida ? '<span class="tar-sub"><span class="badge badge-danger">Vencida con pendientes</span></span>' : ""));
                } },
                { title: "Punteo", field: "Tar_Punteo", hozAlign: "right", width: 90 },
                { title: "Entregas", field: "Entregadas", minWidth: 170, formatter: function (c) {
                    var d = c.getData(), hechas = d.Entregadas + d.Tarde;
                    return celda("<strong>" + hechas + "</strong> de " + d.Alumnos +
                        '<span class="tar-sub">' +
                        (d.Tarde > 0 ? '<span class="badge badge-warning mr-1">' + d.Tarde + " tarde</span>" : "") +
                        (d.Sin > 0 ? '<span class="badge outline-badge-secondary">' + d.Sin + " sin entregar</span>" : '<span class="badge badge-success">Completo</span>') +
                        (d.Calificadas > 0 ? ' · ' + d.Calificadas + " con nota" : "") + "</span>");
                } },
                { title: "Estado", field: "Tar_Estado", width: 100, formatter: function (c) {
                    return celda(c.getValue() === "Cerrada" ? '<span class="badge badge-secondary">Cerrada</span>' : '<span class="badge badge-success">Activa</span>');
                } },
                { title: "Acciones", field: "Acciones", headerSort: false, download: false, minWidth: 230, formatter: function (c) {
                    var d = c.getData();
                    return celda(
                        '<button type="button" class="btn btn-sm btn-primary mr-1" data-entregas="' + d.Tar_Id + '"><i class="bi bi-ui-checks mr-1"></i>Entregas</button>' +
                        '<button type="button" class="btn btn-sm btn-outline-primary mr-1" data-editar="' + d.Tar_Id + '" aria-label="Editar tarea"><i class="bi bi-pencil"></i></button>' +
                        '<button type="button" class="btn btn-sm btn-outline-danger" data-quitar="' + d.Tar_Id + '" aria-label="Quitar tarea"><i class="bi bi-trash"></i></button>');
                } }
            ]
        });
        tabla.tabla.on("dataFiltered", function (f, filas) { $("#tar-total").text(filas.length); });
    }
    function recargarTabla() {
        if (!tabla) crearTabla(); else tabla.tabla.setData(urlTabla());
    }
    function filaPorId(id) {
        var datos = tabla ? tabla.tabla.getData() : [];
        for (var i = 0; i < datos.length; i++) if (datos[i].Tar_Id === id) return datos[i];
        return null;
    }

    // ───────────── Crear / editar tarea ─────────────
    function pintarGrupos() {
        var q = ($("#tar-grupos-buscar").val() || "").toLowerCase().trim();
        var marcados = {};
        $("#tar-grupos-lista input:checked").each(function () { marcados[this.value] = true; });
        var html = grupos.filter(function (g) { return !q || textoGrupo(g).toLowerCase().indexOf(q) >= 0; }).map(function (g) {
            return '<div class="custom-control custom-checkbox tar-grupo-fila">' +
                '<input type="checkbox" class="custom-control-input" id="tg-' + g.Hor_Id + '" value="' + g.Hor_Id + '"' + (marcados[g.Hor_Id] ? " checked" : "") + ">" +
                '<label class="custom-control-label" for="tg-' + g.Hor_Id + '">' + esc(g.Materia) + ' <span class="tar-sub">' + esc(g.Grado + " " + g.Seccion + " · " + g.Alumnos + " alumnos" + (VER_TODAS && g.Docente ? " · " + g.Docente : "")) + "</span></label></div>";
        }).join("");
        $("#tar-grupos-lista").html(html || '<div class="p-3 text-muted small">No hay grupos que coincidan.</div>');
        contarMarcados();
    }
    function contarMarcados() { $("#tar-grupos-marcados").text($("#tar-grupos-lista input:checked").length); }

    function abrirNueva() {
        $("#tar-modal-titulo").text("Nueva tarea");
        $("#tar-form")[0].reset();
        $("#tar-id").val(0);
        $("#tar-punteo").val(100);
        $("#tar-aviso-creada").attr("hidden", true);
        $("#tar-estado-caja, #tar-grupo-fijo, #tar-adjuntos-caja, #tar-copiar-caja").attr("hidden", true);
        $("#tar-grupos-caja").removeAttr("hidden");
        $("#tar-guardar").text("Crear tarea").prop("disabled", false);
        $("#tar-cancelar").text("Cancelar");
        copiarIds = [];
        mostrarError($("#tar-error"), null);
        $("#tar-grupos-buscar").val("");
        pintarGrupos();
        var h = $("#tar-grupo").val();
        if (h) { $("#tg-" + h).prop("checked", true); contarMarcados(); }
        $("#tar-modal").modal("show");
    }

    function modoEdicion(t, textoFijo) {
        $("#tar-modal-titulo").text("Editar tarea");
        $("#tar-id").val(t.Tar_Id);
        $("#tar-titulo").val(t.Tar_Titulo);
        $("#tar-descripcion").val(t.Tar_Descripcion || "");
        $("#tar-fecha").val(String(t.Tar_FechaEntrega).substring(0, 10));
        $("#tar-punteo").val(t.Tar_Punteo);
        $("#tar-estado").val(t.Tar_Estado || "Activa");
        $("#tar-estado-caja").removeAttr("hidden");
        $("#tar-grupos-caja").attr("hidden", true);
        $("#tar-grupo-fijo-texto").text(textoFijo);
        $("#tar-grupo-fijo").removeAttr("hidden");
        $("#tar-adjuntos-caja").removeAttr("hidden");
        $("#tar-guardar").text("Guardar cambios").prop("disabled", false);
        $("#tar-cancelar").text("Cerrar");
        if (window.Adjuntos) Adjuntos.establecer("#adjuntos-tarea", t.Tar_Id);
    }

    function abrirEditar(id) {
        var t = filaPorId(id);
        if (!t) return;
        $("#tar-aviso-creada").attr("hidden", true);
        $("#tar-copiar-caja").attr("hidden", true);
        copiarIds = [];
        mostrarError($("#tar-error"), null);
        modoEdicion(t, t.Materia + " · " + t.Grado + " " + t.Seccion);
        $("#tar-modal").modal("show");
    }

    $("#tar-form").on("submit", function (e) {
        e.preventDefault();
        mostrarError($("#tar-error"), null);
        var id = parseInt($("#tar-id").val(), 10) || 0;
        var datos = {
            Tar_Titulo: $.trim($("#tar-titulo").val()), Tar_Descripcion: $.trim($("#tar-descripcion").val()),
            Tar_FechaEntrega: $("#tar-fecha").val(), Tar_Punteo: parseFloat($("#tar-punteo").val())
        };
        if (!datos.Tar_Titulo) return mostrarError($("#tar-error"), "Escriba el título de la tarea.");
        if (!datos.Tar_FechaEntrega) return mostrarError($("#tar-error"), "Indique la fecha de entrega.");
        if (!(datos.Tar_Punteo > 0 && datos.Tar_Punteo <= 1000)) return mostrarError($("#tar-error"), "El punteo máximo debe ser mayor que 0 y hasta 1000.");
        var $b = $("#tar-guardar").prop("disabled", true);

        if (id) {
            datos.Tar_Id = id; datos.Tar_Estado = $("#tar-estado").val();
            enviar(URL.editar, datos).done(function (r) {
                if (!r.success) { mostrarError($("#tar-error"), r.message); return; }
                avisar("success", r.message); recargarTabla();
            }).fail(function (x) { mostrarError($("#tar-error"), mensajeError(x)); }).always(function () { $b.prop("disabled", false); });
            return;
        }

        datos.Hor_Ids = $("#tar-grupos-lista input:checked").map(function () { return parseInt(this.value, 10); }).get();
        if (!datos.Hor_Ids.length) { $b.prop("disabled", false); return mostrarError($("#tar-error"), "Elija al menos un grupo."); }
        enviar(URL.crear, datos).done(function (r) {
            if (!r.success) { mostrarError($("#tar-error"), r.message); return; }
            var tareas = (r.datos && r.datos.Tareas) || [];
            recargarTabla();
            if (!tareas.length) { $("#tar-modal").modal("hide"); return; }
            // La tarea ya existe: el mismo cuadro pasa a edición para poder adjuntar archivos.
            var primera = tareas[0];
            modoEdicion({ Tar_Id: primera.Tar_Id, Tar_Titulo: datos.Tar_Titulo, Tar_Descripcion: datos.Tar_Descripcion,
                          Tar_FechaEntrega: datos.Tar_FechaEntrega, Tar_Punteo: datos.Tar_Punteo, Tar_Estado: "Activa" },
                tareas.length > 1 ? tareas.length + " grupos (los archivos se adjuntan a la primera y se pueden copiar a las demás)" : textoGrupoDe(primera.Hor_Id));
            copiarIds = tareas.slice(1).map(function (t) { return t.Tar_Id; });
            $("#tar-copiar-n").text(copiarIds.length);
            $("#tar-copiar-caja").prop("hidden", copiarIds.length === 0);
            $("#tar-aviso-creada").removeAttr("hidden").text(r.message + " Si quiere, adjunte archivos ahora.");
            avisar("success", r.message);
        }).fail(function (x) { mostrarError($("#tar-error"), mensajeError(x)); }).always(function () { $b.prop("disabled", false); });
    });

    function textoGrupoDe(horId) {
        for (var i = 0; i < grupos.length; i++) if (grupos[i].Hor_Id === horId) return textoGrupo(grupos[i]);
        return "el grupo elegido";
    }

    $("#tar-copiar-adjuntos").on("click", function () {
        var origen = parseInt($("#tar-id").val(), 10) || 0;
        if (!origen || !copiarIds.length) return;
        var $b = $(this).prop("disabled", true);
        enviar(URL.copiarAdjuntos, { Origen: origen, Destinos: copiarIds })
            .done(function (r) { avisar(r.success ? "success" : "error", r.message); recargarTabla(); })
            .fail(function (x) { avisar("error", mensajeError(x)); })
            .always(function () { $b.prop("disabled", false); });
    });

    $("#tar-grupos-buscar").on("input", pintarGrupos);
    $("#tar-grupos-lista").on("change", "input", contarMarcados);
    $("#tar-grupos-todos").on("click", function () { $("#tar-grupos-lista input").prop("checked", true); contarMarcados(); });
    $("#tar-grupos-ninguno").on("click", function () { $("#tar-grupos-lista input").prop("checked", false); contarMarcados(); });
    $("#tar-nueva").on("click", abrirNueva);

    $("#tabla-tareas").on("click", "[data-editar]", function () { abrirEditar(+$(this).data("editar")); });
    $("#tabla-tareas").on("click", "[data-quitar]", function () {
        var id = +$(this).data("quitar"), t = filaPorId(id);
        if (!t || !window.confirm("¿Quitar la tarea «" + t.Tar_Titulo + "» de " + t.Materia + " " + t.Grado + " " + t.Seccion + "? Se pierden sus entregas.")) return;
        enviar(URL.quitar, { Tar_Id: id }).done(function (r) {
            avisar(r.success ? "success" : "error", r.message);
            if (r.success) recargarTabla();
        }).fail(function (x) { avisar("error", mensajeError(x)); });
    });
    $("#tabla-tareas").on("click", "[data-entregas]", function () { abrirEntregas(+$(this).data("entregas")); });

    // ───────────── Entregas por alumno ─────────────
    var ESTADOS = { entregada: "Entregada", tarde: "Entregó tarde", sin: "Sin entregar" };

    function opcionesEstado(sel) {
        return Object.keys(ESTADOS).map(function (k) { return '<option value="' + k + '"' + (k === sel ? " selected" : "") + ">" + ESTADOS[k] + "</option>"; }).join("");
    }

    function abrirEntregas(id) {
        ent = null;
        $("#ent-cuerpo").html('<tr><td colspan="5" class="text-center text-muted py-4">Cargando…</td></tr>');
        $("#ent-titulo").text("Entregas"); $("#ent-subtitulo").text(""); $("#ent-resumen").empty();
        $("#ent-filtro").val("");
        mostrarError($("#ent-error"), null);
        $("#ent-guardar, #ent-cuaderno").prop("disabled", true);
        $("#ent-cambios").text("");
        $("#ent-modal").modal("show");
        $.getJSON(URL.entregas, { tarId: id }).done(function (r) {
            if (!r.success) { $("#ent-cuerpo").html(""); mostrarError($("#ent-error"), r.message); return; }
            ent = { tarea: r.tarea, alumnos: r.alumnos || [], original: {} };
            ent.alumnos.forEach(function (a) {
                ent.original[a.Alu_Id] = { Estado: a.Estado || "sin", Fecha: a.Fecha || "", Nota: a.Nota == null ? "" : String(a.Nota), Obs: a.Observacion || "" };
            });
            var t = ent.tarea;
            $("#ent-titulo").text("Entregas: " + t.Tar_Titulo);
            $("#ent-subtitulo").text(t.Materia + " · " + t.Grado + " " + t.Seccion + " — entrega " + fechaCorta(t.Tar_FechaEntrega) + " — punteo " + t.Tar_Punteo);
            pintarEntregas();
        }).fail(function (x) { $("#ent-cuerpo").html(""); mostrarError($("#ent-error"), mensajeError(x)); });
    }

    function filaActual(alu) {
        var $tr = $('#ent-cuerpo tr[data-alu="' + alu + '"]');
        if (!$tr.length) return ent.original[alu];
        return { Estado: $tr.find(".ent-estado").val(), Fecha: $tr.find(".ent-fecha").val() || "", Nota: $.trim($tr.find(".ent-nota").val()), Obs: $.trim($tr.find(".ent-obs").val()) };
    }
    function difiere(a, b) { return a.Estado !== b.Estado || (a.Fecha || "") !== (b.Fecha || "") || (a.Nota || "") !== (b.Nota || "") || (a.Obs || "") !== (b.Obs || ""); }

    // Los cambios sin guardar se guardan en memoria al repintar (filtro) para no perderlos.
    function recogerCambios() {
        $("#ent-cuerpo tr[data-alu]").each(function () {
            var alu = $(this).data("alu");
            ent.edit = ent.edit || {};
            ent.edit[alu] = filaActual(alu);
        });
    }
    function valorFila(a) { return (ent.edit && ent.edit[a.Alu_Id]) || ent.original[a.Alu_Id]; }

    function pintarEntregas() {
        if (!ent) return;
        var f = $("#ent-filtro").val(), limite = String(ent.tarea.Tar_FechaEntrega).substring(0, 10), punteo = ent.tarea.Tar_Punteo;
        var filas = ent.alumnos.filter(function (a) { return !f || valorFila(a).Estado === f; });
        $("#ent-cuerpo").html(filas.length ? filas.map(function (a) {
            var v = valorFila(a);
            return '<tr data-alu="' + a.Alu_Id + '">' +
                "<td>" + esc(a.Nombre) + "</td>" +
                '<td><select class="custom-select custom-select-sm ent-estado" aria-label="Estado de ' + esc(a.Nombre) + '">' + opcionesEstado(v.Estado) + "</select></td>" +
                '<td><input type="date" class="form-control form-control-sm ent-fecha" value="' + esc(v.Fecha) + '"' + (v.Estado === "sin" ? " disabled" : "") + ' aria-label="Fecha de entrega"></td>' +
                '<td><input type="number" class="form-control form-control-sm ent-nota" min="0" max="' + punteo + '" step="0.01" value="' + esc(v.Nota) + '" aria-label="Nota sobre ' + punteo + '"></td>' +
                '<td><input type="text" class="form-control form-control-sm ent-obs" maxlength="500" value="' + esc(v.Obs) + '" aria-label="Observación"></td></tr>';
        }).join("") : '<tr><td colspan="5" class="text-center text-muted py-4">No hay alumnos con ese filtro.</td></tr>');
        marcarCambios();
        resumenEntregas();
    }

    function resumenEntregas() {
        var c = { entregada: 0, tarde: 0, sin: 0 }, notas = 0;
        ent.alumnos.forEach(function (a) { var v = valorFila(a); c[v.Estado]++; if (v.Nota !== "") notas++; });
        $("#ent-resumen").html(
            '<span class="ent-resumen-item"><span class="badge badge-success">' + c.entregada + "</span> a tiempo</span>" +
            '<span class="ent-resumen-item"><span class="badge badge-warning">' + c.tarde + "</span> tarde</span>" +
            '<span class="ent-resumen-item"><span class="badge badge-secondary">' + c.sin + "</span> sin entregar</span>" +
            '<span class="ent-resumen-item text-muted">' + notas + " con nota de " + ent.alumnos.length + "</span>");
    }

    function cambiosPendientes() {
        recogerCambios();
        var lista = [];
        ent.alumnos.forEach(function (a) {
            var v = valorFila(a);
            if (difiere(v, ent.original[a.Alu_Id])) lista.push({ alu: a.Alu_Id, v: v });
        });
        return lista;
    }
    function marcarCambios() {
        var n = cambiosPendientes().length;
        $("#ent-cuerpo tr[data-alu]").each(function () {
            var alu = $(this).data("alu");
            $(this).toggleClass("ent-cambio", difiere(filaActual(alu), ent.original[alu]));
        });
        $("#ent-guardar").prop("disabled", n === 0);
        $("#ent-cambios").text(n ? n + (n === 1 ? " fila con cambios sin guardar" : " filas con cambios sin guardar") : "");
        var conNota = ent.alumnos.some(function (a) { return ent.original[a.Alu_Id].Nota !== ""; });
        $("#ent-cuaderno").prop("disabled", n > 0 || !conNota);
    }

    // Estado y fecha se acompañan: sin entregar borra la fecha; con fecha, pasar del límite es «tarde».
    $("#ent-cuerpo").on("change", ".ent-estado", function () {
        var $tr = $(this).closest("tr"), est = $(this).val(), $f = $tr.find(".ent-fecha"), limite = String(ent.tarea.Tar_FechaEntrega).substring(0, 10);
        if (est === "sin") { $f.val("").prop("disabled", true); }
        else {
            $f.prop("disabled", false);
            if (!$f.val() || (est === "tarde" && $f.val() <= limite) || (est === "entregada" && $f.val() > limite)) $f.val(est === "tarde" ? sumarDia(limite, 1) : limite);
        }
        marcarCambios(); resumenEntregas();
    });
    $("#ent-cuerpo").on("change", ".ent-fecha", function () {
        var $tr = $(this).closest("tr"), limite = String(ent.tarea.Tar_FechaEntrega).substring(0, 10);
        if (!this.value) { $tr.find(".ent-estado").val("sin"); $(this).prop("disabled", true); }
        else $tr.find(".ent-estado").val(this.value > limite ? "tarde" : "entregada");
        marcarCambios(); resumenEntregas();
    });
    $("#ent-cuerpo").on("input", ".ent-nota, .ent-obs", function () {
        if ($(this).hasClass("ent-nota")) {
            var n = parseFloat(this.value), max = ent.tarea.Tar_Punteo;
            $(this).toggleClass("is-invalid", this.value !== "" && (isNaN(n) || n < 0 || n > max));
        }
        marcarCambios(); resumenEntregas();
    });
    $("#ent-filtro").on("change", function () { recogerCambios(); pintarEntregas(); });
    $("#ent-todos-entregada").on("click", function () {
        var limite = String(ent.tarea.Tar_FechaEntrega).substring(0, 10);
        $("#ent-cuerpo tr[data-alu]").each(function () {
            var $e = $(this).find(".ent-estado");
            if ($e.val() === "sin") { $e.val("entregada"); $(this).find(".ent-fecha").prop("disabled", false).val(limite); }
        });
        marcarCambios(); resumenEntregas();
    });

    $("#ent-guardar").on("click", function () {
        if (!ent) return;
        mostrarError($("#ent-error"), null);
        var cambios = cambiosPendientes(), max = ent.tarea.Tar_Punteo;
        for (var i = 0; i < cambios.length; i++) {
            var n = cambios[i].v.Nota;
            if (n !== "" && (isNaN(parseFloat(n)) || parseFloat(n) < 0 || parseFloat(n) > max))
                return mostrarError($("#ent-error"), "Revise las notas: deben ir de 0 a " + max + ".");
        }
        var items = cambios.map(function (c) {
            return { Alu_Id: c.alu, Estado: c.v.Estado, Fecha: c.v.Estado === "sin" ? null : (c.v.Fecha || null),
                     Nota: c.v.Nota === "" ? null : parseFloat(c.v.Nota), Obs: c.v.Obs || null };
        });
        var $b = $(this).prop("disabled", true);
        enviar(URL.guardarEntregas, { Tar_Id: ent.tarea.Tar_Id, Items: items }).done(function (r) {
            if (!r.success) { mostrarError($("#ent-error"), r.message); $b.prop("disabled", false); return; }
            avisar("success", r.message);
            var id = ent.tarea.Tar_Id;
            recargarTabla();
            abrirEntregasSinCerrar(id);
        }).fail(function (x) { mostrarError($("#ent-error"), mensajeError(x)); $b.prop("disabled", false); });
    });
    function abrirEntregasSinCerrar(id) {
        $.getJSON(URL.entregas, { tarId: id }).done(function (r) {
            if (!r.success) return;
            ent = { tarea: r.tarea, alumnos: r.alumnos || [], original: {} };
            ent.alumnos.forEach(function (a) {
                ent.original[a.Alu_Id] = { Estado: a.Estado || "sin", Fecha: a.Fecha || "", Nota: a.Nota == null ? "" : String(a.Nota), Obs: a.Observacion || "" };
            });
            pintarEntregas();
        });
    }

    $("#ent-modal").on("hide.bs.modal", function (e) {
        if (ent && cambiosPendientes().length && !window.confirm("Hay cambios sin guardar. ¿Cerrar y descartarlos?")) e.preventDefault();
    });

    // ───────────── Pasar la nota al cuaderno ─────────────
    var cuaderno = null;   // { cevInfo }
    function errorCuaderno(t) { mostrarError($("#cua-error"), t); }

    $("#ent-cuaderno").on("click", function () {
        if (!ent) return;
        errorCuaderno(null);
        $("#cua-tipo").prop("disabled", true).html('<option value="">-- Elija primero el parcial --</option>');
        $("#cua-confirmar").prop("disabled", true);
        $("#cua-cero").prop("checked", false);
        $.getJSON(URL.parciales).done(function (lista) {
            $("#cua-parcial").html('<option value="">-- Elija el parcial --</option>' + (lista || []).map(function (p) {
                return '<option value="' + p.id + '">' + esc(p.texto) + "</option>";
            }).join(""));
        });
        $("#cua-modal").modal("show");
    });

    $("#cua-parcial").on("change", function () {
        var pac = this.value;
        errorCuaderno(null);
        $("#cua-confirmar").prop("disabled", true);
        $("#cua-tipo").prop("disabled", true).html('<option value="">Cargando…</option>');
        if (!pac) { $("#cua-tipo").html('<option value="">-- Elija primero el parcial --</option>'); return; }
        $.getJSON(URL.cuaderno, { horId: ent.tarea.Grupo_HorId, pacId: pac }).done(function (r) {
            if (!r || r.success === false || r.Error) {
                $("#cua-tipo").html('<option value="">—</option>');
                return errorCuaderno((r && (r.message || r.Message)) || "No se pudo abrir el cuaderno de ese parcial.");
            }
            if (r.Cerrado) { $("#cua-tipo").html('<option value="">—</option>'); return errorCuaderno(r.MensajeCerrado || "Ese parcial está cerrado."); }
            cuaderno = r;
            var tipos = r.Tipos || [];
            $("#cua-tipo").html('<option value="">-- Elija el tipo --</option>' + tipos.map(function (t) {
                var v = t.Cet_Id ? "c" + t.Cet_Id : "p" + t.Plt_Id;
                return '<option value="' + v + '">' + esc(t.Nombre) + " (" + t.Peso + "%)</option>";
            }).join("")).prop("disabled", false);
        }).fail(function (x) { $("#cua-tipo").html('<option value="">—</option>'); errorCuaderno(mensajeError(x)); });
    });
    $("#cua-tipo").on("change", function () { $("#cua-confirmar").prop("disabled", !this.value); });

    $("#cua-confirmar").on("click", function () {
        var tipo = $("#cua-tipo").val(), pac = parseInt($("#cua-parcial").val(), 10), t = ent.tarea;
        if (!tipo || !pac) return;
        errorCuaderno(null);
        var $b = $(this).prop("disabled", true);
        var act = {
            Hor_Id: t.Grupo_HorId, Pac_Id: pac, Nombre: t.Tar_Titulo, Descripcion: "Tarea del " + fechaCorta(t.Tar_FechaEntrega),
            PuntosMax: t.Tar_Punteo, Fecha: String(t.Tar_FechaEntrega).substring(0, 10), NoCuenta: false
        };
        if (tipo.charAt(0) === "c") act.Cet_Id = parseInt(tipo.substring(1), 10); else act.Plt_Id = parseInt(tipo.substring(1), 10);

        enviar(URL.guardarActividad, act).done(function (r) {
            if (!r.success) { errorCuaderno(r.message); $b.prop("disabled", false); return; }
            var contarCero = $("#cua-cero").is(":checked");
            var puntos = ent.alumnos.map(function (a) {
                var o = ent.original[a.Alu_Id];
                if (o.Nota !== "") return { a: r.id, u: a.Alu_Id, e: "calificado", p: parseFloat(o.Nota), v: 0 };
                if (contarCero && o.Estado === "sin") return { a: r.id, u: a.Alu_Id, e: "no_entrego", p: null, v: 0 };
                return null;
            }).filter(Boolean);
            if (!puntos.length) { $("#cua-modal").modal("hide"); avisar("success", "Se creó la actividad en el cuaderno, sin notas que copiar."); return; }
            enviar(URL.guardarPuntos, { Cev_Id: r.cevId, Puntos: JSON.stringify(puntos) }).done(function (r2) {
                if (!r2.success) { errorCuaderno("La actividad se creó, pero no se copiaron las notas: " + r2.message); $b.prop("disabled", false); return; }
                $("#cua-modal").modal("hide");
                avisar("success", "Listo: la actividad «" + t.Tar_Titulo + "» y sus " + puntos.length + " notas están en el cuaderno.");
            }).fail(function (x) { errorCuaderno("La actividad se creó, pero no se copiaron las notas. " + mensajeError(x)); $b.prop("disabled", false); });
        }).fail(function (x) { errorCuaderno(mensajeError(x)); $b.prop("disabled", false); });
    });

    // Al cerrar el cuadro del cuaderno, el de entregas sigue abierto: que conserve su desplazamiento.
    $("#cua-modal").on("hidden.bs.modal", function () { if ($("#ent-modal").hasClass("show")) $("body").addClass("modal-open"); });

    // ───────────── Filtros ─────────────
    $("#tar-anio").on("change", function () {
        anio = parseInt(this.value, 10);
        cargarGrupos(anio).done(function () { recargarTabla(); });
    });
    $("#tar-grupo").on("change", recargarTabla);
    $("#tar-solo-pendientes").on("change", function () { tabla && tabla.filtrar(); contar(); });

    cargarGrupos().always(function () { crearTabla(); });
})(jQuery);
