// Asistencia del personal: resumen del año (% por empleado y mes, con alerta por inasistencias reiteradas)
// y registros del rango para exportar. Usa GcTabla (Excel / PDF / CSV incluidos).
var AsistenciaResumen = (function () {
    var obj = {}, cfg = {}, tablaRes = null, tablaReg = null;
    var MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

    function esc(t) { return $("<div>").text(t == null ? "" : String(t)).html(); }
    function umbral() { return Math.max(1, parseInt($("#res-umbral").val(), 10) || 3); }

    function urlResumen() {
        return cfg.urlResumen + "?anio=" + ($("#res-anio").val() || new Date().getFullYear()) +
            "&carId=" + ($("#res-cargo").val() || "") + "&umbral=" + umbral();
    }

    function columnasMes() {
        return MESES.map(function (m, i) {
            var n = i + 1;
            return {
                title: m, field: "M" + n, hozAlign: "center", width: 74,
                formatter: function (c) {
                    var v = c.getValue(), d = c.getData();
                    if (v == null) return '<span class="text-muted">—</span>';
                    var aus = d["A" + n] || 0;
                    var cls = aus >= umbral() ? "badge-danger" : (v >= 95 ? "badge-success" : (v >= 85 ? "badge-warning" : "badge-danger"));
                    return '<span class="badge ' + cls + '" title="' + aus + ' ausencia(s)">' + v + '%</span>';
                }
            };
        });
    }

    function pintarKpis(filas) {
        var con = filas.filter(function (f) { return f.Alerta; }).length;
        var aus = filas.reduce(function (s, f) { return s + (f.Ausencias || 0); }, 0);
        var conPct = filas.filter(function (f) { return f.Porcentaje != null; });
        var prom = conPct.length ? Math.round(10 * conPct.reduce(function (s, f) { return s + f.Porcentaje; }, 0) / conPct.length) / 10 : null;
        function k(v, t, cls) { return '<div class="col-6 col-md-3 mb-3"><div class="statbox widget box box-shadow p-3 text-center"><div class="h3 mb-0 ' + cls + '">' + v + '</div><small class="text-muted">' + t + '</small></div></div>'; }
        $("#res-kpis").html(
            k(filas.length, "empleados con registros", "text-primary") +
            k(prom == null ? "—" : prom + "%", "asistencia promedio del año", "text-success") +
            k(aus, "ausencias en el año", "text-warning") +
            k(con, "con inasistencias reiteradas", con ? "text-danger" : "text-muted"));
    }

    function crearResumen() {
        $("#tabla-resumen").empty();
        tablaRes = GcTabla.crear({
            elemento: "#tabla-resumen", nombre: "asistencia-resumen", url: urlResumen(),
            archivo: "asistencia_personal_" + ($("#res-anio").val() || ""), tituloPdf: "Resumen de asistencia del personal " + ($("#res-anio").val() || ""),
            vacio: "No hay registros de asistencia en ese año.",
            buscarEn: ["Empleado", "Cargo", "Codigo"],
            ocultas: ["Codigo", "Presentes", "Tardanzas", "Permisos"],
            filtroExtra: function (f) { return !$("#res-solo-alerta").is(":checked") || f.Alerta; },
            alCargar: function (filas) { pintarKpis(filas || []); },
            columnas: [
                { title: "Código", field: "Codigo", width: 90 },
                { title: "Empleado", field: "Empleado", minWidth: 170, frozen: true },
                { title: "Cargo", field: "Cargo", minWidth: 120 }
            ].concat(columnasMes()).concat([
                { title: "Presentes", field: "Presentes", hozAlign: "right", width: 90 },
                { title: "Tardanzas", field: "Tardanzas", hozAlign: "right", width: 90 },
                { title: "Ausencias", field: "Ausencias", hozAlign: "right", width: 95 },
                { title: "Permisos", field: "Permisos", hozAlign: "right", width: 90 },
                { title: "% año", field: "Porcentaje", hozAlign: "right", width: 85, formatter: function (c) { return c.getValue() == null ? "—" : c.getValue() + "%"; } },
                { title: "Alerta", field: "MesesAlerta", minWidth: 190,
                  formatter: function (c) {
                      var d = c.getData();
                      return d.Alerta ? '<span class="badge badge-danger"><i class="bi bi-exclamation-triangle mr-1"></i>' + esc(d.MesesAlerta) + '</span>' : '<span class="text-muted">Sin alertas</span>';
                  },
                  accessorDownload: function (v, d) { return d.Alerta ? "Ausencias reiteradas: " + d.MesesAlerta : "Sin alertas"; } }
            ])
        });
    }

    function hoyIso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }

    function crearRegistros() {
        var url = cfg.urlRegistros + "?FechaDesde=" + ($("#reg-desde").val() || "") + "&FechaHasta=" + ($("#reg-hasta").val() || "");
        $("#tabla-registros").empty();
        tablaReg = GcTabla.crear({
            elemento: "#tabla-registros", nombre: "asistencia-registros", url: url,
            archivo: "asistencia_registros", tituloPdf: "Registros de asistencia del personal",
            vacio: "No hay registros en el rango.",
            buscarEn: ["NombreEmpleado", "Emp_Codigo", "AsiEmp_Tipo", "AsiEmp_Observacion"],
            columnas: [
                { title: "Fecha", field: "AsiEmp_Fecha", formatter: function (c) { var v = c.getValue() || ""; return v.length >= 10 ? v.substring(8, 10) + "/" + v.substring(5, 7) + "/" + v.substring(0, 4) : v; },
                  accessorDownload: function (v) { v = v || ""; return v.length >= 10 ? v.substring(8, 10) + "/" + v.substring(5, 7) + "/" + v.substring(0, 4) : v; }, width: 110 },
                { title: "Código", field: "Emp_Codigo", width: 90 },
                { title: "Empleado", field: "NombreEmpleado", minWidth: 200 },
                { title: "Tipo", field: "AsiEmp_Tipo", width: 120,
                  formatter: function (c) { var v = c.getValue(); var cls = { Presente: "badge-success", Ausente: "badge-danger", Tardanza: "badge-warning", Permiso: "badge-info" }[v] || "badge-secondary"; return '<span class="badge ' + cls + '">' + esc(v) + '</span>'; } },
                { title: "Observación", field: "AsiEmp_Observacion", minWidth: 180 }
            ]
        });
    }

    obj.init = function (config) {
        cfg = config;
        $("#res-anio").val(new Date().getFullYear());
        var h = new Date();
        $("#reg-hasta").val(hoyIso(h));
        $("#reg-desde").val(hoyIso(new Date(h.getFullYear(), h.getMonth(), 1)));

        $.getJSON(cfg.urlDropdowns, function (d) {
            (d.cargos || []).forEach(function (c) { $("#res-cargo").append('<option value="' + c.id + '">' + esc(c.texto) + '</option>'); });
        });

        $("#link-resumen").one("shown.bs.tab", crearResumen);
        $("#link-registros").one("shown.bs.tab", crearRegistros);
        $("#res-anio, #res-cargo, #res-umbral").on("change", function () { if (tablaRes) crearResumen(); });
        $("#res-solo-alerta").on("change", function () { tablaRes && tablaRes.filtrar(); });
        $("#reg-buscar").on("click", crearRegistros);
    };

    return obj;
}());
