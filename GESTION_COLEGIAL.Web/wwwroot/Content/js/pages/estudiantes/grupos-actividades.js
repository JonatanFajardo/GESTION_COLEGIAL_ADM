/* Grupos y actividades: tarjetas por grupo, detalle con miembros, elegibilidad (quién puede salir) e
   historial, crear/editar, copiar al año siguiente, agregar/quitar alumnos. Todo texto que escribió una
   persona se escapa antes de pintarlo. El servidor vuelve a validar permisos y alcance. */
(function ($) {
    "use strict";

    var $app = $("#gru-app");
    if (!$app.length) return;

    var URL = {
        list: $app.data("url-list"), detalle: $app.data("url-detalle"), buscar: $app.data("url-buscar"), empleados: $app.data("url-empleados"),
        guardar: $app.data("url-guardar"), eliminar: $app.data("url-eliminar"), copiar: $app.data("url-copiar"),
        agregar: $app.data("url-agregar"), papel: $app.data("url-papel"), quitar: $app.data("url-quitar")
    };
    var EDITA = String($app.data("editar")) === "1";
    var TIPOS = {
        club: { t: "Club", i: "bi-lightbulb", c: "badge-primary" },
        deporte: { t: "Equipo deportivo", i: "bi-trophy", c: "badge-success" },
        arte: { t: "Banda y arte", i: "bi-music-note-beamed", c: "badge-info" },
        comite: { t: "Comité", i: "bi-clipboard-check", c: "badge-warning" },
        otro: { t: "Otro", i: "bi-grid", c: "badge-secondary" }
    };
    var PAPELES = { miembro: "Miembro", capitan: "Capitán", suplente: "Suplente", otro: "Otro" };

    var grupos = [], actual = null, miembrosActivos = [], accionConfirmar = null, empleadosCargados = false, tBuscar = null;

    function esc(s) {
        return String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function norm(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
    function iso(v) { var m = /^(\d{4}-\d{2}-\d{2})/.exec(v || ""); return m ? m[1] : ""; }
    function fecha(v) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ""); return m ? m[3] + "/" + m[2] + "/" + m[1] : "—"; }
    function hoy() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }
    function enviar(url, datos) {
        return $.ajax({ url: url, type: "POST", contentType: "application/json; charset=utf-8", data: JSON.stringify(datos),
            headers: { RequestVerificationToken: token() }, dataType: "json" });
    }
    function aviso(tipo, msg) { if (window.toastr) toastr[tipo](msg); }
    function error(sel, msg) { $(sel).text(msg).prop("hidden", !msg); }
    function tipo(t) { return TIPOS[t] || TIPOS.otro; }

    /* ───────────── listado ───────────── */
    function cargar() {
        var q = { aniId: $("#gru-anio").val(), soloMios: $("#gru-mios").is(":checked"), tipo: $("#gru-tipo").val() };
        $("#gru-lista").html('<div class="col-12 text-muted">Cargando…</div>');
        $.getJSON(URL.list, q).done(function (r) {
            grupos = Array.isArray(r) ? r : (r && r.data) || [];
            pintar();
        }).fail(function () { $("#gru-lista").html('<div class="col-12"><div class="alert alert-light-danger">No se pudo cargar la lista de grupos.</div></div>'); });
    }

    function visibles() {
        var t = norm($("#gru-buscar").val()), cerr = $("#gru-cerrados").is(":checked");
        return grupos.filter(function (g) {
            return (cerr || g.Gru_EsActivo) && (!t || norm(g.Gru_Nombre + " " + g.Responsable).indexOf(t) >= 0);
        });
    }

    function pintar() {
        var abiertos = grupos.filter(function (g) { return g.Gru_EsActivo; });
        $("#kpi-grupos").text(abiertos.length);
        $("#kpi-miembros").text(abiertos.reduce(function (a, g) { return a + g.Miembros; }, 0));
        $("#kpi-noelegibles").text(abiertos.reduce(function (a, g) { return a + g.NoElegibles; }, 0));
        $("#kpi-sinresp").text(abiertos.filter(function (g) { return !g.Emp_Id; }).length);

        var v = visibles();
        $("#gru-contador").text(v.length === 1 ? "1 grupo" : v.length + " grupos");
        if (!v.length) {
            $("#gru-lista").html('<div class="col-12"><div class="alert alert-light-info mb-0">' +
                (EDITA ? "No hay grupos que mostrar. Cree el primero con «Nuevo grupo» o copie los del año anterior." : "No hay grupos que mostrar.") + "</div></div>");
            return;
        }
        $("#gru-lista").html(v.map(function (g) {
            var x = tipo(g.Gru_Tipo), cupo = g.Gru_Cupo ? g.Miembros + " de " + g.Gru_Cupo : g.Miembros + (g.Miembros === 1 ? " alumno" : " alumnos");
            var pct = g.Gru_Cupo ? Math.min(100, Math.round(g.Miembros * 100 / g.Gru_Cupo)) : 0;
            return '<div class="col-xl-4 col-md-6 col-12 layout-spacing"><button type="button" class="gru-card widget w-100 text-left' + (g.Gru_EsActivo ? "" : " gru-cerrado") + '" data-id="' + g.Gru_Id + '">' +
                '<div class="d-flex align-items-start mb-2"><span class="gru-icono mr-3"><i class="bi ' + x.i + '" aria-hidden="true"></i></span>' +
                '<div class="gru-min0"><div class="gru-nombre">' + esc(g.Gru_Nombre) + '</div>' +
                '<div class="text-muted small">' + esc(g.Responsable) + "</div></div></div>" +
                '<div class="mb-2"><span class="badge ' + x.c + '">' + esc(x.t) + "</span>" +
                (g.Gru_Restringido ? ' <span class="badge badge-dark"><i class="bi bi-lock mr-1" aria-hidden="true"></i>Restringido</span>' : "") +
                (g.Gru_EsActivo ? "" : ' <span class="badge badge-secondary">Cerrado</span>') + "</div>" +
                ((g.Gru_Horario || g.Gru_Lugar) ? '<div class="small mb-2"><i class="bi bi-clock mr-1" aria-hidden="true"></i>' + esc([g.Gru_Horario, g.Gru_Lugar].filter(Boolean).join(" · ")) + "</div>" : "") +
                '<div class="d-flex justify-content-between small"><span>' + cupo + "</span>" +
                (g.NoElegibles > 0 ? '<span class="text-danger"><i class="bi bi-exclamation-triangle mr-1" aria-hidden="true"></i>' + g.NoElegibles + (g.NoElegibles === 1 ? " no puede salir" : " no pueden salir") + "</span>" : "") + "</div>" +
                (g.Gru_Cupo ? '<div class="progress mt-1 gru-prog"><div class="progress-bar" role="progressbar" style="width:' + pct + '%" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"></div></div>' : "") +
                "</button></div>";
        }).join(""));
    }

    $("#gru-lista").on("click", ".gru-card", function () { abrir(+$(this).data("id")); });
    $(".gru-filtro, #gru-mios, #gru-cerrados").on("input change", function () {
        if (this.id === "gru-buscar" || this.id === "gru-cerrados") pintar(); else cargar();
    });

    /* ───────────── detalle ───────────── */
    function abrir(id, pestana) {
        error("#gru-det-error", "");
        $.getJSON(URL.detalle, { id: id }).done(function (r) {
            if (!r.success) { aviso("error", r.message); return; }
            actual = r.grupo; miembrosActivos = r.miembros || [];
            pintarDetalle(r);
            if (pestana) $("#" + pestana).tab("show"); else if (!$("#gru-modal-detalle").hasClass("show")) $("#gru-tab-miembros").tab("show");
            if (!$("#gru-modal-detalle").hasClass("show")) $("#gru-modal-detalle").modal("show");
        }).fail(function () { aviso("error", "No se pudo abrir el grupo."); });
    }

    function reglasTexto(g) {
        var r = [];
        if (g.Gru_ReglaReprobadas) r.push("sin materias reprobadas en el último parcial publicado");
        if (g.Gru_ReglaPromedioMin) r.push("promedio mínimo de " + g.Gru_ReglaPromedioMin);
        if (g.Gru_ReglaDisciplina) r.push("sin casos de disciplina abiertos");
        return r;
    }

    function pintarDetalle(r) {
        var g = r.grupo, x = tipo(g.Gru_Tipo), gestiona = g.Nivel >= 2 && g.Gru_EsActivo && g.Ani_Estado < 5;
        $("#gru-det-titulo").text(g.Gru_Nombre);
        $("#gru-det-sub").html('<span class="badge ' + x.c + '">' + esc(x.t) + "</span> · Año " + g.Ani_Anio + " · Responsable: " + esc(g.Responsable) +
            (g.Gru_Restringido ? ' · <i class="bi bi-lock" aria-hidden="true"></i> Restringido' : "") + (g.Gru_EsActivo ? "" : " · Cerrado"));
        $("#gru-det-info").html(
            (g.Gru_Descripcion ? "<p class='mb-1'>" + esc(g.Gru_Descripcion) + "</p>" : "") +
            ((g.Gru_Horario || g.Gru_Lugar) ? "<p class='small text-muted mb-0'><i class='bi bi-clock mr-1' aria-hidden='true'></i>" + esc([g.Gru_Horario, g.Gru_Lugar].filter(Boolean).join(" · ")) +
                (g.Gru_Cupo ? " · Cupo " + g.Miembros + " de " + g.Gru_Cupo : "") + "</p>" : ""));
        $("#gru-n-miembros").text(miembrosActivos.length);
        $("#gru-agregar").prop("hidden", !gestiona);
        $("#gru-editar, #gru-eliminar").prop("hidden", g.Nivel < 3);
        $("#gru-alu-fecha").val(hoy()).attr("max", hoy());
        $("#gru-alu-buscar").val(""); $("#gru-alu-resultados").empty();

        var th = $("#gru-tabla-miembros tbody").empty();
        if (!miembrosActivos.length) th.html('<tr><td colspan="6" class="text-center text-muted">Todavía no hay alumnos en este grupo.</td></tr>');
        miembrosActivos.forEach(function (m) {
            var papel = gestiona
                ? '<select class="custom-select custom-select-sm gru-papel" data-id="' + m.Gmi_Id + '" aria-label="Papel de ' + esc(m.Alumno) + '">' +
                  Object.keys(PAPELES).map(function (k) { return '<option value="' + k + '"' + (k === m.Gmi_Papel ? " selected" : "") + ">" + PAPELES[k] + "</option>"; }).join("") + "</select>"
                : esc(PAPELES[m.Gmi_Papel] || m.Gmi_Papel);
            th.append("<tr><td>" + esc(m.Alumno) + '<div class="small text-muted">' + esc(m.Identidad) + "</div></td><td>" + esc(m.Ubicacion) + "</td><td>" + papel + "</td><td>" + fecha(iso(m.Gmi_FechaAlta)) + "</td><td>" + badgeElegible(m) +
                '</td><td class="text-right">' + (gestiona ? '<button type="button" class="btn btn-sm btn-outline-danger gru-quitar" data-id="' + m.Gmi_Id + '" data-nombre="' + esc(m.Alumno) + '" title="Quitar del grupo" aria-label="Quitar a ' + esc(m.Alumno) + ' del grupo"><i class="bi bi-person-dash" aria-hidden="true"></i></button>' : "") + "</td></tr>");
        });

        var ht = $("#gru-tabla-historial tbody").empty();
        if (!(r.historial || []).length) ht.html('<tr><td colspan="5" class="text-center text-muted">Nadie ha salido de este grupo.</td></tr>');
        (r.historial || []).forEach(function (m) {
            ht.append("<tr><td>" + esc(m.Alumno) + "</td><td>" + esc(PAPELES[m.Gmi_Papel] || m.Gmi_Papel) + "</td><td>" + fecha(iso(m.Gmi_FechaAlta)) + "</td><td>" + fecha(iso(m.Gmi_FechaBaja)) + "</td><td>" + esc(m.Gmi_MotivoBaja || "—") + "</td></tr>");
        });
        pintarElegibilidad(g);
    }

    function badgeElegible(m) {
        if (m.Elegible === null || m.Elegible === undefined) return "—";
        return m.Elegible ? '<span class="badge badge-success">Sí</span>' : '<span class="badge badge-danger">No</span>';
    }

    function pintarElegibilidad(g) {
        var reglas = reglasTexto(g), no = miembrosActivos.filter(function (m) { return m.Elegible === false; }), html = "";
        if (!reglas.length) {
            html = '<div class="alert alert-light-info">Este grupo no tiene reglas para salir: todos los miembros pueden participar. ' + (g.Nivel >= 3 ? "Puede agregarlas con «Editar grupo»." : "") + "</div>";
        } else {
            html = '<p class="mb-2">Puede salir quien cumple: <strong>' + esc(reglas.join("; ")) + "</strong>.</p>";
            html += g.ParcialTexto ? '<p class="text-muted small mb-3">Notas del último parcial publicado: ' + esc(g.ParcialTexto) + " (aprueba con " + g.NotaMinima + " o más). Los casos de disciplina se miran hoy.</p>"
                : (g.Gru_ReglaReprobadas || g.Gru_ReglaPromedioMin ? '<div class="alert alert-light-warning small">Todavía no hay parciales publicados este año: las reglas de notas no se pueden evaluar.</div>' : "");
        }
        if (miembrosActivos.length) {
            if (no.length) {
                html += '<h6 class="mb-2">No pueden salir (' + no.length + ")</h6><div class='table-responsive'><table class='table table-bordered gru-tabla' id='gru-tabla-noeleg'><thead><tr><th>Alumno</th><th>Grado y sección</th><th>Motivo</th></tr></thead><tbody>" +
                    no.map(function (m) { return "<tr><td>" + esc(m.Alumno) + "</td><td>" + esc(m.Ubicacion) + "</td><td>" + esc(m.Motivo) + "</td></tr>"; }).join("") + "</tbody></table></div>";
            } else if (reglas.length) {
                html += '<div class="alert alert-light-success">Todos los miembros cumplen las reglas.</div>';
            }
            html += '<button type="button" class="btn btn-outline-primary mt-2" id="gru-imprimir"><i class="bi bi-printer mr-1" aria-hidden="true"></i> Imprimir lista para la salida</button>';
        }
        $("#gru-eleg-resumen").html(html);
    }

    $("#gru-eleg-resumen").on("click", "#gru-imprimir", function () {
        var g = actual, w = window.open("", "_blank");
        if (!w) { aviso("error", "El navegador bloqueó la ventana. Permita las ventanas emergentes."); return; }
        var filas = miembrosActivos.map(function (m) {
            return "<tr><td>" + esc(m.Alumno) + "</td><td>" + esc(m.Ubicacion) + "</td><td>" + esc(PAPELES[m.Gmi_Papel] || "") + "</td><td>" + (m.Elegible === false ? "NO — " + esc(m.Motivo) : "Sí") + "</td></tr>";
        }).join("");
        w.document.write("<html lang='es'><head><meta charset='utf-8'><title>Lista para la salida</title><style>body{font-family:Arial,sans-serif;margin:24px;color:#000}table{border-collapse:collapse;width:100%}th,td{border:1px solid #444;padding:6px 8px;text-align:left;font-size:13px}th{background:#eee}</style></head><body><h2>" +
            esc(g.Gru_Nombre) + "</h2><p>Año " + g.Ani_Anio + " · Responsable: " + esc(g.Responsable) + " · Impreso el " + fecha(hoy()) + "</p><table><thead><tr><th>Alumno</th><th>Grado y sección</th><th>Papel</th><th>Puede salir</th></tr></thead><tbody>" + filas + "</tbody></table></body></html>");
        w.document.close(); w.focus(); w.print();
    });

    /* ───────────── miembros ───────────── */
    $("#gru-alu-buscar").on("input", function () {
        var t = $(this).val().trim();
        clearTimeout(tBuscar);
        if (t.length < 2) { $("#gru-alu-resultados").empty(); return; }
        tBuscar = setTimeout(function () {
            $.getJSON(URL.buscar, { id: actual.Gru_Id, texto: t }).done(function (r) {
                var l = Array.isArray(r) ? r : (r && r.data) || [];
                $("#gru-alu-resultados").html(l.length ? l.map(function (a) {
                    return '<button type="button" class="list-group-item list-group-item-action gru-elegir" data-id="' + a.Alu_Id + '" role="option">' + esc(a.Alumno) + ' <span class="text-muted small">· ' + esc(a.Ubicacion) + " · " + esc(a.Identidad) + "</span></button>";
                }).join("") : '<div class="list-group-item text-muted small">No hay alumnos con ese nombre que no estén ya en el grupo.</div>');
            });
        }, 250);
    });

    $("#gru-alu-resultados").on("click", ".gru-elegir", function () {
        enviar(URL.agregar, { Gru_Id: actual.Gru_Id, Alu_Id: +$(this).data("id"), Gmi_Papel: $("#gru-alu-papel").val(), Gmi_FechaAlta: $("#gru-alu-fecha").val() || null })
            .done(function (r) {
                if (!r.success) { error("#gru-det-error", r.message); return; }
                aviso("success", r.message); recargar();
            }).fail(function () { error("#gru-det-error", "No se pudo agregar al alumno."); });
    });

    $("#gru-tabla-miembros").on("change", ".gru-papel", function () {
        enviar(URL.papel, { Gmi_Id: +$(this).data("id"), Gmi_Papel: $(this).val() }).done(function (r) {
            if (!r.success) { error("#gru-det-error", r.message); recargar(); return; }
            error("#gru-det-error", ""); aviso("success", r.message);
        }).fail(function () { error("#gru-det-error", "No se pudo cambiar el papel."); });
    });

    function recargar() { var id = actual.Gru_Id; abrir(id, $(".nav-tabs .active", "#gru-modal-detalle").attr("id")); cargar(); }

    function confirmar(titulo, texto, extra, boton, fn) {
        $("#gru-confirmar-titulo").text(titulo); $("#gru-confirmar-texto").html(texto);
        $("#gru-confirmar-extra").prop("hidden", !extra); $("#gru-confirmar-ok").text(boton);
        $("#gru-confirmar-fecha").val(hoy()).attr("max", hoy()); $("#gru-confirmar-motivo").val(""); error("#gru-confirmar-error", "");
        accionConfirmar = fn; $("#gru-modal-confirmar").modal("show");
    }

    $("#gru-tabla-miembros").on("click", ".gru-quitar", function () {
        var id = +$(this).data("id"), n = $(this).data("nombre");
        confirmar("Quitar del grupo", "¿Quitar a <strong>" + esc(n) + "</strong> de este grupo? Queda en el historial.", true, "Quitar", function () {
            return enviar(URL.quitar, { Gmi_Id: id, Gmi_FechaBaja: $("#gru-confirmar-fecha").val() || null, Motivo: $("#gru-confirmar-motivo").val() });
        });
    });

    $("#gru-confirmar-ok").on("click", function () {
        if (!accionConfirmar) return;
        var $b = $(this).prop("disabled", true);
        accionConfirmar().done(function (r) {
            if (!r.success) { error("#gru-confirmar-error", r.message); return; }
            $("#gru-modal-confirmar").modal("hide"); aviso("success", r.message);
            if (r.borrado) { $("#gru-modal-detalle").modal("hide"); cargar(); } else recargar();
        }).fail(function () { error("#gru-confirmar-error", "No se pudo completar la acción."); }).always(function () { $b.prop("disabled", false); });
    });

    /* ───────────── crear / editar (solo quien edita) ───────────── */
    function cargarEmpleados(cb) {
        if (empleadosCargados) { cb(); return; }
        $.getJSON(URL.empleados).done(function (r) {
            var l = Array.isArray(r) ? r : (r && r.data) || [];
            $("#gru-f-resp").append(l.map(function (e) { return '<option value="' + e.Emp_Id + '">' + esc(e.Nombre) + (e.Cargo ? " · " + esc(e.Cargo) : "") + "</option>"; }).join(""));
            empleadosCargados = true; cb();
        });
    }

    function abrirForm(g) {
        cargarEmpleados(function () {
            error("#gru-form-error", "");
            $("#gru-form-titulo").text(g ? "Editar grupo" : "Nuevo grupo");
            $("#gru-f-anio-grupo").prop("hidden", !!g); $("#gru-f-activo-grupo").prop("hidden", !g);
            $("#gru-f-nombre").val(g ? g.Gru_Nombre : ""); $("#gru-f-tipo").val(g ? g.Gru_Tipo : "club");
            $("#gru-f-anio").val(g ? g.Ani_Id : ($("#gru-anio option:selected").val() || ""));
            if (!g && $("#gru-f-anio").val() !== $("#gru-anio").val()) $("#gru-f-anio").prop("selectedIndex", 0);
            $("#gru-f-resp").val(g && g.Emp_Id ? g.Emp_Id : ""); $("#gru-f-desc").val(g ? g.Gru_Descripcion : "");
            $("#gru-f-horario").val(g ? g.Gru_Horario : ""); $("#gru-f-lugar").val(g ? g.Gru_Lugar : ""); $("#gru-f-cupo").val(g && g.Gru_Cupo ? g.Gru_Cupo : "");
            $("#gru-f-restringido").prop("checked", !!(g && g.Gru_Restringido)); $("#gru-f-activo").prop("checked", g ? g.Gru_EsActivo : true);
            $("#gru-f-rep").prop("checked", !!(g && g.Gru_ReglaReprobadas)); $("#gru-f-dis").prop("checked", !!(g && g.Gru_ReglaDisciplina));
            var usa = !!(g && g.Gru_ReglaPromedioMin);
            $("#gru-f-prom-usar").prop("checked", usa); $("#gru-f-prom").prop("disabled", !usa).val(usa ? g.Gru_ReglaPromedioMin : 70);
            $("#gru-modal-form").data("id", g ? g.Gru_Id : null).modal("show");
        });
    }

    $("#gru-nuevo").on("click", function () { abrirForm(null); });
    $("#gru-editar").on("click", function () { $("#gru-modal-detalle").one("hidden.bs.modal", function () { abrirForm(actual); }).modal("hide"); });
    $("#gru-f-prom-usar").on("change", function () { $("#gru-f-prom").prop("disabled", !this.checked); });

    $("#gru-form-guardar").on("click", function () {
        var id = $("#gru-modal-form").data("id");
        var datos = {
            Gru_Id: id || null, Ani_Id: +$("#gru-f-anio").val() || 0, Gru_Tipo: $("#gru-f-tipo").val(), Gru_Nombre: $("#gru-f-nombre").val(),
            Gru_Descripcion: $("#gru-f-desc").val(), Emp_Id: +$("#gru-f-resp").val() || null, Gru_Horario: $("#gru-f-horario").val(), Gru_Lugar: $("#gru-f-lugar").val(),
            Gru_Cupo: +$("#gru-f-cupo").val() || null, Gru_Restringido: $("#gru-f-restringido").is(":checked"), Gru_EsActivo: id ? $("#gru-f-activo").is(":checked") : true,
            Gru_ReglaReprobadas: $("#gru-f-rep").is(":checked"), Gru_ReglaPromedioMin: $("#gru-f-prom-usar").is(":checked") ? +$("#gru-f-prom").val() || null : null,
            Gru_ReglaDisciplina: $("#gru-f-dis").is(":checked")
        };
        if (!$.trim(datos.Gru_Nombre)) { error("#gru-form-error", "Escriba el nombre del grupo."); return; }
        if ($("#gru-f-prom-usar").is(":checked") && !datos.Gru_ReglaPromedioMin) { error("#gru-form-error", "Escriba el promedio mínimo (entre 1 y 100)."); return; }
        var $b = $(this).prop("disabled", true);
        enviar(URL.guardar, datos).done(function (r) {
            if (!r.success) { error("#gru-form-error", r.message); return; }
            $("#gru-modal-form").modal("hide"); aviso("success", r.message);
            if (datos.Ani_Id && String(datos.Ani_Id) !== $("#gru-anio").val() && !id) $("#gru-anio").val(String(datos.Ani_Id));
            cargar();
        }).fail(function () { error("#gru-form-error", "No se pudo guardar el grupo."); }).always(function () { $b.prop("disabled", false); });
    });

    $("#gru-eliminar").on("click", function () {
        var id = actual.Gru_Id;
        confirmar("Borrar grupo", "¿Borrar el grupo <strong>" + esc(actual.Gru_Nombre) + "</strong>? Solo se puede si nunca tuvo alumnos; si los tuvo, ciérrelo desde «Editar grupo».", false, "Borrar", function () {
            return enviar(URL.eliminar, { Gru_Id: id }).then(function (r) { r.borrado = r.success; return r; });
        });
    });

    /* ───────────── copiar al año siguiente ───────────── */
    $("#gru-copiar").on("click", function () {
        var origen = $("#gru-anio option:selected");
        $("#gru-copiar-origen").text(origen.text().replace(" (año en curso)", ""));
        var $d = $("#gru-copiar-destino").empty();
        $("#gru-f-anio option").each(function () { if (String(this.value) !== String(origen.val())) $d.append('<option value="' + this.value + '">' + esc($(this).text()) + "</option>"); });
        error("#gru-copiar-error", "");
        if (!$d.children().length) { aviso("error", "No hay otro año abierto al que copiar."); return; }
        $("#gru-modal-copiar").modal("show");
    });

    $("#gru-copiar-ok").on("click", function () {
        var $b = $(this).prop("disabled", true);
        enviar(URL.copiar, { Ani_Origen: +$("#gru-anio").val(), Ani_Destino: +$("#gru-copiar-destino").val() }).done(function (r) {
            if (!r.success) { error("#gru-copiar-error", r.message); return; }
            $("#gru-modal-copiar").modal("hide");
            aviso("success", "Se copiaron " + r.id + (r.id === 1 ? " grupo" : " grupos") + (r.omitidos ? " (" + r.omitidos + " ya existían)" : "") + ".");
            $("#gru-anio").val($("#gru-copiar-destino").val()); cargar();
        }).fail(function () { error("#gru-copiar-error", "No se pudieron copiar los grupos."); }).always(function () { $b.prop("disabled", false); });
    });

    cargar();
})(jQuery);
