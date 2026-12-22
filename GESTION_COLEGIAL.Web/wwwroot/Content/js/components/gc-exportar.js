/**
 * GcExportar — exporta a Excel o PDF una tabla armada a mano (reportes que no usan GcTabla).
 * Usa las mismas librerías que GcTabla (xlsx, jsPDF y autotable); incluir el parcial Views/Shared/_GcExportar.cshtml.
 *
 * Uso:
 *   GcExportar.barra("#cartera-exportar", function () {
 *       return {
 *           archivo: "cartera-antiguedad",            // nombre del archivo, sin extensión
 *           titulo: "Antigüedad de saldos",           // encabezado del archivo
 *           subtitulo: "Corte al 19/12/2026",         // opcional
 *           columnas: [ { t: "Alumno" }, { t: "Saldo", dinero: true }, { t: "Días", num: true } ],
 *           filas: [ ["Ana Pérez", 1200.5, 35], ... ],  // en el mismo orden de las columnas
 *           totales: ["Total", 1200.5, ""]            // opcional: última fila en negrita
 *       };
 *   });
 * El botón se vuelve a leer en cada clic (siempre exporta lo que se está viendo). Los montos van como número en Excel
 * (con formato de lempiras) y como «L 1,234.50» en el PDF.
 */
var GcExportar = (function () {
    function nombreArchivo(base) {
        var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; };
        return (base || "reporte") + "-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate());
    }
    function hoyTexto() { return new Date().toLocaleDateString("es-HN"); }
    function textoDinero(v) {
        var n = parseFloat(v);
        return isNaN(n) ? "" : "L " + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    function aviso(t) { if (window.toastr) toastr.warning(t); else alert(t); }

    function excel(op) {
        var cab = op.columnas.map(function (c) { return c.t; });
        var aoa = [[op.titulo], [(op.subtitulo ? op.subtitulo + " · " : "") + "Generado el " + hoyTexto()], [], cab];
        op.filas.forEach(function (f) { aoa.push(f); });
        if (op.totales) aoa.push(op.totales);
        var hoja = XLSX.utils.aoa_to_sheet(aoa);
        hoja["!cols"] = op.columnas.map(function (c, i) {
            var max = String(c.t).length;
            op.filas.slice(0, 200).forEach(function (f) { var l = String(f[i] == null ? "" : f[i]).length; if (l > max) max = l; });
            return { wch: Math.min(Math.max(max + 2, 10), 48) };
        });
        var filaIni = 4;   // fila (0) donde empiezan los datos
        var total = op.filas.length + (op.totales ? 1 : 0);
        op.columnas.forEach(function (c, ci) {
            if (!c.dinero) return;
            for (var r = filaIni; r < filaIni + total; r++) {
                var cel = hoja[XLSX.utils.encode_cell({ r: r, c: ci })];
                if (cel && cel.t === "n") cel.z = '"L "#,##0.00';
            }
        });
        var libro = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(libro, hoja, String(op.titulo).substring(0, 28).replace(/[\\/\?\*\[\]:]/g, " "));
        XLSX.writeFile(libro, nombreArchivo(op.archivo) + ".xlsx");
    }

    function pdf(op) {
        var J = window.jspdf && window.jspdf.jsPDF;
        if (!J) { aviso("No se pudo cargar la librería del PDF."); return; }
        var ancho = op.columnas.length > 6;
        var doc = new J({ orientation: ancho ? "landscape" : "portrait", unit: "pt", format: "a4" });
        doc.setFontSize(14); doc.text(String(op.titulo), 40, 40);
        doc.setFontSize(9); doc.setTextColor(110);
        doc.text((op.subtitulo ? op.subtitulo + " · " : "") + "Generado el " + hoyTexto(), 40, 56);
        doc.setTextColor(0);
        var cuerpo = op.filas.map(function (f) {
            return f.map(function (v, i) { return op.columnas[i].dinero ? textoDinero(v) : (v == null ? "" : String(v)); });
        });
        if (op.totales) cuerpo.push(op.totales.map(function (v, i) { return op.columnas[i].dinero && v !== "" ? textoDinero(v) : (v == null ? "" : String(v)); }));
        var estilos = {};
        op.columnas.forEach(function (c, i) { if (c.dinero || c.num) estilos[i] = { halign: "right" }; });
        doc.autoTable({
            head: [op.columnas.map(function (c) { return c.t; })], body: cuerpo, startY: 68,
            styles: { fontSize: 8, cellPadding: 3 }, headStyles: { fillColor: [67, 97, 238] }, columnStyles: estilos,
            didParseCell: function (d) { if (op.totales && d.section === "body" && d.row.index === cuerpo.length - 1) d.cell.styles.fontStyle = "bold"; }
        });
        doc.save(nombreArchivo(op.archivo) + ".pdf");
    }

    function descargar(formato, op) {
        if (!op || !op.filas || !op.filas.length) { aviso("No hay datos para exportar."); return; }
        if (formato === "pdf") pdf(op); else excel(op);
    }

    /** Dibuja los botones «Excel» y «PDF» dentro del contenedor y los enlaza; getOp se evalúa en cada clic. */
    function barra(selector, getOp) {
        var $c = $(selector);
        if (!$c.length) return;
        $c.html('<div class="btn-group btn-group-sm" role="group" aria-label="Exportar">' +
            '<button type="button" class="btn btn-outline-primary gc-exp-xlsx"><i class="bi bi-file-earmark-excel mr-1"></i> Excel</button>' +
            '<button type="button" class="btn btn-outline-primary gc-exp-pdf"><i class="bi bi-file-earmark-pdf mr-1"></i> PDF</button></div>');
        $c.on("click", ".gc-exp-xlsx", function () { descargar("xlsx", getOp()); });
        $c.on("click", ".gc-exp-pdf", function () { descargar("pdf", getOp()); });
    }

    return { descargar: descargar, barra: barra, textoDinero: textoDinero };
}());
