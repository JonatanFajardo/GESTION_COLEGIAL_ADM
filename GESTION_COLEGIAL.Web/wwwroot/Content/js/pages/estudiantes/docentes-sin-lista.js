/* Docentes sin pasar lista — filtros en cascada, indicadores, cumplimiento por docente y detalle clase por clase
   (GcTabla, exportable). El resumen sale de la API ya sumado; el detalle trae todas las clases si el rango es
   corto, o solo las que no pasaron lista si es largo. Todo texto se escapa antes de pintarlo. */
(function ($) {
    "use strict";

    var $raiz = $("#dsl-raiz");
    if (!$raiz.length || !$("#dsl-form").length) return;

    var URL = { datos: $raiz.data("url-datos"), resumen: $raiz.data("url-resumen") };
    var secciones = [];
    try { secciones = JSON.parse($raiz.attr("data-secciones") || "[]"); } catch (e) { secciones = []; }

    var $desde = $("#dsl-desde"), $hasta = $("#dsl-hasta"), $nivel = $("#dsl-nivel"), $grado = $("#dsl-grado"),
        $seccion = $("#dsl-seccion"), $docente = $("#dsl-docente"), $soloFaltas = $("#dsl-solo-faltas"), $error = $("#dsl-error");
    var DIA_MS = 86400000, MAX_DIAS = 62, DIAS_DETALLE_COMPLETO = 7;
    var tabla = null, opciones = null, docenteSel = null;

    function esc(s) {
        return String(s === null || s === undefined ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function num(n) { return (Number(n) || 0).toLocaleString("es-HN"); }
    function datosDe(r) { return (r && r.data) ? r.data : (Array.isArray(r) ? r : []); }

    var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    var DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
    function fecha(v) {
        var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
        if (!m) return "";
        var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
        return DIAS[d.getUTCDay()] + " " + (+m[3]) + " " + MESES[+m[2] - 1];
    }

    /* ───────────── Cascada Nivel → Grado → Sección ───────────── */
    function llenar($select, items, valor, texto, vacioConPadre, vacioSinPadre, hayPadre) {
        $select.empty().append($("<option>", { value: "", text: hayPadre ? vacioConPadre : vacioSinPadre }));
        if (hayPadre) {
            var vistos = {};
            items.forEach(function (it) {
                var v = it[valor];
                if (vistos[v]) return;
                vistos[v] = true;
                $select.append($("<option>", { value: v, text: it[texto] }));
            });
        }
        $select.prop("disabled", !hayPadre);
    }
    $nivel.on("change", function () {
        var niv = parseInt($nivel.val(), 10);
        var grados = secciones.filter(function (f) { return f.n === niv; }).sort(function (a, b) { return a.c - b.c; });
        llenar($grado, grados, "c", "cn", "Todos los grados", "Elija un nivel primero", !isNaN(niv));
        llenar($seccion, [], "s", "sn", "Todas las secciones", "Elija un grado primero", false);
    });
    $grado.on("change", function () {
        var niv = parseInt($nivel.val(), 10), cun = parseInt($grado.val(), 10);
        var lista = secciones.filter(function (f) { return f.n === niv && f.c === cun; })
                             .sort(function (a, b) { return String(a.sn).localeCompare(String(b.sn), "es"); });
        llenar($seccion, lista, "s", "sn", "Todas las secciones", "Elija un grado primero", !isNaN(cun));
    });

    /* ───────────── Fechas ───────────── */
    function leerFecha(v) {
        var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || "");
        return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
    }
    function validarFechas() {
        var d = leerFecha($desde.val()), h = leerFecha($hasta.val()), msg = "";
        if (isNaN(d) || isNaN(h)) msg = "Escriba las dos fechas.";
        else if (d > h) msg = "La fecha «Desde» tiene que ser anterior o igual a la fecha «Hasta».";
        else if ((h - d) / DIA_MS + 1 > MAX_DIAS) msg = "Elija un rango de " + MAX_DIAS + " días como máximo.";
        $error.text(msg);
        return msg === "";
    }
    $("#dsl-form").on("submit", function (e) { if (!validarFechas()) e.preventDefault(); });

    function parametros() {
        return {
            desde: $desde.val(), hasta: $hasta.val(),
            nivId: $nivel.val() || "", cunId: $grado.val() || "", seaId: $seccion.val() || "", empId: $docente.val() || ""
        };
    }

    /* ───────────── Resumen por docente ───────────── */
    function pintarResumen(filas) {
        var clases = 0, paso = 0, no = 0, aus = 0, pen = 0, docNo = 0;
        filas.forEach(function (f) {
            clases += f.Pasaron + f.NoPasaron; paso += f.Pasaron; no += f.NoPasaron; aus += f.Ausentes; pen += f.Pendientes;
            if (f.NoPasaron > 0) docNo++;
        });
        $("#dsl-k-clases").text(num(clases));
        $("#dsl-k-clases-t").text(aus || pen ? "Aparte: " + num(aus) + " de docentes ausentes y " + num(pen) + " que aún no empiezan" : "Sin contar docentes ausentes");
        $("#dsl-k-paso").text(num(paso));
        $("#dsl-k-paso-t").text(clases ? (Math.round(1000 * paso / clases) / 10).toLocaleString("es-HN") + " % de las clases" : "Sin clases en el rango");
        $("#dsl-k-faltan").text(num(no));
        $("#dsl-k-faltan-t").text(no ? "Pendientes de pasar lista" : "Todo al día");
        $("#dsl-k-docentes").text(num(docNo));
        $("#dsl-k-docentes-t").text("De " + num(filas.length) + " docente" + (filas.length === 1 ? "" : "s") + " con clases");

        var $tb = $("#dsl-resumen").empty();
        if (!filas.length) {
            $tb.append('<tr><td colspan="5" class="text-center text-muted">No hay clases con alumnos en este rango (fines de semana, feriados y cierres no cuentan).</td></tr>');
            return;
        }
        filas.forEach(function (f) {
            var contadas = f.Pasaron + f.NoPasaron;
            var p = contadas ? Math.round(1000 * f.Pasaron / contadas) / 10 : null;
            var clase = p === null ? "bg-secondary" : p >= 95 ? "bg-success" : p >= 70 ? "bg-warning" : "bg-danger";
            $tb.append('<tr data-emp="' + f.Emp_Id + '" tabindex="0" title="Ver solo las clases de este docente">' +
                '<td><strong>' + esc(f.Docente) + '</strong>' +
                (f.Ausentes ? '<span class="d-block small text-muted">' + f.Ausentes + ' clase' + (f.Ausentes === 1 ? '' : 's') + ' sin docente (ausente)</span>' : '') + '</td>' +
                '<td class="text-right">' + num(f.Clases) + '</td>' +
                '<td class="text-right">' + num(f.Pasaron) + '</td>' +
                '<td class="text-right">' + (f.NoPasaron ? '<span class="badge badge-danger">' + num(f.NoPasaron) + '</span>' : '0') + '</td>' +
                '<td class="dsl-barra-col"><div class="d-flex align-items-center"><div class="progress dsl-barra flex-grow-1 mr-2">' +
                '<div class="progress-bar ' + clase + '" style="width:' + (p || 0) + '%"></div></div><span class="small text-nowrap">' +
                (p === null ? '—' : p.toLocaleString("es-HN") + ' %') + '</span></div></td></tr>');
        });
        marcarSeleccion();
    }

    function marcarSeleccion() {
        $("#dsl-resumen tr").removeClass("dsl-fila-activa");
        if (docenteSel) $('#dsl-resumen tr[data-emp="' + docenteSel + '"]').addClass("dsl-fila-activa");
    }

    function alElegir($tr) {
        var id = parseInt($tr.data("emp"), 10);
        docenteSel = (docenteSel === id) ? null : id;
        marcarSeleccion();
        if (tabla) tabla.filtrar();
    }
    $("#dsl-resumen").on("click", "tr[data-emp]", function () { alElegir($(this)); });
    $("#dsl-resumen").on("keydown", "tr[data-emp]", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); alElegir($(this)); } });

    /* ───────────── Detalle ───────────── */
    var ESTADOS = {
        paso: { texto: "Pasó lista", clase: "badge-success" },
        no_paso: { texto: "No pasó lista", clase: "badge-danger" },
        ausente: { texto: "Docente ausente", clase: "badge-secondary" },
        pendiente: { texto: "Aún no empieza", clase: "badge-light" }
    };

    function pintarDetalle(soloFaltas) {
        var p = parametros();
        var url = URL.datos + "?" + $.param($.extend({}, p, { estado: soloFaltas ? "no_paso" : "" }));
        var archivo = "docentes-sin-lista-" + p.desde + "-a-" + p.hasta;
        var titulo = "Docentes sin pasar lista · " + p.desde + " a " + p.hasta;
        if (!tabla) {
            opciones = {
                elemento: "#dsl-tabla", nombre: "docentes-sin-lista", url: url, archivo: archivo, tituloPdf: titulo,
                vacio: "No hay clases con estos filtros.",
                buscarEn: ["Docente", "Seccion", "Grado", "Materia"],
                agrupar: [{ campos: ["Docente"], texto: "Docente" }, { campos: ["Fecha"], texto: "Día" }, { campos: ["Grado", "Seccion"], texto: "Grado → Sección" }],
                filtroExtra: function (f) { return !docenteSel || f.Emp_Id === docenteSel; },
                columnas: [
                    { title: "Día", field: "Fecha", width: 105, formatter: function (c) { return esc(fecha(c.getValue())); },
                      accessorDownload: function (v) { return fecha(v); } },
                    { title: "Hora", field: "HoraInicio", width: 130,
                      formatter: function (c) { var d = c.getData(); return esc(d.HoraInicio) + " – " + esc(d.HoraFin); },
                      accessorDownload: function (v, d) { return d.HoraInicio + " - " + d.HoraFin; } },
                    { title: "Docente", field: "Docente", width: 200, formatter: function (c) {
                        var d = c.getData();
                        return esc(d.Docente) + (d.EsSustitucion ? '<span class="d-block small text-muted">Cubre a ' + esc(d.Titular) + '</span>' : '');
                      }, accessorDownload: function (v, d) { return d.Docente + (d.EsSustitucion ? " (cubre a " + d.Titular + ")" : ""); } },
                    { title: "Grado", field: "Grado", width: 105 },
                    { title: "Sección", field: "Seccion", width: 80 },
                    { title: "Materia", field: "Materia", width: 160, formatter: "textarea" },
                    { title: "Alumnos", field: "Esperados", hozAlign: "right", width: 85 },
                    { title: "Con registro", field: "Registrados", hozAlign: "right", width: 100 },
                    { title: "Pase de lista", field: "Estado", width: 160,
                      formatter: function (c) {
                        var d = c.getData(), e = ESTADOS[d.Estado] || { texto: d.Estado, clase: "badge-secondary" };
                        return '<span class="badge ' + e.clase + '">' + esc(e.texto) + '</span>' + (d.Motivo ? '<span class="d-block small text-muted">' + esc(d.Motivo) + '</span>' : '');
                      },
                      accessorDownload: function (v, d) { return (ESTADOS[v] || { texto: v }).texto + (d.Motivo ? " (" + d.Motivo + ")" : ""); } }
                ]
            };
            tabla = GcTabla.crear(opciones);
        } else {
            opciones.archivo = archivo;
            opciones.tituloPdf = titulo;
            tabla.tabla.setData(url);
        }
    }

    function cargar() {
        if (!validarFechas()) return;
        var p = parametros();
        var dias = (leerFecha(p.hasta) - leerFecha(p.desde)) / DIA_MS + 1;
        var rangoLargo = dias > DIAS_DETALLE_COMPLETO;
        $("#dsl-solo-faltas").prop("checked", rangoLargo).prop("disabled", rangoLargo);
        $.getJSON(URL.resumen, p).done(function (r) { pintarResumen(datosDe(r)); })
            .fail(function () { $("#dsl-resumen").html('<tr><td colspan="5" class="text-center text-danger">No se pudo calcular el resumen. Recargue la página.</td></tr>'); });
        pintarDetalle(rangoLargo || $soloFaltas.is(":checked"));
    }

    $soloFaltas.on("change", function () { pintarDetalle($soloFaltas.is(":checked")); });
    $("#dsl-imprimir").on("click", function () { window.print(); });

    cargar();
}(jQuery));
