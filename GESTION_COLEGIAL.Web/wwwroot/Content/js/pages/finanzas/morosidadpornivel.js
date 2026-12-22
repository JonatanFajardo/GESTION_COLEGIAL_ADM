var MorosidadPorNivel = (function () {
    var obj = {};
    var table;

    obj.init = function (url) {
        table = $("#datatable-morosidadpornivel").DataTable({
            ajax: { url: url, dataSrc: "" },
            columns: [
            { data: "Niv_Descripcion", title: "Nivel" },
            { data: "TotalAlumnos", title: "Alumnos" },
            { data: "MontoPendiente", title: "Pendiente" }
            ],
            language: { url: "https://cdn.datatables.net/plug-ins/1.13.6/i18n/es-ES.json" },
            responsive: true,
            pageLength: 25
        });

        // Exportar a Excel / PDF lo que se ve en la tabla
        GcExportar.barra("#exportar", function () {
            var datos = table.rows({ search: "applied" }).data().toArray();
            var filas = datos.map(function (d) { return [d.Niv_Descripcion || "", +d.TotalAlumnos || 0, +d.MontoPendiente || 0]; });
            return { archivo: "morosidad-por-nivel", titulo: "Morosidad por nivel", subtitulo: "Al " + new Date().toLocaleDateString("es-HN"),
                     columnas: [{ t: "Nivel" }, { t: "Alumnos", num: true }, { t: "Monto pendiente", dinero: true }], filas: filas, totales: ["Total", filas.reduce(function (s, f) { return s + f[1]; }, 0), filas.reduce(function (s, f) { return s + f[2]; }, 0)] };
        });

        $("#btn-filtrar").on("click", function () {

        });
    };

    return obj;
}());
