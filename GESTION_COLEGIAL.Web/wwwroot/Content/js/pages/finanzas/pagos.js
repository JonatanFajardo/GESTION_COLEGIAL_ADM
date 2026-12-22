/** Movimientos de caja: los cobros de un día o de un rango de fechas. Los anulados se ven tachados y no suman. */
$(function () {
    var $desde = $("#f-desde"), $hasta = $("#f-hasta");

    function rango(r) {
        var h = new Date(), d = new Date();
        if (r === "semana") d.setDate(h.getDate() - ((h.getDay() + 6) % 7));
        if (r === "mes") d = new Date(h.getFullYear(), h.getMonth(), 1);
        if (r === "anio") d = new Date(h.getFullYear(), 0, 1);
        $desde.val(Caja.iso(d)); $hasta.val(Caja.iso(h));
    }
    function url() { return "/Pagos/ListByRangoAsync?desde=" + $desde.val() + "&hasta=" + $hasta.val(); }
    function anulado(r) { return r.EsAnulado === true; }

    // Totales de lo que se está viendo (rango + filtros + buscador). Los anulados no suman.
    function lineasTotales(mapa, vacio) {
        var claves = Object.keys(mapa).sort(function (a, b) { return mapa[b].total - mapa[a].total; });
        if (!claves.length) return '<span class="text-muted small">' + vacio + '</span>';
        return claves.map(function (c) {
            return '<div class="d-flex justify-content-between align-items-baseline small py-1 border-bottom">' +
                '<span class="text-truncate mr-2" title="' + Caja.esc(c) + '">' + Caja.esc(c) + ' <span class="text-muted">(' + mapa[c].n + ')</span></span>' +
                '<strong class="text-nowrap">' + Caja.dinero(mapa[c].total) + '</strong></div>';
        }).join("");
    }
    function pintarKpis(filas) {
        var total = 0, formas = {}, cajeros = {}, validos = 0, anulados = 0;
        filas.forEach(function (r) {
            if (anulado(r)) { anulados++; return; }
            var m = parseFloat(r.MontoTotal) || 0;
            validos++;
            total += m;
            var f = r.FormaPago || "Sin dato", u = r.Usuario || "Sin dato";
            formas[f] = formas[f] || { n: 0, total: 0 }; formas[f].n++; formas[f].total += m;
            cajeros[u] = cajeros[u] || { n: 0, total: 0 }; cajeros[u].n++; cajeros[u].total += m;
        });
        $("#k-total").text(Caja.dinero(total));
        $("#k-recibos").text(validos);
        $("#k-anulados").text(anulados === 0 ? "Ninguno anulado" : (anulados === 1 ? "1 anulado (no suma)" : anulados + " anulados (no suman)"));
        $("#k-formas").html(lineasTotales(formas, "Sin cobros con este filtro."));
        $("#k-cajeros").html(lineasTotales(cajeros, "Sin cobros con este filtro."));
        var d = $desde.val(), h = $hasta.val();
        $("#titulo-rango").text(d === h ? "Cobros del " + Caja.fecha(d + "T00:00:00") :
            "Cobros del " + Caja.fecha(d + "T00:00:00") + " al " + Caja.fecha(h + "T00:00:00"));
    }

    // Las listas de forma de pago y cajero salen de los cobros del período; se conserva lo elegido si sigue existiendo.
    function llenarOpciones($sel, valores, todos) {
        var actual = $sel.val();
        var unicos = valores.filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort();
        $sel.html('<option value="">' + todos + '</option>' + unicos.map(function (v) {
            return '<option>' + Caja.esc(v) + '</option>';
        }).join(""));
        if (actual && unicos.indexOf(actual) >= 0) $sel.val(actual);
    }
    function pasaFiltros(r) {
        var forma = $("#f-forma").val(), cajero = $("#f-cajero").val(), est = $("#f-estado").val();
        if (forma && r.FormaPago !== forma) return false;
        if (cajero && r.Usuario !== cajero) return false;
        if (est === "validos" && anulado(r)) return false;
        if (est === "anulados" && !anulado(r)) return false;
        return true;
    }

    rango($("#f-rapido").data("periodo") || "hoy");
    var t = GcTabla.crear({
        elemento: "#tabla-mov",
        nombre: "movimientos-caja",
        url: url(),
        archivo: "movimientos-caja",
        tituloPdf: "Movimientos de caja",
        vacio: "No hay cobros en este período. Probá con otro rango de fechas.",
        agrupar: [
            { campos: ["Fecha"], texto: "Día" },
            { campos: ["FormaPago"], texto: "Forma de pago" },
            { campos: ["Usuario"], texto: "Cajero" }
        ],
        buscarEn: ["NumeroRecibo", "NumeroReferencia", "Alumno", "Encargado", "FormaPago", "Usuario", "Observaciones"],
        filtroExtra: pasaFiltros,
        alCargar: function (filas) {
            llenarOpciones($("#f-forma"), filas.map(function (r) { return r.FormaPago; }), "Todas");
            llenarOpciones($("#f-cajero"), filas.map(function (r) { return r.Usuario; }), "Todos");
            pintarKpis(filas.filter(pasaFiltros));
            if (t) t.filtrar();
        },
        formatoFila: function (row) {
            if (anulado(row.getData())) row.getElement().classList.add("fila-anulada");
        },
        // Recibo, nota y cajero se ven debajo de la fecha, del alumno y de la forma de pago;
        // sus columnas propias empiezan ocultas (se pueden mostrar con "Columnas").
        ocultas: ["NumeroRecibo", "Observaciones", "Usuario"],
        columnas: [
            { title: "Fecha y hora", field: "FechaPago", width: 160, sorter: "datetime", sorterParams: { format: "iso" },
              mutator: function (v, d) { d.Fecha = Caja.fecha(v); return v; },
              formatter: function (c) {
                  var d = c.getData(), x = new Date(c.getValue());
                  var recibo = d.NumeroRecibo || d.NumeroReferencia || "";
                  return isNaN(x) ? "" : '<div><div>' + x.toLocaleDateString("es-HN") + ' <span class="text-muted small">' + x.toLocaleTimeString("es-HN", { hour: "2-digit", minute: "2-digit" }) + '</span></div>' +
                      (recibo ? '<div class="small text-muted">' + Caja.esc(recibo) + '</div>' : '') + '</div>';
              },
              accessorDownload: function (v) { return Caja.fechaHora(v); } },
            { title: "Alumno", field: "Alumno", minWidth: 200,
              formatter: function (c) {
                  var d = c.getData();
                  var nombre = d.AlumnoId ? '<a href="/CuentasCobrar/EstadoCuenta?alumnoId=' + d.AlumnoId + '" title="Abrir la cuenta del alumno">' + Caja.esc(c.getValue()) + '</a>' : Caja.esc(c.getValue());
                  var nota = d.EsAnulado && d.MotivoAnulacion ? "Anulado: " + d.MotivoAnulacion : (d.Observaciones || "");
                  return '<div class="text-truncate"><div class="text-truncate">' + nombre + '</div>' + (nota ? '<div class="small text-muted text-truncate">' + Caja.esc(nota) + '</div>' : '') + '</div>';
              } },
            { title: "Monto", field: "MontoTotal", gcDinero: true, width: 120, hozAlign: "right", sorter: "number",
              formatter: function (c) {
                  return anulado(c.getData()) ? Caja.dinero(c.getValue()) : '<strong class="text-success">' + Caja.dinero(c.getValue()) + '</strong>';
              } },
            { title: "Estado", field: "EsAnulado", width: 110,
              formatter: function (c) {
                  var d = c.getData();
                  return d.EsAnulado ? '<span class="badge badge-danger" title="' + Caja.esc(d.MotivoAnulacion || "") + '">Anulado</span>' : '';
              },
              accessorDownload: function (v) { return v ? "Anulado" : "Válido"; } },
            { title: "Forma de pago", field: "FormaPago", minWidth: 150,
              formatter: function (c) {
                  var d = c.getData();
                  return '<div class="text-truncate"><div>' + Caja.esc(c.getValue() || "") + '</div>' + (d.Usuario ? '<div class="small text-muted text-truncate">' + Caja.esc(d.Usuario) + '</div>' : '') + '</div>';
              } },
            { title: "Recibo", field: "NumeroRecibo", width: 120,
              formatter: function (c) { var d = c.getData(); return Caja.esc(c.getValue() || d.NumeroReferencia || ""); },
              accessorDownload: function (v, d) { return v || d.NumeroReferencia || ""; } },
            { title: "Concepto / nota", field: "Observaciones", minWidth: 140 },
            { title: "Cajero", field: "Usuario", width: 120 },
            { title: "Acciones", field: "Acciones", headerSort: false, hozAlign: "center", width: 135, download: false,
              formatter: function (c) {
                  var d = c.getData();
                  return '<div class="d-flex justify-content-center">' +
                      '<button type="button" class="btn btn-sm btn-outline-primary px-2 mr-1 recibo-btn" title="Imprimir recibo" aria-label="Imprimir recibo" data-id="' + d.PagoId + '"><i class="bi bi-printer"></i></button>' +
                      '<button type="button" class="btn btn-sm btn-outline-primary px-2 mr-1 comprobante-btn" title="Comprobante adjunto (boleta, voucher)" aria-label="Comprobante adjunto" data-id="' + d.PagoId + '"><i class="bi bi-paperclip"></i></button>' +
                      (anulado(d) ? '' : '<button type="button" class="btn btn-sm btn-outline-primary px-2 correo-btn" title="Enviar el recibo por correo al encargado" aria-label="Enviar por correo" data-id="' + d.PagoId + '" data-alumno="' + (d.AlumnoId || 0) + '"><i class="bi bi-envelope"></i></button>') +
                      '</div>';
              } }
        ]
    });

    // Los totales siguen a la tabla: también cuando se usa el buscador de la tabla.
    t.tabla.on("dataFiltered", function (f, filas) {
        pintarKpis(filas.map(function (x) { return x.getData(); }));
    });
    $("#f-forma, #f-cajero, #f-estado").on("change", function () { t.filtrar(); });
    $("#btn-limpiar-filtros").on("click", function () {
        $("#f-forma, #f-cajero, #f-estado").val("");
        t.filtrar();
    });

    function cargar() { t.tabla.setData(url()); }
    $("#f-rapido").on("click", "button", function () {
        $("#f-rapido button").removeClass("btn-primary").addClass("btn-outline-primary");
        $(this).removeClass("btn-outline-primary").addClass("btn-primary");
        rango($(this).data("r"));
        if (history.replaceState) history.replaceState(null, "", "?periodo=" + $(this).data("r"));
        cargar();
    });
    $("#btn-ver").on("click", function () {
        if (!$desde.val() || !$hasta.val()) { Caja.avisar("warning", "Elegí las dos fechas del rango."); return; }
        if ($desde.val() > $hasta.val()) { Caja.avisar("warning", "La fecha \"Desde\" no puede ser posterior a \"Hasta\"."); return; }
        $("#f-rapido button").removeClass("btn-primary").addClass("btn-outline-primary");
        cargar();
    });
    $("#tabla-mov").on("click", ".recibo-btn", function () {
        window.open("/Pagos/Recibo?pagoId=" + $(this).data("id"), "_blank");
    });
    $("#tabla-mov").on("click", ".comprobante-btn", function () {
        var id = +$(this).data("id");
        var fila = t.tabla.getData().filter(function (r) { return r.PagoId === id; })[0] || {};
        $("#pg-comprobante-texto").text((fila.NumeroRecibo || "Pago " + id) + (fila.Alumno ? " · " + fila.Alumno : "") + " · " + Caja.dinero(fila.MontoTotal));
        Adjuntos.establecer("#adjuntos-pago", id);
        $("#pg-modal-comprobante").modal("show");
    });
    $("#tabla-mov").on("click", ".correo-btn", function () {
        CorreoCobro.abrir({ tipo: "recibo", pagoId: +$(this).data("id"), alumnoId: +$(this).data("alumno") });
    });
});
