/* Sustituciones de docentes — día a día (selector de fecha, tira de la semana, indicadores que filtran, una tarjeta por docente
   ausente con sus clases y quién las cubre, asignar suplente con sugerencias, cancelar, marcar y
   quitar ausencias) e historial (rango, horas por suplente, tabla GcTabla, Excel).
   Quien solo ve lo suyo (docente) recibe del servidor solo sus filas y no tiene acciones.
   Todo texto que escribió una persona se escapa antes de pintarlo. */
(function ($) {
    "use strict";

    var $app = $("#sus-app");
    if (!$app.length) return;

    var URL = {
        dia: $app.data("url-dia"), semana: $app.data("url-semana"), sugerencias: $app.data("url-sugerencias"), docentes: $app.data("url-docentes"),
        historial: $app.data("url-historial"), asignar: $app.data("url-asignar"), cancelar: $app.data("url-cancelar"),
        marcar: $app.data("url-marcar"), quitar: $app.data("url-quitar")
    };
    var ASIGNA = String($app.data("asigna")) === "1";
    var TODAS = String($app.data("todas")) === "1";
    var HOY = String($app.data("hoy"));
    var INICIO_MES = String($app.data("inicio-mes"));
    var avisoInicio = String($app.data("aviso-inicio") || "");   // solo en la primera carga

    /* ───────────────────────────── utilidades ───────────────────────────── */

    function esc(s) {
        return String(s === null || s === undefined ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function normalizar(s) {
        return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    }

    var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    var DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
    function iso(v) { var m = /^(\d{4}-\d{2}-\d{2})/.exec(v || ""); return m ? m[1] : ""; }
    function fechaCorta(v) {
        var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
        if (!m) return "";
        var d = new Date(+m[1], +m[2] - 1, +m[3]);
        return DIAS[d.getDay()] + " " + (+m[3]) + " " + MESES[+m[2] - 1] + " " + m[1];
    }
    var DIAS_LARGO = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
    var MESES_LARGO = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    function fechaDe(v) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
    function esFinde(v) { var d = fechaDe(v); return !!d && (d.getDay() === 0 || d.getDay() === 6); }
    function diaLargo(v) { var d = fechaDe(v); return d ? DIAS_LARGO[d.getDay()] + " " + d.getDate() + " de " + MESES_LARGO[d.getMonth()] : ""; }
    function diasEntre(a, b) { return Math.round((fechaDe(b) - fechaDe(a)) / 86400000); }
    /* Día lectivo anterior/siguiente: salta sábado y domingo. */
    function lectivo(v, paso) { var f = sumarDias(v, paso); while (esFinde(f)) f = sumarDias(f, paso); return f; }
    function lunesDe(v) { var d = fechaDe(v); return sumarDias(v, -((d.getDay() + 6) % 7)); }
    function sumarDias(v, n) {
        var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
        var d = new Date(+m[1], +m[2] - 1, +m[3] + n);
        return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    }

    /* Minutos del día → "7:00–7:40 a. m." */
    function reloj(min) {
        var h = Math.floor(min / 60), m = min % 60, h12 = h % 12 === 0 ? 12 : h % 12;
        return { t: h12 + ":" + ("0" + m).slice(-2), s: h >= 12 ? "p. m." : "a. m." };
    }
    function rango(ini, fin) {
        if (ini === null || ini === undefined || fin === null || fin === undefined) return "—";
        var a = reloj(ini), b = reloj(fin);
        return a.s === b.s ? a.t + "–" + b.t + " " + b.s : a.t + " " + a.s + " – " + b.t + " " + b.s;
    }
    function horas(min) {
        var h = (min || 0) / 60;
        return h.toLocaleString("es-HN", { minimumFractionDigits: 0, maximumFractionDigits: 1 });
    }
    function grupo(f) {
        var g = [f.Grado, f.Seccion].filter(Boolean).join(" ");
        return f.Modalidad ? (g ? g + " · " + f.Modalidad : f.Modalidad) : g;
    }
    function iniciales(nombre) {
        return String(nombre || "").split(" ").filter(Boolean).slice(0, 2)
            .map(function (p) { return p.charAt(0); }).join("").toUpperCase();
    }

    var ORIGENES = {
        vacaciones: { texto: "Vacaciones", clase: "badge-info" },
        permiso: { texto: "Permiso", clase: "badge-primary" },
        incapacidad: { texto: "Incapacidad", clase: "badge-danger" },
        asistencia: { texto: "Ausencia registrada", clase: "badge-warning" },
        manual: { texto: "Marcada a mano", clase: "badge-secondary" }
    };
    function origenTexto(o) { return (ORIGENES[o] || { texto: "Ausencia" }).texto; }
    function origenBadge(o) {
        var x = ORIGENES[o] || { texto: "Ausencia", clase: "badge-secondary" };
        return '<span class="badge ' + x.clase + '">' + esc(x.texto) + "</span>";
    }

    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }
    function enviar(url, datos) {
        return $.ajax({
            url: url, type: "POST", contentType: "application/json; charset=utf-8",
            data: JSON.stringify(datos), headers: { RequestVerificationToken: token() }, dataType: "json"
        });
    }
    function avisar(tipo, texto) {
        if (window.toastr) window.toastr[tipo](texto); else window.alert(texto);
    }
    function error($p, texto) {
        if (!texto) { $p.attr("hidden", true).text(""); return; }
        $p.text(texto).removeAttr("hidden");
    }
    function vacio(icono, texto) {
        return '<div class="text-center text-muted py-4"><i class="bi ' + icono + ' d-block mb-2 sus-vacio-icono" aria-hidden="true"></i>' + esc(texto) + "</div>";
    }

    /* ───────────────────────────── día a día ───────────────────────────── */

    var estado = { fecha: String($app.data("fecha")), datos: null, clases: {}, filtro: "todos", semana: null };
    var $fecha = $("#sus-fecha");

    function cargarDia(forzarSemana) {
        var f = estado.fecha;
        $fecha.val(f);
        cargarSemana(f, forzarSemana);
        $("#sus-ausentes").html('<div class="col-12">' + vacio("bi-hourglass-split", "Cargando…") + "</div>");
        $.getJSON(URL.dia, { fecha: f }).done(function (r) {
            if (!r || !r.success) { avisar("error", (r && r.message) || "No se pudo cargar el día."); return; }
            if (f !== estado.fecha) return;   // llegó tarde: ya se pidió otro día
            estado.datos = r;
            estado.clases = {};
            (r.filas || []).forEach(function (x) { if (x.Hor_Id) estado.clases[x.Hor_Id] = x; });
            try { history.replaceState(null, "", location.pathname + "?fecha=" + f); } catch (e) { /* sin historial */ }
            pintarDia();
        }).fail(function () { avisar("error", "No se pudo cargar el día. Revise la conexión."); });
    }

    function irA(f, forzarSemana) { if (/^\d{4}-\d{2}-\d{2}$/.test(f || "")) { estado.fecha = f; cargarDia(forzarSemana); } }
    $("#sus-ausentes").on("click", "[data-ir]", function () { irA(String($(this).data("ir"))); });

    /* ── Tira de la semana: un botón por día con los ausentes; color = pendiente / cubierto / nada ── */
    function cargarSemana(f, forzar) {
        var lunes = lunesDe(f);
        if (!forzar && estado.semana && estado.semana.lunes === lunes) { pintarSemana(); return; }
        if (!estado.semana || estado.semana.lunes !== lunes) {
            estado.semana = { lunes: lunes, dias: null };
            pintarSemana();
        }
        $.getJSON(URL.semana, { fecha: f }).done(function (r) {
            if (!r || !r.success || r.lunes !== lunesDe(estado.fecha)) return;
            estado.semana = { lunes: r.lunes, dias: r.dias || [] };
            pintarSemana();
        });
    }

    function pintarSemana() {
        var sem = estado.semana, html = "";
        for (var i = 0; i < 7; i++) {
            var f = sumarDias(sem.lunes, i), d = fechaDe(f);
            var info = sem.dias ? sem.dias[i] : null;
            var sinClases = esFinde(f) || (info && info.sinClases);
            var tono = !info || sinClases ? "nada" : info.sinCubrir > 0 ? "pendiente" : info.ausentes > 0 ? "cubierto" : "nada";
            var cuenta = !info ? "…" : sinClases ? "–" : String(info.ausentes);
            var aria = DIAS_LARGO[d.getDay()] + " " + d.getDate() + " de " + MESES_LARGO[d.getMonth()]
                + (!info ? "" : sinClases ? ", sin clases" : ", " + info.ausentes + (info.ausentes === 1 ? " docente ausente" : " docentes ausentes")
                   + (info.sinCubrir ? ", " + info.sinCubrir + " clases sin cubrir" : ""));
            html += '<button type="button" class="sus-dia' + (f === estado.fecha ? " activo" : "") + (sinClases ? " sin-clases" : "") + (f === HOY ? " hoy" : "")
                + '" data-fecha="' + f + '" aria-label="' + esc(aria) + '"' + (f === estado.fecha ? ' aria-current="date"' : "") + ">"
                + '<span class="sus-dia-nombre">' + DIAS[d.getDay()].toUpperCase() + "</span>"
                + '<span class="sus-dia-numero">' + d.getDate() + "</span>"
                + '<span class="sus-dia-cuenta sus-dia-' + tono + '">' + cuenta + "</span></button>";
        }
        $("#sus-semana").html(html);
    }
    $("#sus-semana").on("click", ".sus-dia", function () { irA(String($(this).data("fecha"))); });
    $("#sus-semana-anterior").on("click", function () { irA(sumarDias(estado.fecha, -7)); });
    $("#sus-semana-siguiente").on("click", function () { irA(sumarDias(estado.fecha, 7)); });

    function agrupar(filas) {
        var orden = [], por = {};
        filas.forEach(function (x) {
            var k = x.Emp_IdAusente;
            if (!por[k]) {
                por[k] = { id: k, nombre: x.Ausente, origen: x.Origen, origenId: x.OrigenId, detalle: x.Detalle, clases: [] };
                orden.push(por[k]);
            }
            if (x.Hor_Id) por[k].clases.push(x);
        });
        orden.forEach(function (d) {
            d.cubiertas = d.clases.filter(function (c) { return c.Sus_Id; }).length;
            d.cerradas = d.clases.filter(function (c) { return !c.Sus_Id && c.Cierre; }).length;
            d.pendientes = d.clases.length - d.cubiertas - d.cerradas;
            d.texto = normalizar([d.nombre].concat(d.clases.map(function (c) { return c.Materia + " " + grupo(c) + " " + (c.Suplente || ""); })).join(" "));
        });
        return orden;
    }

    function pintarDia() {
        var r = estado.datos, filas = r.filas || [], mes = r.mes || {};
        var docentes = agrupar(filas);
        var clases = filas.filter(function (x) { return x.Hor_Id; });
        var sinCubrir = clases.filter(function (x) { return !x.Sus_Id && !x.Cierre; }).length;
        var cubiertas = clases.filter(function (x) { return x.Sus_Id; }).length;

        $("#sus-titulo").text(r.titulo || "");
        $("#kpi-1").text(TODAS ? docentes.length : (r.cubro || []).length);
        $("#kpi-2").text(sinCubrir);
        $("#kpi-3").text(cubiertas);
        $("#kpi-4").text(horas(mes.MinutosMes));
        $("#kpi-4-titulo").text((TODAS ? "Horas cubiertas en " : "Horas que cubrí en ") + (r.mesNombre || "el mes"));
        $("#kpi-4-texto").text((mes.ClasesMes || 0) + (mes.ClasesMes === 1 ? " clase" : " clases")
            + (TODAS ? " · " + (mes.SuplentesMes || 0) + " suplentes distintos" : " cubiertas este mes"));

        // Chips junto al título: Hoy / Hace N días / En N días + Sin clases / Fin de semana.
        var dif = diasEntre(HOY, estado.fecha), chips = [];
        chips.push(dif === 0 ? '<span class="badge outline-badge-primary mr-1">Hoy</span>'
            : '<span class="badge outline-badge-secondary mr-1">' + (dif < 0 ? "Hace " + (-dif) + (dif === -1 ? " día" : " días") : "En " + dif + (dif === 1 ? " día" : " días")) + "</span>");
        if (r.sinClases) chips.push('<span class="badge outline-badge-info mr-1">Sin clases</span>');
        else if (r.esFinDeSemana) chips.push('<span class="badge outline-badge-info mr-1">Fin de semana</span>');
        $("#sus-chips").html(chips.join(""));

        var fueraDeRango = ASIGNA && estado.fecha < sumarDias(HOY, -7);
        estado.fueraDeRango = fueraDeRango;
        var avisos = [];
        if (avisoInicio) { avisos.push({ texto: avisoInicio }); avisoInicio = ""; }
        if (!r.sinClases) {
            var cierres = {};
            clases.forEach(function (x) { if (x.Cierre) cierres[x.Cierre] = 1; });
            Object.keys(cierres).forEach(function (c) { avisos.push({ texto: "El colegio cierra este día por " + c + ": esas clases no necesitan suplente." }); });
            if (fueraDeRango) avisos.push({ fuerte: "Fecha fuera del rango.", texto: "Solo se registran sustituciones de hasta 7 días atrás. Una sustitución de una clase que ya pasó no se cancela (queda para el pago de horas)." });
            else if (r.esPasado && ASIGNA) avisos.push({ fuerte: "Día pasado.", texto: "Una sustitución de una clase que ya pasó no se cancela (queda para el pago de horas)." });
        }
        var $av = $("#sus-aviso");
        if (avisos.length) {
            $av.html('<i class="bi bi-info-circle mr-2" aria-hidden="true"></i><div>' + avisos.map(function (a) {
                return "<div>" + (a.fuerte ? "<strong>" + esc(a.fuerte) + "</strong> " : "") + esc(a.texto) + "</div>";
            }).join("") + "</div>").removeAttr("hidden");
        } else $av.attr("hidden", true).empty();

        // Sin clases o fuera de los 7 días no se marca ausente (el servidor también lo rechaza).
        var nota = r.sinClases ? "No hay clases este día" : fueraDeRango ? "Disponible solo hasta 7 días atrás" : "";
        $("#sus-marcar").prop("disabled", !!nota);
        $("#sus-marcar-nota").text(nota).prop("hidden", !nota);

        var apagado = !!r.sinClases || (r.esFinDeSemana && !clases.length);
        $("#sus-kpis").toggleClass("sus-kpis-apagados", apagado);

        if (!TODAS) pintarPropias(r);
        estado.docentes = docentes;
        pintarTarjetas();
    }

    var FILTROS = {
        todos: function () { return true; },
        pendientes: function (d) { return d.pendientes > 0; },
        cubiertas: function (d) { return d.cubiertas > 0; }
    };

    function bloqueVacio(icono, titulo, texto, botones) {
        return '<div class="col-12"><section class="statbox widget box box-shadow"><div class="widget-content widget-content-area sus-vacio">'
            + '<span class="sus-vacio-circulo" aria-hidden="true"><i class="bi ' + icono + '"></i></span>'
            + '<h5 class="mt-3 mb-1">' + esc(titulo) + "</h5>"
            + (texto ? '<p class="text-muted mb-0">' + esc(texto) + "</p>" : "")
            + (botones ? '<div class="d-flex flex-wrap justify-content-center mt-3">' + botones + "</div>" : "")
            + "</div></section></div>";
    }
    function botonIr(f, texto, principal) {
        return '<button type="button" class="btn ' + (principal ? "btn-primary" : "btn-light-primary") + ' m-1" data-ir="' + esc(f) + '">' + esc(texto)
            + (principal ? '<i class="bi bi-chevron-right ml-1" aria-hidden="true"></i>' : "") + "</button>";
    }

    function pintarTarjetas() {
        var r = estado.datos || {}, docentes = estado.docentes || [];
        var q = normalizar($("#sus-buscar").val());
        var pasa = FILTROS[estado.filtro] || FILTROS.todos;
        var lista = docentes.filter(function (d) { return (!q || d.texto.indexOf(q) >= 0) && pasa(d); })
            .sort(function (a, b) { return (b.pendientes > 0) - (a.pendientes > 0) || b.pendientes - a.pendientes || String(a.nombre).localeCompare(b.nombre); });
        $("#sus-total").text(docentes.length);
        var $c = $("#sus-ausentes");
        var irHoy = estado.fecha !== HOY ? botonIr(HOY, "Ir a hoy: " + diaLargo(HOY).replace(/ de [a-z]+$/, ""), false) : "";

        if (!docentes.length && r.sinClases) {
            $c.html(bloqueVacio("bi-calendar-x", "No hay clases este día", r.sinClases,
                (r.ultimoDiaClases ? botonIr(r.ultimoDiaClases, "Ir al último día de clases (" + r.ultimoDiaTexto + ")", true) : "") + irHoy));
            return;
        }
        if (!docentes.length && r.esFinDeSemana) {
            var nombre = diaLargo(estado.fecha).split(" ")[0];
            var lunes = lectivo(estado.fecha, 1);
            $c.html(bloqueVacio("bi-calendar-x", nombre.charAt(0).toUpperCase() + nombre.slice(1) + ": no hay clases",
                "El horario no tiene clases en fin de semana, así que nadie necesita suplente este día.",
                botonIr(lunes, "Ir al " + diaLargo(lunes), true) + irHoy));
            return;
        }
        if (!docentes.length) {
            $c.html(bloqueVacio("bi-emoji-smile", TODAS ? "Nadie falta este día" : "No tiene ausencias registradas este día", "", ""));
            return;
        }
        if (!lista.length) {
            $c.html(bloqueVacio("bi-search", estado.filtro !== "todos" && !q ? "Ningún docente con ese filtro" : "Ningún docente coincide", "",
                '<button type="button" class="btn btn-light-primary m-1" data-limpiar-filtro="1">Mostrar todos</button>'));
            return;
        }
        $c.html(lista.map(tarjeta).join(""));
    }

    function tarjeta(d) {
        var resumen = !d.clases.length ? "No tiene clases este día"
            : d.clases.length + (d.clases.length === 1 ? " clase" : " clases") + " · "
              + (d.pendientes ? d.pendientes + " sin cubrir" : d.cubiertas === d.clases.length ? "todas cubiertas" : d.cubiertas + " cubierta" + (d.cubiertas === 1 ? "" : "s"));
        var tonoResumen = d.pendientes ? "outline-badge-warning" : d.clases.length ? "outline-badge-success" : "outline-badge-secondary";
        var materias = [];
        d.clases.forEach(function (c) { if (c.Materia && materias.indexOf(c.Materia) < 0) materias.push(c.Materia); });
        var sub = (materias.length ? materias.slice(0, 2).join(", ") + (materias.length > 2 ? "…" : "") + " · " : "") + origenTexto(d.origen);
        var asignaHoy = ASIGNA && !estado.fueraDeRango;

        var filas = d.clases.map(function (c) {
            var estadoHtml, accion = "";
            if (c.Sus_Id) {
                estadoHtml = '<span class="badge outline-badge-success sus-chip"><i class="bi bi-check2 mr-1" aria-hidden="true"></i>Cubre ' + esc(c.Suplente) + "</span>";
                if (ASIGNA && c.PuedeCancelar)
                    accion = '<button type="button" class="btn btn-sm btn-link text-danger px-1" data-accion="cancelar" data-hor="' + c.Hor_Id + '">Cancelar</button>';
            } else if (c.Cierre) {
                estadoHtml = '<span class="badge outline-badge-secondary sus-chip">Sin clase · ' + esc(c.Cierre) + "</span>";
            } else {
                estadoHtml = '<span class="badge outline-badge-warning sus-chip"><i class="bi bi-exclamation-triangle mr-1" aria-hidden="true"></i>Sin suplente</span>';
                if (asignaHoy)
                    accion = '<button type="button" class="btn btn-sm btn-light-primary" data-accion="asignar" data-hor="' + c.Hor_Id + '">Asignar suplente</button>';
            }
            return '<div class="sus-clase">'
                + '<div class="sus-clase-hora"><span class="font-weight-bold">' + esc(rango(c.MinInicio, c.MinFin)) + "</span>"
                + (c.Aula ? '<span class="sus-sub">Aula ' + esc(c.Aula) + "</span>" : "") + "</div>"
                + '<div class="sus-clase-materia">' + esc(c.Materia) + ' <span class="text-muted">· ' + esc(grupo(c)) + "</span></div>"
                + '<div class="sus-clase-estado">' + estadoHtml + accion + "</div>"
                + "</div>";
        }).join("");
        var quitar = ASIGNA && d.origen === "manual" && d.origenId && d.cubiertas === 0
            ? '<div class="sus-clase"><button type="button" class="btn btn-link btn-sm text-danger px-0" data-accion="quitar" data-aud="' + d.origenId + '" data-emp="' + d.id + '">'
              + '<i class="bi bi-x-circle mr-1" aria-hidden="true"></i>Quitar ausencia (marcada por error)</button></div>'
            : "";
        return '<div class="col-12 layout-spacing">'
            + '<article class="statbox widget box box-shadow sus-docente" aria-label="' + esc(d.nombre) + '">'
            + '<div class="sus-docente-cab">'
            + '<span class="sus-avatar mr-3" aria-hidden="true">' + esc(iniciales(d.nombre)) + "</span>"
            + '<div class="mr-auto sus-min0"><h5 class="mb-0 sus-nombre">' + esc(d.nombre) + '</h5><span class="small text-muted">' + esc(sub) + "</span></div>"
            + '<span class="badge ' + tonoResumen + ' my-1 ml-2">' + esc(resumen) + "</span>"
            + "</div>"
            + (d.detalle ? '<p class="small text-muted mb-0 sus-detalle"><i class="bi bi-chat-left-text mr-1" aria-hidden="true"></i>' + esc(d.detalle) + "</p>" : "")
            + filas + quitar
            + "</article></div>";
    }

    function tablaPropias(lista, conFecha) {
        if (!lista.length) return "";
        return '<div class="table-responsive position-relative"><table class="table table-sm table-hover mb-0"><thead><tr>'
            + (conFecha ? '<th scope="col">Fecha</th>' : "")
            + '<th scope="col">Hora</th><th scope="col">Clase</th><th scope="col">En lugar de</th><th scope="col">Notas</th></tr></thead><tbody>'
            + lista.map(function (s) {
                return "<tr>" + (conFecha ? '<td class="text-nowrap">' + esc(fechaCorta(s.Sus_Fecha)) + "</td>" : "")
                    + '<td class="text-nowrap">' + esc(rango(s.MinInicio, s.MinFin)) + "</td>"
                    + '<td><span class="font-weight-bold">' + esc(s.Materia) + '</span><span class="sus-sub">' + esc(grupo(s)) + (s.Aula ? " · Aula " + esc(s.Aula) : "") + "</span></td>"
                    + "<td>" + esc(s.Ausente) + "</td>"
                    + '<td class="small">' + esc(s.Sus_Notas || "") + "</td></tr>";
            }).join("") + "</tbody></table></div>";
    }

    function pintarPropias(r) {
        var cubro = r.cubro || [], prox = r.proximas || [];
        $("#sus-cubro").html(cubro.length ? tablaPropias(cubro, false) : vacio("bi-cup-hot", "Este día no le toca cubrir ninguna clase."));
        $("#sus-proximas").html(prox.length ? tablaPropias(prox, true) : vacio("bi-calendar2-check", "No tiene sustituciones en las próximas dos semanas."));
    }

    $("#sus-anterior").on("click", function () { irA(lectivo(estado.fecha, -1)); });
    $("#sus-siguiente").on("click", function () { irA(lectivo(estado.fecha, 1)); });
    $("#sus-hoy").on("click", function () { irA(HOY); });
    $fecha.on("change", function () { irA($fecha.val()); });
    $("#sus-buscar").on("input", pintarTarjetas);

    /* Indicadores como filtro (solo quien ve todo): todos / solo pendientes / solo cubiertas. */
    function elegirFiltro(f) {
        estado.filtro = FILTROS[f] ? f : "todos";
        $("#sus-kpis [data-filtro]").each(function () {
            var $k = $(this), activo = $k.data("filtro") === estado.filtro, $t = $k.find(".sus-kpi-filtro");
            $k.toggleClass("sus-kpi-activo", activo).attr("aria-pressed", activo ? "true" : "false");
            $t.text(activo ? $t.data("activo") : $t.data("texto"));
        });
        pintarTarjetas();
    }
    $("#sus-kpis").on("click", "[data-filtro]", function () {
        var f = $(this).data("filtro");
        elegirFiltro(f === estado.filtro ? "todos" : f);
    }).on("keydown", "[data-filtro]", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $(this).trigger("click"); }
    });
    $("#sus-ausentes").on("click", "[data-limpiar-filtro]", function () { $("#sus-buscar").val(""); elegirFiltro("todos"); });
    $("#sus-ir-historial").on("click", function (e) { e.preventDefault(); $("#sus-tab-historial").tab("show"); });

    /* ───────────────────────────── asignar suplente ───────────────────────────── */

    var asig = { clase: null, lista: [], elegido: null, todos: false };
    var VISIBLES = 6;

    function abrirAsignar(horId) {
        var c = estado.clases[horId];
        if (!c) return;
        asig = { clase: c, lista: [], elegido: null, todos: false };
        $("#sus-asignar-clase").html(
            '<div class="d-flex flex-wrap align-items-center">'
            + '<div class="mr-auto"><div class="font-weight-bold">' + esc(c.Materia) + " · " + esc(grupo(c)) + "</div>"
            + '<div class="small text-muted">' + esc(fechaCorta(estado.fecha)) + " · " + esc(rango(c.MinInicio, c.MinFin))
            + (c.Aula ? " · Aula " + esc(c.Aula) : "") + "</div></div>"
            + '<div class="small text-right my-1">En lugar de <strong>' + esc(c.Ausente) + "</strong><br>" + origenBadge(c.Origen) + "</div></div>");
        $("#sus-notas").val("");
        $("#sus-buscar-suplente").val("");
        error($("#sus-asignar-error"), "");
        $("#sus-asignar-guardar").prop("disabled", true);
        $("#sus-sugerencias").html(vacio("bi-hourglass-split", "Buscando docentes libres…"));
        $("#sus-ver-todos").attr("hidden", true);
        $("#sus-modal-asignar").modal("show");
        cargarSugerencias();
    }

    function cargarSugerencias() {
        var c = asig.clase;
        $.getJSON(URL.sugerencias, { horId: c.Hor_Id, fecha: estado.fecha }).done(function (r) {
            asig.lista = (r && r.data) || [];
            if (asig.elegido && !asig.lista.some(function (x) { return x.Emp_Id === asig.elegido; })) asig.elegido = null;
            $("#sus-libres").text(asig.lista.length);
            pintarSugerencias();
        }).fail(function () { $("#sus-sugerencias").html(vacio("bi-wifi-off", "No se pudieron cargar los docentes libres.")); });
    }

    function razones(x, c) {
        var b = [];
        if (x.SabeMateria) b.push('<span class="badge outline-badge-success">Sabe dar ' + esc(c.Materia) + "</span>");
        if (x.MismoGrupo) b.push('<span class="badge outline-badge-info">Da clases a ' + esc([c.Grado, c.Seccion].filter(Boolean).join(" ")) + "</span>");
        else if (x.MismoGrado) b.push('<span class="badge outline-badge-info">Da clases en ' + esc(c.Grado) + "</span>");
        if (!b.length) b.push('<span class="badge outline-badge-secondary">Libre a esa hora</span>');
        return b.join(" ");
    }

    function pintarSugerencias() {
        var c = asig.clase, q = normalizar($("#sus-buscar-suplente").val());
        var lista = asig.lista.filter(function (x) { return !q || normalizar(x.Nombre).indexOf(q) >= 0; });
        var mostrar = q || asig.todos ? lista : lista.slice(0, VISIBLES);
        var $l = $("#sus-sugerencias");
        if (!asig.lista.length) {
            $l.html(vacio("bi-person-slash", "No hay docentes libres y presentes a esa hora."));
        } else if (!lista.length) {
            $l.html(vacio("bi-search", "Ningún docente libre coincide con la búsqueda."));
        } else {
            $l.html(mostrar.map(function (x) {
                var activo = x.Emp_Id === asig.elegido;
                return '<button type="button" class="list-group-item list-group-item-action sus-opcion' + (activo ? " active" : "") + '" role="radio" aria-checked="' + activo + '" data-emp="' + x.Emp_Id + '">'
                    + '<div class="d-flex align-items-center flex-wrap">'
                    + '<span class="sus-avatar sus-avatar-sm mr-2" aria-hidden="true">' + esc(iniciales(x.Nombre)) + "</span>"
                    + '<div class="mr-auto sus-min0"><div class="font-weight-bold">' + esc(x.Nombre)
                    + (x.Orden === 1 ? ' <span class="badge badge-primary ml-1">Sugerido</span>' : "") + "</div>"
                    + '<div class="small sus-sub-opcion">' + x.ClasesDia + (x.ClasesDia === 1 ? " clase" : " clases") + " ese día · "
                    + x.SustitucionesMes + (x.SustitucionesMes === 1 ? " sustitución" : " sustituciones") + " este mes</div></div>"
                    + '<div class="my-1 ml-2 text-right">' + razones(x, c) + "</div>"
                    + "</div></button>";
            }).join(""));
        }
        var $todos = $("#sus-ver-todos");
        if (!q && !asig.todos && lista.length > VISIBLES) $todos.text("Mostrar todos los libres (" + lista.length + ")").removeAttr("hidden");
        else $todos.attr("hidden", true);
        $("#sus-asignar-guardar").prop("disabled", !asig.elegido);
    }

    $("#sus-sugerencias").on("click", ".sus-opcion", function () {
        asig.elegido = +$(this).data("emp");
        pintarSugerencias();
    });
    $("#sus-buscar-suplente").on("input", pintarSugerencias);
    $("#sus-ver-todos").on("click", function () { asig.todos = true; pintarSugerencias(); });

    $("#sus-asignar-guardar").on("click", function () {
        var $b = $(this);
        if (!asig.elegido) return;
        $b.prop("disabled", true);
        enviar(URL.asignar, {
            Hor_Id: asig.clase.Hor_Id, Sus_Fecha: estado.fecha, Emp_IdSuplente: asig.elegido,
            Sus_Notas: $("#sus-notas").val()
        }).done(function (r) {
            if (r && r.success) {
                $("#sus-modal-asignar").modal("hide");
                avisar("success", r.message || "Se asignó el suplente.");
                cargarDia(true);
            } else {
                error($("#sus-asignar-error"), (r && r.message) || "No se pudo asignar el suplente.");
                cargarSugerencias();   // pudo cambiar la disponibilidad mientras tanto
            }
        }).fail(function () {
            error($("#sus-asignar-error"), "No se pudo conectar con el servidor. Intente de nuevo.");
            $b.prop("disabled", false);
        });
    });

    /* ───────────────────────────── confirmar: cancelar / quitar ───────────────────────────── */

    var confirmar = null;
    function abrirConfirmar(op) {
        confirmar = op;
        $("#sus-confirmar-titulo").text(op.titulo);
        $("#sus-confirmar-texto").text(op.texto);
        $("#sus-confirmar-motivo").val("");
        $("#sus-confirmar-motivo-grupo").toggle(!!op.conMotivo);
        $("#sus-confirmar-ok").text(op.boton).prop("disabled", false);
        error($("#sus-confirmar-error"), "");
        $("#sus-modal-confirmar").modal("show");
    }
    $("#sus-confirmar-ok").on("click", function () {
        if (!confirmar) return;
        var $b = $(this).prop("disabled", true);
        var datos = confirmar.datos();
        enviar(confirmar.url, datos).done(function (r) {
            if (r && r.success) {
                $("#sus-modal-confirmar").modal("hide");
                avisar("success", r.message || "Listo.");
                cargarDia(true);
            } else {
                error($("#sus-confirmar-error"), (r && r.message) || "No se pudo completar.");
                $b.prop("disabled", false);
            }
        }).fail(function () {
            error($("#sus-confirmar-error"), "No se pudo conectar con el servidor. Intente de nuevo.");
            $b.prop("disabled", false);
        });
    });

    $("#sus-ausentes").on("click", "[data-accion]", function () {
        var $b = $(this), accion = $b.data("accion");
        if (accion === "asignar") { abrirAsignar(+$b.data("hor")); return; }
        if (accion === "cancelar") {
            var c = estado.clases[+$b.data("hor")];
            if (!c) return;
            abrirConfirmar({
                titulo: "Cancelar sustitución", boton: "Cancelar sustitución", conMotivo: true, url: URL.cancelar,
                texto: "¿Cancelar la sustitución de " + c.Materia + " (" + grupo(c) + ") de " + rango(c.MinInicio, c.MinFin)
                    + "? " + c.Suplente + " ya no la cubrirá y la clase vuelve a quedar sin cubrir.",
                datos: function () { return { Sus_Id: c.Sus_Id, Motivo: $("#sus-confirmar-motivo").val() }; }
            });
            return;
        }
        if (accion === "quitar") {
            var aud = +$b.data("aud"), emp = +$b.data("emp");
            var d = (estado.docentes || []).filter(function (x) { return x.id === emp; })[0];
            abrirConfirmar({
                titulo: "Quitar ausencia", boton: "Quitar ausencia", conMotivo: false, url: URL.quitar,
                texto: "¿Quitar la ausencia de " + (d ? d.nombre : "este docente") + " del " + fechaCorta(estado.fecha)
                    + "? Úselo solo si se marcó por error.",
                datos: function () { return { Aud_Id: aud }; }
            });
        }
    });

    /* ───────────────────────────── marcar docente ausente ───────────────────────────── */

    var aus = { lista: [], elegido: null };
    function cargarDocentes() {
        var f = $("#sus-aus-fecha").val();
        aus.elegido = null;
        $("#sus-aus-lista").html(vacio("bi-hourglass-split", "Cargando docentes…"));
        $.getJSON(URL.docentes, { fecha: f }).done(function (r) {
            aus.lista = (r && r.data) || [];
            pintarDocentes();
        }).fail(function () { $("#sus-aus-lista").html(vacio("bi-wifi-off", "No se pudieron cargar los docentes.")); });
    }
    function pintarDocentes() {
        var q = normalizar($("#sus-aus-buscar").val());
        var lista = aus.lista.filter(function (x) { return !q || normalizar(x.Nombre).indexOf(q) >= 0; });
        var total = lista.length;
        lista = lista.slice(0, 40);
        $("#sus-aus-lista").html(lista.length ? lista.map(function (x) {
            var ya = !!x.AusenteOrigen, activo = x.Emp_Id === aus.elegido;
            return '<button type="button" class="list-group-item list-group-item-action sus-opcion' + (activo ? " active" : "") + '" role="radio" aria-checked="' + activo + '"'
                + (ya ? ' disabled aria-disabled="true"' : "") + ' data-emp="' + x.Emp_Id + '">'
                + '<div class="d-flex align-items-center"><span class="mr-auto">' + esc(x.Nombre) + "</span>"
                + '<span class="small sus-sub-opcion text-nowrap ml-2">'
                + (ya ? "Ya figura ausente (" + esc(origenTexto(x.AusenteOrigen).toLowerCase()) + ")"
                      : (x.ClasesDia ? x.ClasesDia + (x.ClasesDia === 1 ? " clase" : " clases") + " ese día" : "Sin clases ese día"))
                + "</span></div></button>";
        }).join("") + (total > lista.length ? '<div class="list-group-item small text-muted">Escriba para ver los demás (' + (total - lista.length) + " más).</div>" : "")
            : vacio("bi-search", "Ningún docente coincide."));
    }
    $("#sus-marcar").on("click", function () {
        $("#sus-aus-fecha").val(estado.fecha);
        $("#sus-aus-buscar").val("");
        $("#sus-aus-motivo").val("");
        error($("#sus-ausente-error"), "");
        $("#sus-ausente-guardar").prop("disabled", false);
        $("#sus-modal-ausente").modal("show");
        cargarDocentes();
    });
    $("#sus-aus-fecha").on("change", cargarDocentes);
    $("#sus-aus-buscar").on("input", pintarDocentes);
    $("#sus-aus-lista").on("click", ".sus-opcion:not([disabled])", function () {
        aus.elegido = +$(this).data("emp");
        pintarDocentes();
    });
    $("#sus-ausente-guardar").on("click", function () {
        var f = $("#sus-aus-fecha").val(), motivo = $.trim($("#sus-aus-motivo").val());
        if (!aus.elegido) { error($("#sus-ausente-error"), "Elija al docente."); return; }
        if (!motivo) { error($("#sus-ausente-error"), "Escriba el motivo de la ausencia."); $("#sus-aus-motivo").trigger("focus"); return; }
        var $b = $(this).prop("disabled", true);
        enviar(URL.marcar, { Emp_Id: aus.elegido, Aud_Fecha: f, Aud_Motivo: motivo }).done(function (r) {
            if (r && r.success) {
                $("#sus-modal-ausente").modal("hide");
                avisar("success", r.message || "Se marcó al docente ausente.");
                irA(f, true);
            } else {
                error($("#sus-ausente-error"), (r && r.message) || "No se pudo marcar la ausencia.");
                $b.prop("disabled", false);
            }
        }).fail(function () {
            error($("#sus-ausente-error"), "No se pudo conectar con el servidor. Intente de nuevo.");
            $b.prop("disabled", false);
        });
    });

    /* ───────────────────────────── historial ───────────────────────────── */

    var tabla = null, filasHist = [];
    var ESTADOS = { asignada: { texto: "Vigente", clase: "badge-success" }, cancelada: { texto: "Cancelada", clase: "badge-dark" } };

    function urlHistorial() {
        return URL.historial + "?desde=" + encodeURIComponent($("#sus-desde").val()) + "&hasta=" + encodeURIComponent($("#sus-hasta").val());
    }
    function rangoValido() {
        var d = $("#sus-desde").val(), h = $("#sus-hasta").val();
        if (!d || !h) return "Indique las dos fechas.";
        if (h < d) return "La fecha final no puede ser antes de la inicial.";
        if ((new Date(h) - new Date(d)) / 86400000 > 400) return "El rango admite hasta 400 días.";
        return null;
    }
    function suplenteElegido() { return $("#sus-suplente").val(); }
    function incluirCanceladas() { return $("#sus-canceladas").is(":checked"); }

    function pintarTotales() {
        var sup = suplenteElegido(), por = {}, orden = [];
        filasHist.forEach(function (s) {
            if (s.Sus_Estado !== "asignada") return;
            if (sup && String(s.Emp_IdSuplente) !== sup) return;
            if (!por[s.Emp_IdSuplente]) { por[s.Emp_IdSuplente] = { nombre: s.Suplente, clases: 0, min: 0 }; orden.push(por[s.Emp_IdSuplente]); }
            por[s.Emp_IdSuplente].clases++;
            por[s.Emp_IdSuplente].min += s.Sus_Minutos || 0;
        });
        orden.sort(function (a, b) { return b.min - a.min || a.nombre.localeCompare(b.nombre); });
        var tc = 0, tm = 0;
        $("#sus-totales").html(orden.length ? orden.map(function (x) {
            tc += x.clases; tm += x.min;
            return "<tr><td>" + esc(x.nombre) + '</td><td class="text-right">' + x.clases + '</td><td class="text-right">' + horas(x.min) + "</td></tr>";
        }).join("") : '<tr><td colspan="3" class="text-center text-muted py-3">Sin sustituciones en el rango.</td></tr>');
        $("#sus-totales-pie").html(orden.length
            ? '<tr class="font-weight-bold"><td>Total</td><td class="text-right">' + tc + '</td><td class="text-right">' + horas(tm) + "</td></tr>" : "");
    }

    function llenarSuplentes() {
        var $s = $("#sus-suplente"), actual = $s.val(), vistos = {}, ops = [];
        filasHist.forEach(function (s) { if (!vistos[s.Emp_IdSuplente]) { vistos[s.Emp_IdSuplente] = 1; ops.push({ id: s.Emp_IdSuplente, nombre: s.Suplente }); } });
        ops.sort(function (a, b) { return a.nombre.localeCompare(b.nombre); });
        $s.html('<option value="">Todos</option>' + ops.map(function (o) { return '<option value="' + o.id + '">' + esc(o.nombre) + "</option>"; }).join(""));
        if (actual && vistos[actual]) $s.val(actual);
    }

    function crearTabla() {
        tabla = GcTabla.crear({
            elemento: "#tabla-sustituciones", nombre: "sustituciones", url: urlHistorial(),
            archivo: "sustituciones", tituloPdf: "Sustituciones de docentes",
            vacio: "No hay sustituciones en el rango.",
            buscarEn: ["Materia", "Grupo", "Ausente", "Suplente", "OrigenTexto", "Sus_Notas"],
            ocultas: ["Aula", "Sus_Notas", "RegistradoPor", "Sus_MotivoCancelacion"],
            filtroExtra: function (s) {
                var sup = suplenteElegido();
                return (incluirCanceladas() || s.Sus_Estado === "asignada") && (!sup || String(s.Emp_IdSuplente) === sup);
            },
            alCargar: function (filas) {
                filasHist = filas || [];
                llenarSuplentes();
                pintarTotales();
                tabla && tabla.filtrar();
                contar();
            },
            formatoFila: function (fila) { if (fila.getData().Sus_Estado === "cancelada") fila.getElement().classList.add("sus-cancelada"); },
            columnas: [
                { title: "Fecha", field: "Sus_Fecha", mutator: function (v) { return iso(v); }, formatter: function (c) { return esc(fechaCorta(c.getValue()).replace(/ \d{4}$/, "")); }, minWidth: 115 },
                { title: "Hora", field: "Hora", mutator: function (v, d) { return rango(d.MinInicio, d.MinFin); }, headerSort: false, minWidth: 165 },
                { title: "Materia", field: "Materia", minWidth: 130 },
                { title: "Grado y sección", field: "Grupo", mutator: function (v, d) { return grupo(d); }, minWidth: 150 },
                { title: "Aula", field: "Aula" },
                { title: "Docente ausente", field: "Ausente", minWidth: 150 },
                { title: "Suplente", field: "Suplente", minWidth: 150 },
                { title: "Origen", field: "OrigenTexto", mutator: function (v, d) { return origenTexto(d.Sus_Origen); },
                  formatter: function (c) { return origenBadge(c.getData().Sus_Origen); }, minWidth: 140 },
                { title: "Horas", field: "Horas", mutator: function (v, d) { return Math.round((d.Sus_Minutos || 0) / 6) / 10; }, hozAlign: "right", width: 90 },
                { title: "Estado", field: "EstadoTexto", mutator: function (v, d) { return (ESTADOS[d.Sus_Estado] || { texto: d.Sus_Estado }).texto; },
                  formatter: function (c) { var e = ESTADOS[c.getData().Sus_Estado] || { texto: "", clase: "badge-secondary" }; return '<span class="badge ' + e.clase + '">' + esc(e.texto) + "</span>"; }, width: 110 },
                { title: "Notas", field: "Sus_Notas", formatter: function (c) { return esc(c.getValue() || ""); } },
                { title: "Motivo de cancelación", field: "Sus_MotivoCancelacion", formatter: function (c) { return esc(c.getValue() || ""); } },
                { title: "Registró", field: "RegistradoPor" }
            ]
        });
        tabla.tabla.on("dataFiltered", function (filtros, filas) { $("#sus-hist-total").text(filas.length); });
    }
    function contar() { if (tabla) setTimeout(function () { $("#sus-hist-total").text(tabla.tabla.getData("active").length); }, 0); }

    function recargarHistorial() {
        var problema = rangoValido();
        error($("#sus-rango-error"), problema);
        if (problema || !tabla) return;
        tabla.tabla.setData(urlHistorial());
    }

    $("#sus-tab-historial").on("shown.bs.tab", function () {
        if (!tabla) crearTabla(); else tabla.tabla.redraw(true);
    });
    $("#sus-desde, #sus-hasta").on("change", recargarHistorial);
    $("#sus-suplente").on("change", function () { pintarTotales(); tabla && tabla.filtrar(); });
    $("#sus-canceladas").on("change", function () { tabla && tabla.filtrar(); });
    $("[data-rango]").on("click", function () {
        var m = /^(\d{4})-(\d{2})/.exec(HOY), y = +m[1], mes = +m[2];
        if ($(this).data("rango") === "anterior") { mes -= 1; if (mes === 0) { mes = 12; y -= 1; } }
        var desde = y + "-" + ("0" + mes).slice(-2) + "-01";
        var fin = new Date(y, mes, 0).getDate();
        var hasta = $(this).data("rango") === "mes" ? HOY : y + "-" + ("0" + mes).slice(-2) + "-" + ("0" + fin).slice(-2);
        $("#sus-desde").val(desde); $("#sus-hasta").val(hasta);
        recargarHistorial();
    });
    $("#sus-exportar").on("click", function () {
        if (!tabla) crearTabla();
        tabla.tabla.download("xlsx", "sustituciones-" + $("#sus-desde").val() + "-a-" + $("#sus-hasta").val() + ".xlsx", { sheetName: "Sustituciones" }, "active");
    });


    /* ───────────────────────────── reporte por docente ───────────────────────────── */

    var tablaDoc = null, tablaPares = null;
    function aHoras(min) { return Math.round((min || 0) / 6) / 10; }
    function crearTablasReporte() {
        tablaDoc = GcTabla.crear({
            elemento: "#tabla-rep-docentes", nombre: "sus-rep-docentes", url: null, archivo: "horas-por-docente", tituloPdf: "Sustituciones: horas por docente",
            vacio: "Sin sustituciones en el rango.", buscarEn: ["Docente"],
            columnas: [
                { title: "Docente", field: "Docente", minWidth: 210 },
                { title: "Cubiertas", headerTooltip: "Clases que cubrió como suplente", field: "ClasesCubiertas", hozAlign: "right", width: 150 },
                { title: "Hrs. cubiertas", field: "HorasCubiertas", hozAlign: "right", width: 165 },
                { title: "Cedidas", headerTooltip: "Clases que le cubrieron a este docente", field: "ClasesCedidas", hozAlign: "right", width: 150 },
                { title: "Hrs. cedidas", field: "HorasCedidas", hozAlign: "right", width: 165 }
            ]
        });
        tablaPares = GcTabla.crear({
            elemento: "#tabla-rep-pares", nombre: "sus-rep-pares", url: null, archivo: "quien-cubrio-a-quien", tituloPdf: "Sustituciones: quién cubrió a quién",
            vacio: "Sin sustituciones en el rango.", buscarEn: ["Suplente", "Ausente"],
            columnas: [
                { title: "Suplente", field: "Suplente", minWidth: 240 },
                { title: "Cubrió a", field: "Ausente", minWidth: 240 },
                { title: "Clases", field: "Clases", hozAlign: "right", width: 110 },
                { title: "Horas", field: "Horas", hozAlign: "right", width: 110 }
            ]
        });
    }
    function generarReporte() {
        var d = $("#rep-desde").val(), h = $("#rep-hasta").val(), problema = null;
        if (!d || !h) problema = "Indique las dos fechas.";
        else if (h < d) problema = "La fecha final no puede ser antes de la inicial.";
        else if ((new Date(h) - new Date(d)) / 86400000 > 400) problema = "El rango admite hasta 400 días.";
        error($("#rep-error"), problema);
        if (problema) return;
        if (!tablaDoc) crearTablasReporte();
        $.getJSON($app.data("url-reporte"), { desde: d, hasta: h }).done(function (r) {
            if (!r || !r.success) { error($("#rep-error"), (r && r.message) || "No se pudo armar el reporte."); return; }
            var t = r.total || {};
            $("#rep-kpi-clases").text(t.Clases || 0); $("#rep-kpi-horas").text(t.Horas || 0); $("#rep-kpi-docentes").text((r.docentes || []).length);
            tablaDoc.tabla.setData(r.docentes || []); tablaPares.tabla.setData(r.pares || []);
            $("#rep-exportar-docentes, #rep-exportar-pares").prop("disabled", false);
        }).fail(function () { error($("#rep-error"), "No se pudo armar el reporte. Revise la conexión."); });
    }
    $("#sus-tab-reporte").on("shown.bs.tab", function () { if (!tablaDoc) generarReporte(); else { tablaDoc.tabla.redraw(true); tablaPares.tabla.redraw(true); } });
    $("#rep-generar").on("click", generarReporte);
    $("[data-rep-rango]").on("click", function () {
        var m = /^(\d{4})-(\d{2})/.exec(HOY), y = +m[1], mes = +m[2];
        if ($(this).data("rep-rango") === "anterior") { mes -= 1; if (mes === 0) { mes = 12; y -= 1; } }
        var fin = new Date(y, mes, 0).getDate();
        $("#rep-desde").val(y + "-" + ("0" + mes).slice(-2) + "-01");
        $("#rep-hasta").val($(this).data("rep-rango") === "mes" ? HOY : y + "-" + ("0" + mes).slice(-2) + "-" + ("0" + fin).slice(-2));
        generarReporte();
    });
    $("#rep-exportar-docentes").on("click", function () { tablaDoc.tabla.download("xlsx", "horas-por-docente-" + $("#rep-desde").val() + "-a-" + $("#rep-hasta").val() + ".xlsx", { sheetName: "Horas por docente" }, "active"); });
    $("#rep-exportar-pares").on("click", function () { tablaPares.tabla.download("xlsx", "quien-cubrio-a-quien-" + $("#rep-desde").val() + "-a-" + $("#rep-hasta").val() + ".xlsx", { sheetName: "Quién cubrió a quién" }, "active"); });

    if (!$("#sus-desde").val()) $("#sus-desde").val(INICIO_MES);
    cargarDia();
})(jQuery);
