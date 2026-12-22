var TopDeudores = (function () {
    var obj = {};
    var table;

    obj.init = function (url) {
        table = $("#datatable-topdeudores").DataTable({
            ajax: { url: url, dataSrc: "data" },
            columns: [
            { data: "Alu_NombreCompleto", title: "Alumno" },
            { data: "TotalDeuda", title: "Deuda Total" },
            { data: "CantCuotas", title: "Cuotas" }
            ],
            language: { url: "https://cdn.datatables.net/plug-ins/1.13.6/i18n/es-ES.json" },
            responsive: true,
            pageLength: 25
        });

        // Exportar a Excel / PDF lo que se ve en la tabla
        GcExportar.barra("#exportar", function () {
            var datos = table.rows({ search: "applied" }).data().toArray();
            var filas = datos.slice().sort(function (a, b) { return (+b.TotalDeuda || 0) - (+a.TotalDeuda || 0); }).map(function (d) { return [0, d.Alu_NombreCompleto || "", +d.CantCuotas || 0, +d.TotalDeuda || 0]; });
            return { archivo: "mayores-deudores", titulo: "Mayores deudores", subtitulo: "Al " + new Date().toLocaleDateString("es-HN"),
                     columnas: [{ t: "N.º", num: true }, { t: "Alumno" }, { t: "Cuotas", num: true }, { t: "Deuda total", dinero: true }], filas: filas.map(function (f, i) { f[0] = i + 1; return f; }), totales: ["", "Total (" + filas.length + " alumnos)", filas.reduce(function (s, f) { return s + f[2]; }, 0), filas.reduce(function (s, f) { return s + f[3]; }, 0)] };
        });

        $("#btn-filtrar").on("click", function () {

        });
    };

    return obj;
}());
