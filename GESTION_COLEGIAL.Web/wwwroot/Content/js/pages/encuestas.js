/* Encuestas para las familias — lista, formulario (preguntas de opción única o múltiple) y resultados
   en vivo con el seguimiento de quién respondió y quién falta.
   Las reglas (fechas, público, editar solo sin respuestas) las aplica el servidor; aquí solo se pinta y se envía.
   Todo texto que escribió una persona se escapa antes de pintarlo. */
(function ($) {
    "use strict";

    var $app = $("#enq-app");
    if (!$app.length) return;
    var PAGINA = String($app.data("pagina"));
    var ID = parseInt($app.data("id"), 10) || 0;
    var URL = "/Encuestas/";

    /* ───────────────────────────── utilidades ───────────────────────────── */

    function esc(s) {
        return String(s === null || s === undefined ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function fecha(v) {
        var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
        return m ? m[3] + "/" + m[2] + "/" + m[1] : "—";
    }
    function dia(v) { var m = /^(\d{4}-\d{2}-\d{2})/.exec(v || ""); return m ? m[1] : ""; }
    function n(v) { return Number(v || 0).toLocaleString("es-HN"); }
    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }
    function enviar(accion, datos) {
        return $.ajax({
            url: URL + accion, type: "POST", contentType: "application/json; charset=utf-8",
            data: JSON.stringify(datos || {}), headers: { RequestVerificationToken: token() }, dataType: "json"
        }).then(function (r) { return r || { Ok: false, Mensaje: "No hubo respuesta del servidor." }; },
                function () { return $.Deferred().resolve({ Ok: false, Mensaje: "No se pudo conectar con el servidor. Intente de nuevo." }); });
    }
    function leer(accion, datos) {
        return $.ajax({ url: URL + accion, type: "GET", data: datos || {}, dataType: "json", cache: false });
    }
    function avisar(ok, texto) {
        texto = texto || (ok ? "Listo." : "Ocurrió un error. Intente de nuevo.");
        if (window.toastr) { window.toastr[ok ? "success" : "error"](texto); return; }
        window.alert(texto);
    }
    function confirmar(texto, boton) {
        if (window.Swal) {
            return Swal.fire({ icon: "question", text: texto, showCancelButton: true, confirmButtonText: boton || "Sí",
                               cancelButtonText: "Cancelar", reverseButtons: true })
                .then(function (r) { return !!(r && (r.isConfirmed || r.value)); });
        }
        return Promise.resolve(window.confirm(texto));
    }
    function ocupado($btn, si) {
        if (si) { $btn.data("html", $btn.html()).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1" role="status"></span> Un momento…'); }
        else { $btn.prop("disabled", false).html($btn.data("html")); }
    }

    var ESTADOS = { abierta: ["Abierta", "badge-success"], programada: ["Programada", "badge-info"], cerrada: ["Cerrada", "badge-secondary"] };
    function badgeEstado(e) { var x = ESTADOS[e] || [e || "—", "badge-secondary"]; return '<span class="badge ' + x[1] + '">' + esc(x[0]) + "</span>"; }
    function textoEstado(e) { return (ESTADOS[e] || [e || "—"])[0]; }

    function tarjeta(id, valor, texto, ayuda, icono, clase) {
        return '<div class="col-xl-3 col-md-6 col-12 layout-spacing"><div class="widget widget-card-four enq-kpi ' + clase + '"><div class="widget-content">' +
            '<div class="w-content"><div class="w-info"><h6 class="value">' + esc(valor) + "</h6><p>" + esc(texto) + "</p></div>" +
            '<div><div class="w-icon"><i class="bi ' + icono + '" aria-hidden="true"></i></div></div></div>' +
            '<p class="text-muted small mb-0 mt-2">' + esc(ayuda) + "</p></div></div></div>";
    }

    /* ───────────────────────────── Lista ───────────────────────────── */

    function iniciarLista() {
        var $estado = $("#enq-filtro-estado");
        var tabla = GcTabla.crear({
            elemento: "#enq-tabla", nombre: "encuestas", url: URL + "ListaAsync",
            archivo: "encuestas", tituloPdf: "Encuestas para las familias",
            buscarEn: ["Enq_Titulo", "PublicoTexto", "TipoNombre"],
            filtroExtra: function (d) { return !$estado.val() || d.Estado === $estado.val(); },
            ocultas: ["TipoNombre", "Respuestas"],
            alCargar: function (filas) { kpis(filas || []); },
            columnas: [
                { title: "Encuesta", field: "Enq_Titulo", minWidth: 220, widthGrow: 3, cssClass: "enq-celda-varias",
                  formatter: function (c) {
                      var d = c.getData();
                      return '<a class="font-weight-bold" href="' + URL + "Resultados/" + d.Enq_Id + '">' + esc(d.Enq_Titulo) + "</a>" +
                          '<div class="small text-muted">' + d.Preguntas + (d.Preguntas === 1 ? " pregunta" : " preguntas") +
                          (d.Enq_PorHijo ? " · una por hijo" : " · una por encargado") + "</div>";
                  } },
                { title: "Estado", field: "EstadoTexto", width: 110, mutator: function (v, d) { return textoEstado(d.Estado); },
                  formatter: function (c) { return badgeEstado(c.getData().Estado); } },
                { title: "Para quién", field: "PublicoTexto", minWidth: 150, widthGrow: 1 },
                { title: "Tipo de aviso", field: "TipoNombre", minWidth: 140 },
                { title: "Fechas", field: "Fechas", minWidth: 215, mutator: function (v, d) { return fecha(d.Enq_FechaInicio) + " al " + fecha(d.Enq_FechaCierre); } },
                { title: "Respuestas", field: "Respuestas", hozAlign: "center", width: 115 },
                { title: "Avance", field: "Avance", minWidth: 150, widthGrow: 1,
                  mutator: function (v, d) { return d.AlumnosRespondidos + " de " + d.Alumnos + " alumnos"; },
                  formatter: function (c) {
                      var d = c.getData(), p = d.Alumnos ? Math.round(100 * d.AlumnosRespondidos / d.Alumnos) : 0;
                      return d.AlumnosRespondidos + " de " + d.Alumnos + ' <span class="text-muted small">(' + p + "%)</span>";
                  } },
                { title: "Acciones", field: "Acciones", headerSort: false, download: false, width: 130,
                  formatter: function (c) { return '<a class="btn btn-sm btn-outline-primary" href="' + URL + "Resultados/" + c.getData().Enq_Id + '">Resultados</a>'; } }
            ]
        });
        $estado.on("change", function () { tabla.filtrar(); });

        function kpis(filas) {
            var por = { abierta: 0, programada: 0, cerrada: 0 }, resp = 0, alu = 0, cub = 0;
            filas.forEach(function (d) {
                por[d.Estado] = (por[d.Estado] || 0) + 1;
                if (d.Estado === "abierta") { resp += d.Respuestas; alu += d.Alumnos; cub += d.AlumnosRespondidos; }
            });
            $("#enq-kpis").html(
                tarjeta("a", n(por.abierta), "Abiertas", por.abierta ? "Las familias pueden responder hoy" : "Ninguna abierta hoy", "bi-ui-checks", "enq-kpi-indigo") +
                tarjeta("b", n(resp), "Respuestas recibidas", "En las encuestas abiertas", "bi-chat-square-text", "enq-kpi-esmeralda") +
                tarjeta("c", alu ? Math.round(100 * cub / alu) + "%" : "—", "Alumnos cubiertos", "Con respuesta de su familia, en las abiertas", "bi-people", "enq-kpi-cian") +
                tarjeta("d", n(por.programada), "Programadas", n(por.cerrada) + " ya cerrada(s)", "bi-calendar-event", "enq-kpi-ambar"));
        }
    }

    /* ───────────────────────────── Formulario ───────────────────────────── */

    var preguntas = [];

    function nuevaPregunta() { return { texto: "", multiple: false, opciones: ["", ""] }; }

    function pintarPreguntas() {
        var $c = $("#enq-preguntas").empty();
        preguntas.forEach(function (p, i) {
            var h = '<div class="enq-pregunta" data-i="' + i + '">' +
                '<div class="d-flex justify-content-between align-items-center mb-2"><div class="enq-pregunta-titulo mb-0">Pregunta ' + (i + 1) + "</div>" +
                (preguntas.length > 1 ? '<button type="button" class="btn btn-sm btn-outline-danger enq-quitar-pregunta"><i class="bi bi-trash mr-1" aria-hidden="true"></i>Quitar</button>' : "") + "</div>" +
                '<div class="form-row"><div class="form-group col-md-8"><label for="enq-p' + i + '-texto">Qué quiere preguntar</label>' +
                '<input type="text" class="form-control enq-p-texto" id="enq-p' + i + '-texto" maxlength="300" value="' + esc(p.texto) + '" placeholder="Ej.: ¿Asistirá a la reunión?" autocomplete="off" /></div>' +
                '<div class="form-group col-md-4"><label for="enq-p' + i + '-tipo">La familia puede elegir</label>' +
                '<select class="custom-select enq-p-tipo" id="enq-p' + i + '-tipo"><option value="0"' + (p.multiple ? "" : " selected") + '>Una sola opción</option>' +
                '<option value="1"' + (p.multiple ? " selected" : "") + ">Varias opciones</option></select></div></div>" +
                '<label class="mb-1">Opciones</label><div class="enq-opciones">';
            p.opciones.forEach(function (o, j) {
                h += '<div class="enq-opcion" data-j="' + j + '"><input type="text" class="form-control enq-o-texto" maxlength="200" value="' + esc(o) +
                    '" placeholder="Opción ' + (j + 1) + '" aria-label="Opción ' + (j + 1) + ' de la pregunta ' + (i + 1) + '" autocomplete="off" />' +
                    (p.opciones.length > 2 ? '<button type="button" class="btn btn-sm btn-outline-secondary enq-quitar-opcion" aria-label="Quitar la opción ' + (j + 1) + '"><i class="bi bi-x-lg" aria-hidden="true"></i></button>' : "") + "</div>";
            });
            h += '</div><button type="button" class="btn btn-sm btn-outline-primary enq-agregar-opcion"' + (p.opciones.length >= 10 ? " disabled" : "") +
                '><i class="bi bi-plus-lg mr-1" aria-hidden="true"></i>Agregar opción</button></div>';
            $c.append(h);
        });
        $("#enq-agregar-pregunta").prop("disabled", preguntas.length >= 10);
    }

    function iniciarFormulario() {
        var $nivel = $("#enq-nivel"), $grado = $("#enq-grado"), $seccion = $("#enq-seccion");

        function llenar($sel, filas, vacio, valor) {
            $sel.empty().append('<option value="">' + esc(vacio) + "</option>");
            (filas || []).forEach(function (f) { $sel.append('<option value="' + f.Id + '">' + esc(f.Texto) + "</option>"); });
            if (valor) $sel.val(String(valor));
        }
        function cargarGrados(nivId, grado, seccion) {
            llenar($grado, [], "Todos los grados"); llenar($seccion, [], "Todas las secciones");
            $grado.prop("disabled", true); $seccion.prop("disabled", true);
            if (!nivId) return $.Deferred().resolve();
            return leer("OpcionesAsync", { tipo: "grado", padre: nivId }).then(function (f) {
                llenar($grado, f, "Todos los grados", grado); $grado.prop("disabled", false);
                if (grado) return cargarSecciones(grado, seccion);
            });
        }
        function cargarSecciones(cunId, seccion) {
            llenar($seccion, [], "Todas las secciones"); $seccion.prop("disabled", true);
            if (!cunId) return $.Deferred().resolve();
            return leer("OpcionesAsync", { tipo: "seccion", padre: cunId }).then(function (f) {
                llenar($seccion, f, "Todas las secciones", seccion); $seccion.prop("disabled", false);
            });
        }
        $nivel.on("change", function () { cargarGrados($nivel.val()); });
        $grado.on("change", function () { cargarSecciones($grado.val()); });

        /* Preguntas */
        $("#enq-agregar-pregunta").on("click", function () { preguntas.push(nuevaPregunta()); pintarPreguntas(); });
        var $lista = $("#enq-preguntas");
        $lista.on("input", ".enq-p-texto", function () { preguntas[$(this).closest(".enq-pregunta").data("i")].texto = this.value; });
        $lista.on("change", ".enq-p-tipo", function () { preguntas[$(this).closest(".enq-pregunta").data("i")].multiple = this.value === "1"; });
        $lista.on("input", ".enq-o-texto", function () {
            preguntas[$(this).closest(".enq-pregunta").data("i")].opciones[$(this).closest(".enq-opcion").data("j")] = this.value;
        });
        $lista.on("click", ".enq-quitar-pregunta", function () { preguntas.splice($(this).closest(".enq-pregunta").data("i"), 1); pintarPreguntas(); });
        $lista.on("click", ".enq-agregar-opcion", function () {
            var p = preguntas[$(this).closest(".enq-pregunta").data("i")];
            if (p.opciones.length < 10) { p.opciones.push(""); pintarPreguntas(); $lista.find(".enq-pregunta").eq(preguntas.indexOf(p)).find(".enq-o-texto").last().focus(); }
        });
        $lista.on("click", ".enq-quitar-opcion", function () {
            var p = preguntas[$(this).closest(".enq-pregunta").data("i")];
            p.opciones.splice($(this).closest(".enq-opcion").data("j"), 1); pintarPreguntas();
        });

        /* Datos iniciales */
        var hoy = new Date(), iso = hoy.getFullYear() + "-" + ("0" + (hoy.getMonth() + 1)).slice(-2) + "-" + ("0" + hoy.getDate()).slice(-2);
        $("#enq-inicio").val(iso);
        preguntas = [nuevaPregunta()];
        pintarPreguntas();

        var pNiveles = leer("OpcionesAsync", { tipo: "nivel" }).then(function (f) { llenar($nivel, f, "Todas las familias"); });
        var pTipos = leer("OpcionesAsync", { tipo: "tipo" }).then(function (f) {
            $("#enq-tipo").empty();
            (f || []).forEach(function (t) { $("#enq-tipo").append('<option value="' + esc(t.Codigo) + '">' + esc(t.Texto) + "</option>"); });
            $("#enq-tipo").val("general");
        });

        if (ID > 0) {
            $.when(pNiveles, pTipos, leer("FindAsync", { id: ID }), leer("PreguntasAsync", { id: ID })).done(function (_a, _b, e, filas) {
                e = e[0]; filas = filas[0] || [];
                if (!e || !e.Enq_Id) { avisar(false, "No se encontró la encuesta."); return; }
                $("#enq-titulo").val(e.Enq_Titulo); $("#enq-descripcion").val(e.Enq_Descripcion || "");
                $("#enq-inicio").val(dia(e.Enq_FechaInicio)); $("#enq-cierre").val(dia(e.Enq_FechaCierre));
                $("#enq-tipo").val(e.Enq_Tipo);
                $("#enq-modo-" + (e.Enq_PorHijo ? "hijo" : "familia")).prop("checked", true);
                $("#enq-mostrar").prop("checked", !!e.Enq_MostrarResultados);
                $nivel.val(e.Enq_NivId ? String(e.Enq_NivId) : "");
                cargarGrados(e.Enq_NivId, e.Enq_CunId, e.Enq_SecId);
                preguntas = [];
                filas.forEach(function (f) {
                    var p = preguntas.filter(function (x) { return x.id === f.Eqp_Id; })[0];
                    if (!p) { p = { id: f.Eqp_Id, texto: f.Eqp_Texto, multiple: !!f.Eqp_Multiple, opciones: [] }; preguntas.push(p); }
                    p.opciones.push(f.Eqo_Texto);
                });
                if (!preguntas.length) preguntas = [nuevaPregunta()];
                pintarPreguntas();
                if (e.Respuestas > 0) {
                    $("#enq-aviso-bloqueada").removeClass("d-none");
                    $("#enq-form").find("input,select,textarea,button").not('[type=submit]').prop("disabled", true);
                    $("#enq-guardar").prop("disabled", true);
                }
            });
        }

        $("#enq-form").on("submit", function (ev) {
            ev.preventDefault();
            var $btn = $("#enq-guardar"), $err = $("#enq-error").addClass("d-none");
            var datos = {
                Enq_Id: ID || null,
                Titulo: $("#enq-titulo").val(), Descripcion: $("#enq-descripcion").val(), Tipo: $("#enq-tipo").val(),
                NivId: $nivel.val() ? parseInt($nivel.val(), 10) : null,
                CunId: $grado.val() ? parseInt($grado.val(), 10) : null,
                SecId: $seccion.val() ? parseInt($seccion.val(), 10) : null,
                FechaInicio: $("#enq-inicio").val() || null, FechaCierre: $("#enq-cierre").val() || null,
                PorHijo: $("#enq-modo-hijo").is(":checked"), MostrarResultados: $("#enq-mostrar").is(":checked"),
                Preguntas: preguntas.map(function (p) { return { Texto: p.texto, Multiple: p.multiple, Opciones: p.opciones }; })
            };
            ocupado($btn, true);
            enviar("GuardarAsync", datos).then(function (r) {
                ocupado($btn, false);
                if (r.Ok) {
                    window.location.href = URL + "Resultados/" + r.Id;
                } else {
                    $err.text(r.Mensaje || "No se pudo guardar la encuesta.").removeClass("d-none");
                    $("html, body").animate({ scrollTop: $err.offset().top - 90 }, 200);
                }
            });
        });
    }

    /* ───────────────────────────── Resultados ───────────────────────────── */

    function iniciarResultados() {
        var enc = null, seguimiento = [];
        var $filtro = $("#enq-seg-filtro");

        function pintarEncabezado() {
            $("#enq-res-titulo").text(enc.Enq_Titulo);
            $("#enq-res-sub").html(badgeEstado(enc.Estado) + " &nbsp;" + esc(enc.PublicoTexto) + " · del " + fecha(enc.Enq_FechaInicio) + " al " + fecha(enc.Enq_FechaCierre));
            $("#enq-res-meta").text((enc.Enq_PorHijo ? "Se responde una vez por cada hijo" : "Se responde una vez por encargado") +
                (enc.Enq_MostrarResultados ? " · la familia ve los resultados (al responder o al cerrar)" : " · la familia no ve los resultados") +
                (enc.Enq_Descripcion ? " · " + enc.Enq_Descripcion : ""));
            document.title = enc.Enq_Titulo + " · Encuestas";
            $("#enq-res-cerrar").toggleClass("d-none", enc.Estado === "cerrada");
            $("#enq-res-reabrir").toggleClass("d-none", !(enc.Estado === "cerrada" && enc.Enq_CerradaManual));
            $("#enq-res-editar").toggleClass("d-none", enc.Respuestas > 0);
            $("#enq-res-eliminar").toggleClass("d-none", enc.Respuestas > 0);
        }

        function pintarKpis() {
            var total = seguimiento.length, cub = seguimiento.filter(function (s) { return s.Respondio; }).length;
            var sinPortal = seguimiento.filter(function (s) { return !s.Respondio && !s.TienePortal; }).length;
            $("#enq-res-kpis").html(
                tarjeta("a", n(enc.Respuestas), "Respuestas", enc.Enq_PorHijo ? "Una por encargado y por hijo" : "Una por encargado", "bi-chat-square-text", "enq-kpi-indigo") +
                tarjeta("b", total ? Math.round(100 * cub / total) + "%" : "—", "Alumnos cubiertos", n(cub) + " de " + n(total) + " con respuesta de su familia", "bi-people", "enq-kpi-esmeralda") +
                tarjeta("c", n(total - cub), "Faltan", n(sinPortal) + " sin cuenta en el portal", "bi-hourglass-split", "enq-kpi-ambar") +
                tarjeta("d", textoEstado(enc.Estado), "Estado", "Cierra el " + fecha(enc.Enq_FechaCierre), "bi-calendar-check", "enq-kpi-cian"));
        }

        function pintarPreguntas(filas) {
            var $c = $("#enq-res-preguntas").empty();
            if (!filas.length) { $c.html('<p class="text-muted mb-0">Esta encuesta no tiene preguntas.</p>'); return; }
            var total = filas[0].Respondieron, orden = [], por = {};
            filas.forEach(function (f) {
                if (!por[f.Eqp_Id]) { por[f.Eqp_Id] = { texto: f.Eqp_Texto, multiple: f.Eqp_Multiple, opciones: [] }; orden.push(f.Eqp_Id); }
                por[f.Eqp_Id].opciones.push(f);
            });
            if (!total) $c.append('<p class="text-muted">Todavía nadie ha respondido.</p>');
            orden.forEach(function (id, i) {
                var p = por[id], h = '<div class="mb-4"><h6 class="mb-1">' + (i + 1) + ". " + esc(p.texto) + "</h6>" +
                    '<p class="small text-muted mb-2">' + (p.multiple ? "Podían elegir varias opciones; el porcentaje es sobre las familias que respondieron." : "Una sola opción") + "</p>";
                p.opciones.forEach(function (o) {
                    var pc = total ? Math.round(100 * o.Votos / total) : 0;
                    h += '<div class="enq-barra-fila"><div class="enq-barra-texto"><span>' + esc(o.Eqo_Texto) + '</span><span class="enq-barra-cifra">' +
                        n(o.Votos) + " · " + pc + '%</span></div><div class="enq-barra" role="img" aria-label="' + esc(o.Eqo_Texto) + ": " + pc + ' por ciento"><span style="width:' + pc + '%"></span></div></div>';
                });
                $c.append(h + "</div>");
            });
        }

        function pintarSecciones() {
            var $c = $("#enq-res-secciones"), grupos = {}, orden = [];
            seguimiento.forEach(function (s) {
                var k = (s.Grado || "Sin grado") + (s.Seccion ? " · " + s.Seccion : "");
                if (!grupos[k]) { grupos[k] = { total: 0, cub: 0 }; orden.push(k); }
                grupos[k].total++; if (s.Respondio) grupos[k].cub++;
            });
            if (!orden.length) { $c.html('<p class="text-muted mb-0">La encuesta no llega a ningún alumno.</p>'); return; }
            var h = '<div class="table-responsive"><table class="table table-hover mb-0"><thead><tr><th>Grado y sección</th><th class="text-center">Respondieron</th><th>Avance</th></tr></thead><tbody>';
            orden.forEach(function (k) {
                var g = grupos[k], p = g.total ? Math.round(100 * g.cub / g.total) : 0;
                h += "<tr><td>" + esc(k) + '</td><td class="text-center">' + g.cub + " de " + g.total + '</td><td class="enq-seccion-progreso">' +
                    '<div class="progress"><div class="progress-bar bg-success" role="progressbar" style="width:' + p + '%" aria-valuenow="' + p + '" aria-valuemin="0" aria-valuemax="100"></div></div>' +
                    '<span class="small text-muted">' + p + "%</span></td></tr>";
            });
            $c.html(h + "</tbody></table></div>");
        }

        function crearTabla() {
            var tabla = GcTabla.crear({
                elemento: "#enq-seg-tabla", nombre: "encuestas-seguimiento", url: URL + "SeguimientoAsync?id=" + ID,
                archivo: "seguimiento-encuesta", tituloPdf: "Quién respondió la encuesta",
                buscarEn: ["Alumno", "Encargados", "Grado", "Seccion"], ocultas: ["FechaRespuesta"],
                agrupar: [{ campos: ["Grado", "Seccion"], texto: "Grado → Sección" }],
                filtroExtra: function (d) { var v = $filtro.val(); return !v || (v === "si" ? d.Respondio : !d.Respondio); },
                alCargar: function (filas) { seguimiento = filas || []; pintarKpis(); pintarSecciones(); },
                columnas: [
                    { title: "Alumno", field: "Alumno", minWidth: 230, widthGrow: 3, cssClass: "enq-celda-varias" },
                    { title: "Grado", field: "Grado", width: 105 },
                    { title: "Sección", field: "Seccion", width: 95 },
                    { title: "Encargados", field: "Encargados", minWidth: 170, widthGrow: 2, cssClass: "enq-celda-varias" },
                    { title: "Portal", field: "PortalTexto", width: 125, mutator: function (v, d) { return d.TienePortal ? "Tiene cuenta" : "Sin cuenta"; },
                      formatter: function (c) { return c.getData().TienePortal ? '<span class="badge badge-success">Tiene cuenta</span>' : '<span class="badge badge-warning">Sin cuenta</span>'; } },
                    { title: "Respuesta", field: "RespondioTexto", width: 115, mutator: function (v, d) { return d.Respondio ? "Respondió" : "Falta"; },
                      formatter: function (c) { return c.getData().Respondio ? '<span class="badge badge-success">Respondió</span>' : '<span class="badge badge-danger">Falta</span>'; } },
                    { title: "Cuándo", field: "FechaRespuesta", width: 120, formatter: function (c) { return fecha(c.getValue()); } }
                ]
            });
            $filtro.on("change", function () { tabla.filtrar(); });
        }

        leer("FindAsync", { id: ID }).then(function (e) {
            if (!e || !e.Enq_Id) { $("#enq-res-sub").text("No se encontró la encuesta."); return; }
            enc = e; pintarEncabezado();
            leer("ResultadosAsync", { id: ID }).done(pintarPreguntas);
            crearTabla();
        });

        $("#enq-res-editar").on("click", function () { window.location.href = URL + "Editar/" + ID; });
        $("#enq-res-cerrar").on("click", function () {
            var $b = $(this);
            confirmar("¿Cerrar la encuesta ahora? Las familias ya no podrán responder ni cambiar su respuesta.", "Sí, cerrar").then(function (ok) {
                if (!ok) return; ocupado($b, true);
                enviar("CerrarAsync", { Id: ID }).then(function (r) { ocupado($b, false); avisar(r.Ok, r.Ok ? "La encuesta quedó cerrada." : r.Mensaje); if (r.Ok) location.reload(); });
            });
        });
        $("#enq-res-reabrir").on("click", function () {
            var $b = $(this);
            confirmar("¿Volver a abrir la encuesta? Las familias podrán responder otra vez hasta su fecha de cierre.", "Sí, abrir").then(function (ok) {
                if (!ok) return; ocupado($b, true);
                enviar("ReabrirAsync", { Id: ID }).then(function (r) { ocupado($b, false); avisar(r.Ok, r.Ok ? "La encuesta se volvió a abrir." : r.Mensaje); if (r.Ok) location.reload(); });
            });
        });
        $("#enq-res-eliminar").on("click", function () {
            var $b = $(this);
            confirmar("¿Eliminar esta encuesta? No tiene respuestas y se quita de la lista.", "Sí, eliminar").then(function (ok) {
                if (!ok) return; ocupado($b, true);
                enviar("EliminarAsync", { Id: ID }).then(function (r) { ocupado($b, false); if (r.Ok) { window.location.href = URL; } else avisar(false, r.Mensaje); });
            });
        });
    }

    if (PAGINA === "lista") iniciarLista();
    else if (PAGINA === "editar") iniciarFormulario();
    else if (PAGINA === "resultados") iniciarResultados();
})(jQuery);
