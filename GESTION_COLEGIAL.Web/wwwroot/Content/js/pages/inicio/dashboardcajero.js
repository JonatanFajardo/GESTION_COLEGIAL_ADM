var DashboardCajero = (function () {
    'use strict';

    var _baseUrl = '';
    var _usuId   = 1;
    var _chartSemana = null;

    var MESES_CORTOS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    var esc = GCDash.esc;

    // A qué pantalla lleva cada tipo de alerta de caja.
    var DESTINO = {
        vencidas: { area: 'Cobranza', href: '/CuentasCobrar',  texto: 'Cuentas por cobrar' },
        mora:     { area: 'Cobranza', href: '/CuentasCobrar',  texto: 'Cuentas por cobrar' },
        arqueo:   { area: 'Caja',     href: '/ArqueosCajaAdm', texto: 'Cierre de caja' }
    };

    function setText(id, value) {
        var el = document.getElementById(id);
        if (el) el.textContent = (value !== null && value !== undefined) ? value : '—';
    }

    function fmtNum(val) {
        if (val === null || val === undefined || val === '' || isNaN(Number(val))) return '—';
        return Number(val).toLocaleString('es-HN');
    }

    function fmtMoney(val) {
        if (val === null || val === undefined || val === '' || isNaN(Number(val))) return '—';
        var n = Number(val);
        return window.GC ? window.GC.fmtMoney(n) : ('L ' + n.toLocaleString('es-HN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    }

    function fmtFechaCorta(val) {
        var d = val ? new Date(val) : null;
        return d && !isNaN(d) ? d.getDate() + ' ' + MESES_CORTOS[d.getMonth()] : '—';
    }

    function fmtHoraMin(val) {
        var d = val ? new Date(val) : null;
        if (!d || isNaN(d)) return '—';
        return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }

    function hoyISO() {
        var d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function fpaClass(desc) {
        var d = desc ? String(desc).trim() : '';
        if (d === 'Efectivo') return 'outline-badge-success';
        if (d === 'Tarjeta') return 'outline-badge-info';
        if (d === 'Transferencia') return 'outline-badge-primary';
        if (d === 'Cheque') return 'outline-badge-warning';
        return 'outline-badge-secondary';
    }

    // ── Carga ───────────────────────────────────────────────────────────────

    function cargar() {
        var fecha = $('#caj-fecha').val() || hoyISO();
        $.getJSON(_baseUrl + '?Usu_Id=' + _usuId + '&Fecha=' + fecha, function (res) {
            var d = res || {};
            var k = d.Kpis || {};
            renderFranja(k);
            renderPorAtender(d.Alertas || [], d.UltimoArqueo, fecha);
            renderVencidas(d.CuentasVencidas || []);
            renderDesglose(d.CobrosPorFormaPago || [], d.CobrosPorConcepto || [], d.PagosPorHora || []);
            renderChartSemana(d.ResumenSemanal || []);
            renderPagos(d.TimelinePagos || []);
        }).fail(function (xhr, status, err) {
            console.warn('DashboardCajero: error al cargar.', status, err);
            $('#lista-pendientes').html('<li class="lista-pendientes-vacio text-danger">No se pudo cargar el resumen. Probá con Actualizar.</li>');
        });
    }

    // ── Franja ──────────────────────────────────────────────────────────────

    function renderFranja(k) {
        setText('kpi-cobrado', GCDash.dineroCorto(k.TotalCobradoHoy));
        setText('kpi-cobros',  fmtNum(k.CantidadCobros));
        var alu = k.AlumnosAtendidos || 0;
        setText('kpi-cobros-label', alu ? 'Cobros · ' + fmtNum(alu) + (alu === 1 ? ' alumno' : ' alumnos') : 'Cobros');
        setText('kpi-ticket',    k.CantidadCobros ? GCDash.dineroCorto(k.TicketPromedio) : '—');
        setText('kpi-pendiente', GCDash.dineroCorto(k.MontoPendienteHoy));
        var cp = k.CuentasPendientesHoy || 0;
        setText('kpi-pendiente-label', cp ? 'Pendiente · ' + fmtNum(cp) + (cp === 1 ? ' cuenta' : ' cuentas') : 'Pendiente');
        setText('kpi-mora', GCDash.dineroCorto(k.MontoMoraHoy));
    }

    // ── Por atender ─────────────────────────────────────────────────────────

    function renderPorAtender(alertas, arqueo, fecha) {
        var items = [], hayArqueo = false;
        for (var i = 0; i < alertas.length; i++) {
            var a = alertas[i], t = (a.Tipo || '').toLowerCase();
            if (t === 'cobros_ok' || t === 'sin_cobros') continue;   // la franja ya dice cuánto se cobró
            if (t === 'arqueo') hayArqueo = true;
            var dest = DESTINO[t] || { area: 'Caja', href: null, texto: '' };
            items.push({ urg: (a.Urgencia || 'baja').toLowerCase(), area: dest.area, texto: a.Mensaje || '', href: dest.href, destino: dest.texto });
        }

        // Cierre de caja: si el último arqueo es anterior al día elegido, falta hacerlo.
        var fArq = arqueo && arqueo.Arq_Fecha ? String(arqueo.Arq_Fecha).slice(0, 10) : null;
        if (!hayArqueo && (!fArq || fArq < fecha)) {
            items.push({
                urg: 'media', area: 'Caja',
                texto: 'Cierre de caja de este día sin hacer',
                detalle: fArq ? 'Último cierre: ' + fmtFechaCorta(arqueo.Arq_Fecha) + ' · ' + fmtMoney(arqueo.Arq_TotalGeneral) : 'Todavía no hay ningún cierre registrado',
                href: DESTINO.arqueo.href, destino: DESTINO.arqueo.texto
            });
        }
        GCDash.pendientes('lista-pendientes', items, 'Nada por atender. La caja está al día.');
    }

    // ── Cuentas más vencidas ────────────────────────────────────────────────

    function renderVencidas(data) {
        var ul = document.getElementById('lista-vencidas');
        if (!ul) return;
        if (!data.length) { ul.innerHTML = '<li class="text-muted small">Sin cuentas vencidas.</li>'; return; }
        var html = '';
        for (var i = 0; i < Math.min(data.length, 6); i++) {
            var v = data[i], dias = v.DiasVencido || 0;
            html += '<li>'
                + '<span class="lm-chip' + (dias > 30 ? '' : ' med') + '">' + fmtNum(dias) + '<small>días</small></span>'
                + '<span class="lm-info"><div class="font-weight-bold">' + esc(v.NombreAlumno || '—') + '</div>'
                + '<div class="small text-muted">' + esc(v.Cpa_Descripcion || '') + ' · venció el ' + fmtFechaCorta(v.Cco_FechaVencimiento) + '</div></span>'
                + '<span class="lm-monto text-danger">' + fmtMoney(v.Cco_MontoPendiente) + '</span>'
                + '</li>';
        }
        ul.innerHTML = html;
    }

    // ── Cómo se cobró: forma de pago + concepto en una sola tarjeta ─────────

    function renderDesglose(formas, conceptos, horas) {
        var cont = document.getElementById('desglose-dia');
        if (!cont) return;

        var pico = null;
        for (var i = 0; i < horas.length; i++) {
            if ((horas[i].Cantidad || 0) > 0 && (!pico || horas[i].Cantidad > pico.Cantidad)) pico = horas[i];
        }
        setText('stat-hora-pico', pico ? 'Hora con más cobros: ' + String(pico.Hora).padStart(2, '0') + ':00' : '');

        var hayFormas = formas.some(function (f) { return Number(f.Total) > 0; });
        var hayConceptos = conceptos.some(function (c) { return Number(c.Total) > 0; });
        if (!hayFormas && !hayConceptos) {
            cont.innerHTML = '<p class="text-muted small mb-0">Todavía no hay cobros en este día.</p>';
            return;
        }
        cont.innerHTML = '<div class="desglose-bloque"><p class="desglose-titulo">Por forma de pago</p><div id="desglose-formas"></div></div>'
                       + '<div class="desglose-bloque"><p class="desglose-titulo">Por concepto</p><div id="desglose-conceptos"></div></div>';
        GCDash.barras('desglose-formas', formas.map(function (f) {
            return { texto: f.Fpa_Descripcion || '—', valor: Number(f.Total || 0), etiqueta: fmtMoney(f.Total) };
        }), 'Sin cobros.', GCColores.cian);
        GCDash.barras('desglose-conceptos', conceptos.map(function (c) {
            return { texto: c.Cpa_Descripcion || '—', valor: Number(c.Total || 0), etiqueta: fmtMoney(c.Total) };
        }), 'Sin cobros.', GCColores.esmeralda);
    }

    // ── Últimos 7 días ──────────────────────────────────────────────────────

    function renderChartSemana(data) {
        if (_chartSemana) { _chartSemana.destroy(); _chartSemana = null; }
        var ctx = document.getElementById('chart-semana');
        if (!ctx) return;
        var labels = [], montos = [], total = 0;
        for (var i = 0; i < data.length; i++) {
            labels.push(fmtFechaCorta(data[i].Fecha));
            montos.push(Number(data[i].MontoTotal || 0));
            total += Number(data[i].MontoTotal || 0);
        }
        setText('stat-semana', total > 0 ? fmtMoney(total) : '');
        _chartSemana = new Chart(ctx, {
            type: 'bar',
            data: { labels: labels, datasets: [{ label: 'Cobrado', data: montos, backgroundColor: GCColores.esmeralda, borderRadius: 4, borderSkipped: false }] },
            options: {
                responsive: true, maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return ' ' + fmtMoney(c.parsed.y); } } } },
                scales: {
                    x: { grid: { display: false }, ticks: { font: { size: 10 } } },
                    y: { beginAtZero: true, grid: { color: '#f1f5f9' }, ticks: { font: { size: 10 }, callback: function (v) { return (window.GC ? window.GC.currencySymbol() : 'L') + ' ' + (v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v); } } }
                }
            }
        });
    }

    // ── Pagos del día ───────────────────────────────────────────────────────

    function renderPagos(data) {
        var cont = document.getElementById('pagos-dia');
        if (!cont) return;
        if (!data.length) { cont.innerHTML = '<p class="text-muted small mb-0">Sin pagos registrados en este día.</p>'; return; }
        var filas = '';
        for (var i = 0; i < data.length; i++) {
            var r = data[i], fp = r.Fpa_Descripcion || '—';
            filas += '<tr>'
                + '<td class="font-weight-bold text-nowrap">' + fmtHoraMin(r.Pag_FechaPago) + '</td>'
                + '<td class="font-weight-bold">' + esc(r.NombreAlumno || '—') + '</td>'
                + '<td><span class="badge ' + fpaClass(fp) + '">' + esc(fp) + '</span></td>'
                + '<td class="small text-muted">' + esc(r.Pag_NumeroReferencia || '—') + '</td>'
                + '<td class="text-right font-weight-bold text-nowrap">' + fmtMoney(r.Pag_MontoTotal) + '</td>'
                + '</tr>';
        }
        cont.innerHTML = '<div class="table-responsive con-tope"><table class="table table-hover table-sm mb-0 tabla-pagos">'
            + '<thead><tr><th>Hora</th><th>Alumno</th><th>Forma</th><th>Referencia</th><th class="text-right">Monto</th></tr></thead>'
            + '<tbody>' + filas + '</tbody></table></div>';
    }

    return {
        init: function (url, usuId) {
            _baseUrl = url || '';
            _usuId = usuId || 1;
            var $fecha = $('#caj-fecha');
            if (!$fecha.val()) $fecha.val(hoyISO());
            cargar();
            $('#btn-actualizar').on('click', cargar);
            $fecha.on('change', cargar);
            document.addEventListener('gc:moneda', cargar);
        }
    };
}());
