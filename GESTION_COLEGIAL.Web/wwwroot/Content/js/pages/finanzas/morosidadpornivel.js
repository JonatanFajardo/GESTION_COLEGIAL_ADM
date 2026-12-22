var MorosidadPorNivel = (function () {
    var obj = {};
    var table;

    obj.init = function (url) {
        table = $("#datatable-morosidadpornivel").DataTable({
            ajax: { url: url, dataSrc: "data" },
            columns: [
            { data: "Cur_Nombre", title: "Curso", render: function (v) { return $.trim(v || ""); } },
            { data: "TotalAlumnos", title: "Alumnos" },
            { data: "AlumnosMorosos", title: "Morosos" },
            { data: "PorcentajeMorosidad", title: "% moroso", render: function (v) { return (+v || 0).toFixed(1) + " %"; } },
            { data: "MontoMoroso", title: "Monto moroso", render: function (v) { return "L. " + (+v || 0).toLocaleString("es-HN", { minimumFractionDigits: 2 }); } }
            ],
            language: { url: "https://cdn.datatables.net/plug-ins/1.13.6/i18n/es-ES.json" },
            responsive: true,
            pageLength: 25
        });

        // Exportar a Excel / PDF lo que se ve en la tabla
        GcExportar.barra("#exportar", function () {
            var datos = table.rows({ search: "applied" }).data().toArray();
            var filas = datos.map(function (d) { return [$.trim(d.Cur_Nombre || ""), +d.TotalAlumnos || 0, +d.AlumnosMorosos || 0, +d.MontoMoroso || 0]; });
            return { archivo: "morosidad-por-nivel", titulo: "Morosidad por nivel", subtitulo: "Al " + new Date().toLocaleDateString("es-HN"),
                     columnas: [{ t: "Curso" }, { t: "Alumnos", num: true }, { t: "Morosos", num: true }, { t: "Monto moroso", dinero: true }], filas: filas, totales: ["Total", filas.reduce(function (s, f) { return s + f[1]; }, 0), filas.reduce(function (s, f) { return s + f[2]; }, 0), filas.reduce(function (s, f) { return s + f[3]; }, 0)] };
        });

        $("#btn-filtrar").on("click", function () {

        });
    };

    return obj;
}());
