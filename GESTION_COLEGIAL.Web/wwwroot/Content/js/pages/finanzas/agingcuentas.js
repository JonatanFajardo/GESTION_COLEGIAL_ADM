var AgingCuentas = (function () {
    var obj = {};
    var table;

    obj.init = function (url) {
        table = $("#datatable-agingcuentas").DataTable({
            ajax: { url: url, dataSrc: "data" },
            columns: [
            { data: "NombreAlumno", title: "Alumno" },
            { data: "Rango_1_30", title: "1-30 días", render: function (v) { return "L. " + (+v || 0).toLocaleString("es-HN", { minimumFractionDigits: 2 }); } },
            { data: "Rango_31_60", title: "31-60 días", render: function (v) { return "L. " + (+v || 0).toLocaleString("es-HN", { minimumFractionDigits: 2 }); } },
            { data: "Rango_61_90", title: "61-90 días", render: function (v) { return "L. " + (+v || 0).toLocaleString("es-HN", { minimumFractionDigits: 2 }); } },
            { data: "Rango_Mas90", title: "Más de 90", render: function (v) { return "L. " + (+v || 0).toLocaleString("es-HN", { minimumFractionDigits: 2 }); } },
            { data: "TotalDeuda", title: "Total", render: function (v) { return "L. " + (+v || 0).toLocaleString("es-HN", { minimumFractionDigits: 2 }); } }
            ],
            language: { url: "https://cdn.datatables.net/plug-ins/1.13.6/i18n/es-ES.json" },
            responsive: true,
            pageLength: 25
        });

        // Exportar a Excel / PDF lo que se ve en la tabla
        GcExportar.barra("#exportar", function () {
            var datos = table.rows({ search: "applied" }).data().toArray();
            var filas = datos.map(function (d) { return [d.NombreAlumno || "", +d.Rango_1_30 || 0, +d.Rango_31_60 || 0, +d.Rango_61_90 || 0, +d.Rango_Mas90 || 0, +d.TotalDeuda || 0]; });
            return { archivo: "cartera-aging", titulo: "Antigüedad de saldos (aging)", subtitulo: "Al " + new Date().toLocaleDateString("es-HN"),
                     columnas: [{ t: "Alumno" }, { t: "1-30 días", dinero: true }, { t: "31-60 días", dinero: true }, { t: "61-90 días", dinero: true }, { t: "Más de 90", dinero: true }, { t: "Total", dinero: true }], filas: filas, totales: ["Total (" + filas.length + " alumnos)"].concat([1, 2, 3, 4, 5].map(function (i) { return filas.reduce(function (s, f) { return s + f[i]; }, 0); })) };
        });

        $("#btn-filtrar").on("click", function () {

        });
    };

    return obj;
}());
