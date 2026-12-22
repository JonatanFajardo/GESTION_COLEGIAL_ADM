var AgingCuentas = (function () {
    var obj = {};
    var table;

    obj.init = function (url) {
        table = $("#datatable-agingcuentas").DataTable({
            ajax: { url: url, dataSrc: "" },
            columns: [
            { data: "Alu_NombreCompleto", title: "Alumno" },
            { data: "Tramo", title: "Tramo" },
            { data: "Total", title: "Monto" },
            { data: "Cantidad", title: "Cantidad" }
            ],
            language: { url: "https://cdn.datatables.net/plug-ins/1.13.6/i18n/es-ES.json" },
            responsive: true,
            pageLength: 25
        });

        // Exportar a Excel / PDF lo que se ve en la tabla
        GcExportar.barra("#exportar", function () {
            var datos = table.rows({ search: "applied" }).data().toArray();
            var filas = datos.map(function (d) { return [d.Alu_NombreCompleto || "", d.Tramo || "", +d.Cantidad || 0, +d.Total || 0]; });
            return { archivo: "cartera-aging", titulo: "Antigüedad de saldos (aging)", subtitulo: "Al " + new Date().toLocaleDateString("es-HN"),
                     columnas: [{ t: "Alumno" }, { t: "Tramo" }, { t: "Cuentas", num: true }, { t: "Saldo", dinero: true }], filas: filas, totales: ["Total (" + filas.length + " filas)", "", filas.reduce(function (s, f) { return s + f[2]; }, 0), filas.reduce(function (s, f) { return s + f[3]; }, 0)] };
        });

        $("#btn-filtrar").on("click", function () {

        });
    };

    return obj;
}());
