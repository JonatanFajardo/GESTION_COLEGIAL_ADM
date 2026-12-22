/* Altas y bajas de alumnos: filtros (período, nivel → grado → sección), indicadores, resúmenes y lista de movimientos. */
var AltasBajas = (function ($) {
    "use strict";
    var cfg, tablas = {}, filtros = { niveles: [], grados: [], secciones: [] };

    function esc(t) { return $("<div>").text(t == null ? "" : t).html(); }

    function fechaCorta(v) {
        if (!v) return "";
        var d = new Date(v);
        return isNaN(d.getTime()) ? "" : ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear();
    }

    function parametros() {
        var p = { desde: $("#ab-desde").val(), hasta: $("#ab-hasta").val(),
                  nivId: $("#ab-nivel").val(), cunId: $("#ab-grado").val(), secId: $("#ab-seccion").val() };
        var q = [];
        Object.keys(p).forEach(function (k) { if (p[k]) q.push(k + "=" + encodeURIComponent(p[k])); });
        return q;
    }

    function urlResumen(por) { return cfg.urlResumen + "?" + ["por=" + por].concat(parametros()).join("&"); }
    function urlMovimientos() {
        var q = parametros();
        if ($("#ab-tipo").val()) q.push("tipo=" + $("#ab-tipo").val());
        if ($("#ab-motivo").val()) q.push("motivo=" + $("#ab-motivo").val());
        return cfg.urlMovimientos + "?" + q.join("&");
    }

    function llenar($sel, lista, vacio, desactivar) {
        var html = '<option value="">' + vacio + '</option>';
        lista.forEach(function (x) { html += '<option value="' + x.Id + '">' + esc(x.Texto) + "</option>"; });
        $sel.html(html).prop("disabled", desactivar);
    }

    function cascada() {
        llenar($("#ab-nivel"), filtros.niveles, "Todos los niveles", false);
        $("#ab-nivel").on("change", function () {
            var n = parseInt($(this).val(), 10);
            llenar($("#ab-seccion"), [], "Elija un grado primero", true);
            if (!n) { llenar($("#ab-grado"), [], "Elija un nivel primero", true); return; }
            llenar($("#ab-grado"), filtros.grados.filter(function (g) { return g.Padre === n; }), "Todos los grados", false);
        });
        $("#ab-grado").on("change", function () {
            if (!$(this).val()) { llenar($("#ab-seccion"), [], "Elija un grado primero", true); return; }
            llenar($("#ab-seccion"), filtros.secciones, "Todas las secciones", false);
        });
    }

    function columnasResumen(titulo, conAltas) {
        var cols = [{ title: titulo, field: "Etiqueta", minWidth: 200 }];
        if (conAltas) {
            cols.push({ title: "Altas", field: "Altas", hozAlign: "center", width: 100, sorter: "number" });
            cols.push({ title: "Reingresos", field: "Reingresos", hozAlign: "center", width: 120, sorter: "number" });
        }
        cols.push({ title: "Retiros", field: "Retiros", hozAlign: "center", width: 100, sorter: "number" });
        cols.push({ title: "Proporción", field: "Proporcion", headerSort: false, download: false, minWidth: 160,
            formatter: function (c) {
                var d = c.getData(), maxi = c.getTable()._abMax || 1;
                var v = conAltas ? Math.max(d.Altas, d.Retiros) : d.Retiros;
                return '<div class="est-barra' + (conAltas ? "" : " est-barra-rojo") + '"><span style="width:' + Math.round(v * 100 / maxi) + '%"></span></div>';
            } });
        return cols;
    }

    function calcularMax(filas, conAltas) {
        return Math.max.apply(null, [1].concat(filas.map(function (d) { return conAltas ? Math.max(d.Altas, d.Retiros) : d.Retiros; })));
    }

    function crearResumen(clave, por, titulo, conAltas, kpis) {
        tablas[clave] = GcTabla.crear({
            elemento: "#tabla-ab-" + clave, nombre: "altas-bajas-" + clave, url: urlResumen(por),
            archivo: "altas-y-bajas-" + clave, tituloPdf: "Altas y bajas por " + titulo.toLowerCase(),
            buscarEn: ["Etiqueta"], filasPorPagina: 50, vacio: "No hay movimientos con esos filtros.",
            columnas: columnasResumen(titulo, conAltas),
            alCargar: function (filas) {
                tablas[clave].tabla._abMax = calcularMax(filas, conAltas);
                if (kpis) kpis(filas);
                tablas[clave].tabla.redraw(true);
            }
        });
    }

    function kpis(filas) {
        var a = 0, r = 0, b = 0;
        filas.forEach(function (d) { a += d.Altas; r += d.Reingresos; b += d.Retiros; });
        $("#kpi-altas").text(a); $("#kpi-reingresos").text(r); $("#kpi-retiros").text(b);
        var neto = a + r - b;
        $("#kpi-neto").text((neto > 0 ? "+" : "") + neto);
    }

    function crearMovimientos() {
        tablas.mov = GcTabla.crear({
            elemento: "#tabla-ab-mov", nombre: "altas-bajas-mov", url: urlMovimientos(),
            archivo: "retiros-y-reingresos", tituloPdf: "Retiros y reingresos de alumnos",
            buscarEn: ["Alumno", "Identidad", "Grado", "Seccion", "MotivoTexto", "Mov_Observacion"],
            vacio: "No hay retiros ni reingresos con esos filtros.",
            columnas: [
                { title: "Fecha", field: "Mov_Fecha", width: 115, formatter: function (c) { return fechaCorta(c.getValue()); } },
                { title: "Alumno", field: "Alumno", minWidth: 190,
                  formatter: function (c) { return '<a href="' + $("#tabla-ab-mov").data("url-ficha") + "/" + c.getData().Alu_Id + '">' + esc(c.getValue()) + "</a>"; } },
                { title: "Movimiento", field: "TipoTexto", width: 130, hozAlign: "center",
                  formatter: function (c) { return '<span class="shadow-none badge ' + (c.getData().Mov_Tipo === "retiro" ? "badge-danger" : "badge-success") + '">' + esc(c.getValue()) + "</span>"; } },
                { title: "Motivo", field: "MotivoTexto", minWidth: 160 },
                { title: "Grado", field: "Grado", width: 120 },
                { title: "Sección", field: "Seccion", width: 100 },
                { title: "Observación", field: "Mov_Observacion", minWidth: 200 },
                { title: "Registró", field: "Registro", minWidth: 120 },
                { title: "Acciones", field: "Acciones", headerSort: false, download: false, hozAlign: "center", width: 130,
                  formatter: function (c) {
                      var d = c.getData();
                      if (!cfg.puedeRetirar || !d.PuedeReingresar) return "";
                      return '<button type="button" class="btn btn-sm btn-outline-primary" data-reingresar="' + d.Alu_Id + '" data-nombre="' + esc(d.Alumno) + '"><i class="bi bi-arrow-return-left mr-1"></i>Reingresar</button>';
                  } }
            ],
            alCargar: function (filas) { $("#ab-total-mov").text(filas.length); }
        });
    }

    function aplicar() {
        tablas.seccion.tabla.setData(urlResumen("seccion"));
        tablas.motivo.tabla.setData(urlResumen("motivo"));
        tablas.mes.tabla.setData(urlResumen("mes"));
        tablas.mov.tabla.setData(urlMovimientos());
    }

    function limpiar() {
        var hoy = new Date(), pad = function (n) { return ("0" + n).slice(-2); };
        $("#ab-desde").val(hoy.getFullYear() + "-01-01");
        $("#ab-hasta").val(hoy.getFullYear() + "-" + pad(hoy.getMonth() + 1) + "-" + pad(hoy.getDate()));
        $("#ab-nivel").val("").trigger("change");
        $("#ab-tipo").val(""); $("#ab-motivo").val("");
        aplicar();
    }

    function iniciar() {
        cascada();
        // Los indicadores salen del resumen por mes (todas las altas, reingresos y retiros del período).
        crearResumen("seccion", "seccion", "Sección", true, null);
        crearResumen("motivo", "motivo", "Motivo", false, null);
        crearResumen("mes", "mes", "Mes", true, kpis);
        crearMovimientos();

        $("#ab-aplicar").on("click", aplicar);
        $("#ab-limpiar").on("click", limpiar);
        $("#ab-tipo, #ab-motivo").on("change", function () { tablas.mov.tabla.setData(urlMovimientos()); });
        $('#ab-tabs a[data-toggle="tab"]').on("shown.bs.tab", function () {
            Object.keys(tablas).forEach(function (k) { tablas[k].tabla.redraw(true); });
        });
        $(document).data("movimiento-escuchado", true).on("alumno:movimiento", function () { aplicar(); });
    }

    return {
        init: function (c) {
            cfg = c;
            $.getJSON(cfg.urlFiltros).done(function (r) {
                (r.data || []).forEach(function (x) {
                    if (x.Tipo === "nivel") filtros.niveles.push(x);
                    else if (x.Tipo === "grado") filtros.grados.push(x);
                    else filtros.secciones.push(x);
                });
            }).always(function () { $(iniciar); });
        }
    };
})(jQuery);
