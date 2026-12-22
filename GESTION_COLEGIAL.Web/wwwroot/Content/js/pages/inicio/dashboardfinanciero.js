var DashboardFinanciero = (function () {
    'use strict';

    var _baseUrl = '';
    var _charts = {};

    var MESES_CORTOS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    var MESES_LARGOS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    var esc = GCDash.esc;

    // Color de cada estado de la cartera (cobrado = bien, pendiente = por atender, mora = riesgo).
    var COLOR_ESTADO = { cobrado: GCColores.esmeralda, pendiente: GCColores.ambar, mora: GCColores.rojo, vencido: GCColores.rojo };

    function setText(id, value) {
        var el = document.getElementById(id);
        if (el) el.textContent = (value !== null && value !== undefined) ? value : '—';
    }

    function fmtMoney(val) {
        return window.GC ? window.GC.fmtMoney(val) : ('L ' + (Number(val) || 0).toLocaleString('es-HN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    }

    function fmtNum(val) {
        if (val === null || val === undefined || val === '') return '—';
        return Number(val).toLocaleString('es-HN');
    }

    function fmtFecha(val) {
        var d = val ? new Date(val) : null;
        return d && !isNaN(d) ? d.getDate() + ' ' + MESES_CORTOS[d.getMonth()] : '—';
    }

    function simbolo() { return window.GC ? window.GC.currencySymbol() : 'L'; }
    function ejeDinero(v) { return simbolo() + ' ' + (v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v); }

    function destroyChart(key) {
        if (_charts[key]) { _charts[key].destroy(); _charts[key] = null; }
    }

    function poblarSelectores() {
        var anioActual = new Date().getFullYear(), mesActual = new Date().getMonth() + 1;
        var selAnio = document.getElementById('sel-anio-fin'), selMes = document.getElementById('sel-mes-fin');
        if (!selAnio || !selMes) return;
        selAnio.innerHTML = ''; selMes.innerHTML = '';
        for (var a = anioActual - 2; a <= anioActual + 1; a++) selAnio.add(new Option(a, a, false, a === anioActual));
        for (var m = 1; m <= 12; m++) selMes.add(new Option(MESES_LARGOS[m - 1], m, false, m === mesActual));
    }

    // ── Carga ───────────────────────────────────────────────────────────────

    function cargar() {
        var anio = $('#sel-anio-fin').val() || new Date().getFullYear();
        var mes  = $('#sel-mes-fin').val()  || (new Date().getMonth() + 1);
        $.getJSON(_baseUrl + '?Anio=' + anio + '&Mes=' + mes, function (res) {
            var d = res || {};
            var k = d.KpisFinancieros || {};
            renderFranja(k);
            renderPorAtender(d.Alertas || [], d.CuentasPorVencer || []);
            renderChartIngresosMensuales(d.IngresosMensuales || []);
            renderChartCobrosDia(d.CobrosPorDia || []);
            renderEstadoCartera(d.EstadoCartera || []);
            renderMoraConcepto(d.MorosidadPorConcepto || []);
            renderMorosos(d.TopAlumnosMorosos || [], k.AlumnosMorosos || 0);
            renderDesglose(d.CobrosPorFormaPago || [], d.CobrosPorConcepto || []);
        }).fail(function (xhr, status, err) {
            console.warn('DashboardFinanciero: error al cargar.', status, err);
            $('#lista-pendientes').html('<li class="lista-pendientes-vacio text-danger">No se pudo cargar el resumen. Probá con Actualizar.</li>');
        });
    }

    // ── Franja ──────────────────────────────────────────────────────────────

    function renderFranja(k) {
        setText('kpi-facturado', GCDash.dineroCorto(k.TotalFacturadoMes));
        setText('kpi-cobrado',   GCDash.dineroCorto(k.TotalCobradoMes));
        var n = k.CantidadPagosMes || 0;
        setText('kpi-cobrado-label', n ? 'Cobrado · ' + fmtNum(n) + (n === 1 ? ' pago' : ' pagos') : 'Cobrado del mes');
        // Otros ingresos (alquileres, donaciones…): no son cobranza, así que no entran al % de cobranza; se avisan aparte.
        var otros = Number(k.OtrosIngresosMes || 0);
        var lbl = document.getElementById('kpi-cobrado-label');
        if (lbl) {
            if (otros > 0) { lbl.title = 'Además entraron ' + GCDash.dineroCorto(otros) + ' de otros ingresos (no son cobranza).'; lbl.textContent += ' · +' + GCDash.dineroCorto(otros) + ' otros ingresos'; }
            else lbl.removeAttribute('title');
        }
        setText('kpi-pct-cobranza', k.TotalFacturadoMes ? Number(k.PorcentajeCobranza || 0).toFixed(1) + '%' : '—');
        setText('kpi-pendiente', GCDash.dineroCorto(k.TotalPendiente));
        setText('kpi-mora',      GCDash.dineroCorto(k.TotalMora));
        setText('kpi-morosos',   fmtNum(k.AlumnosMorosos));
    }

    // ── Por atender ─────────────────────────────────────────────────────────

    function renderPorAtender(alertas, porVencer) {
        var items = [];
        for (var i = 0; i < alertas.length; i++) {
            var a = alertas[i];
            items.push({ urg: (a.Urgencia || 'baja').toLowerCase(), area: 'Cartera', texto: a.Mensaje || '', href: '/CuentasCobrar', destino: 'Cuentas por cobrar' });
        }
        if (porVencer.length) {
            var total = porVencer.reduce(function (s, c) { return s + Number(c.Cco_MontoPendiente || 0); }, 0);
            var primeros = porVencer.slice(0, 3).map(function (c) { return (c.NombreAlumno || '—') + ' (' + fmtFecha(c.Cco_FechaVencimiento) + ')'; });
            items.push({
                urg: 'media', area: 'Por vencer',
                texto: porVencer.length + (porVencer.length === 1 ? ' cuenta vence' : ' cuentas vencen') + ' en los próximos 7 días · ' + fmtMoney(total),
                detalle: primeros.join(' · ') + (porVencer.length > 3 ? ' y ' + (porVencer.length - 3) + ' más' : ''),
                href: '/CuentasCobrar', destino: 'Cuentas por cobrar'
            });
        }
        GCDash.pendientes('lista-pendientes', items, 'Nada por atender. La cartera está al día.');
    }

    // ── Facturado y cobrado, 12 meses ───────────────────────────────────────

    function renderChartIngresosMensuales(data) {
        destroyChart('evol');
        var ctx = document.getElementById('chart-ingresos-mensuales');
        if (!ctx) return;
        var labels = [], facturado = [], cobrado = [], totF = 0, totC = 0;
        for (var i = 0; i < data.length; i++) {
            var r = data[i];
            // La API manda la etiqueta en inglés ("JAN 26"): se arma en español con Mes y Año.
            labels.push(r.Mes ? MESES_CORTOS[r.Mes - 1] + ' ' + String(r.Anio || '').slice(-2) : (r.EtiquetaMes || '—'));
            facturado.push(Number(r.Facturado) || 0);
            cobrado.push(Number(r.Cobrado) || 0);
            totF += Number(r.Facturado) || 0;
            totC += Number(r.Cobrado) || 0;
        }
        setText('stat-evol', (totF || totC) ? 'Cobrado ' + GCDash.dineroCorto(totC) + ' de ' + GCDash.dineroCorto(totF) : '');

        _charts.evol = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [
                    { label: 'Facturado', data: facturado, backgroundColor: GCColores.suave(GCColores.gris, .55), borderRadius: 3, borderSkipped: false },
                    { label: 'Cobrado',   data: cobrado,   backgroundColor: GCColores.esmeralda, borderRadius: 3, borderSkipped: false }
                ]
            },
            options: {
                responsive: true, maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { position: 'top', align: 'end', labels: { usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 10, boxHeight: 10, padding: 12, font: { size: 12, weight: '600' } } },
                    tooltip: { callbacks: { label: function (c) { return ' ' + c.dataset.label + ': ' + fmtMoney(c.parsed.y); } } }
                },
                scales: {
                    x: { grid: { display: false }, ticks: { font: { size: 10 } } },
                    y: { beginAtZero: true, grid: { color: '#f1f5f9' }, ticks: { font: { size: 10 }, callback: ejeDinero } }
                }
            }
        });
    }

    // ── Cobros por día del mes ──────────────────────────────────────────────

    function renderChartCobrosDia(data) {
        destroyChart('dia');
        var ctx = document.getElementById('chart-cobros-dia');
        if (!ctx) return;
        var labels = [], valores = [], total = 0, pagos = 0;
        for (var i = 0; i < data.length; i++) {
            labels.push(data[i].Dia);
            valores.push(Number(data[i].Total) || 0);
            total += Number(data[i].Total) || 0;
            pagos += data[i].Cantidad || 0;
        }
        setText('stat-cobros-dia', total ? fmtMoney(total) + ' en ' + fmtNum(pagos) + (pagos === 1 ? ' pago' : ' pagos') : '');
        _charts.dia = new Chart(ctx, {
            type: 'bar',
            data: { labels: labels, datasets: [{ label: 'Cobrado', data: valores, backgroundColor: GCColores.esmeralda, borderRadius: 3, borderSkipped: false }] },
            options: {
                responsive: true, maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: { callbacks: { title: function (c) { return 'Día ' + c[0].label; }, label: function (c) { return ' ' + fmtMoney(c.parsed.y); } } } },
                scales: {
                    x: { grid: { display: false }, ticks: { font: { size: 10 } } },
                    y: { beginAtZero: true, grid: { color: '#f1f5f9' }, ticks: { font: { size: 10 }, callback: ejeDinero } }
                }
            }
        });
    }

    // ── Listas de la columna lateral ────────────────────────────────────────

    function renderEstadoCartera(data) {
        GCDash.barras('estado-cartera', data.map(function (e) {
            var nombre = String(e.Estado || '—').trim();
            return { texto: nombre, valor: Number(e.Total || 0), etiqueta: fmtMoney(e.Total), color: COLOR_ESTADO[nombre.toLowerCase()] };
        }), 'Sin cuentas en la cartera.');
    }

    function renderMoraConcepto(data) {
        GCDash.barras('mora-concepto', data.map(function (m) {
            var n = m.CuentasMorosas || 0;
            return { texto: (m.Cpa_Descripcion || '—') + ' · ' + n + (n === 1 ? ' cuenta' : ' cuentas'), valor: Number(m.MontoMoroso || 0), etiqueta: fmtMoney(m.MontoMoroso) };
        }), 'Sin mora por concepto.', GCColores.rojo);
    }

    function renderMorosos(data, total) {
        var ul = document.getElementById('lista-morosos');
        if (!ul) return;
        setText('stat-morosos', total ? fmtNum(total) + ' en total' : '');
        if (!data.length) { ul.innerHTML = '<li class="text-muted small">Ningún alumno en mora.</li>'; return; }
        var html = '';
        for (var i = 0; i < Math.min(data.length, 6); i++) {
            var m = data[i], dias = m.DiasVencido || 0, cv = m.CuentasVencidas || 0;
            html += '<li>'
                + '<span class="lm-chip' + (dias > 30 ? '' : ' med') + '">' + fmtNum(dias) + '<small>días</small></span>'
                + '<span class="lm-info"><div class="font-weight-bold">' + esc(m.NombreAlumno || '—') + '</div>'
                + '<div class="small text-muted">' + esc(String(m.Curso || '').trim()) + ' · ' + cv + (cv === 1 ? ' cuenta' : ' cuentas') + '</div></span>'
                + '<span class="lm-monto text-danger">' + fmtMoney(m.MontoMoroso) + '</span>'
                + '</li>';
        }
        ul.innerHTML = html;
    }

    function renderDesglose(formas, conceptos) {
        var cont = document.getElementById('desglose-mes');
        if (!cont) return;
        var hay = formas.concat(conceptos).some(function (x) { return Number(x.Total) > 0; });
        if (!hay) { cont.innerHTML = '<p class="text-muted small mb-0">Todavía no hay cobros en este mes.</p>'; return; }
        cont.innerHTML = '<div class="desglose-bloque"><p class="desglose-titulo">Por forma de pago</p><div id="fin-formas"></div></div>'
                       + '<div class="desglose-bloque"><p class="desglose-titulo">Por concepto</p><div id="fin-conceptos"></div></div>';
        GCDash.barras('fin-formas', formas.map(function (f) { return { texto: f.Fpa_Descripcion || '—', valor: Number(f.Total || 0), etiqueta: fmtMoney(f.Total) }; }), 'Sin cobros.', GCColores.cian);
        GCDash.barras('fin-conceptos', conceptos.map(function (c) { return { texto: c.Cpa_Descripcion || '—', valor: Number(c.Total || 0), etiqueta: fmtMoney(c.Total) }; }), 'Sin cobros.', GCColores.esmeralda);
    }

    return {
        init: function (url) {
            _baseUrl = url || '';
            poblarSelectores();
            cargar();
            $('#btn-actualizar-fin').on('click', cargar);
            document.addEventListener('gc:moneda', cargar);
        }
    };
}());
