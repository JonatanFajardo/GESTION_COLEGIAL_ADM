var DashboardDirector = (function () {
    'use strict';

    var _chartCobros = null;
    var _baseUrl = '';

    var MESES_CORTOS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    var MESES_LARGOS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

    // A qué pantalla lleva cada tipo de alerta (la pantalla dueña del dato).
    var DESTINO = {
        financiero: { area: 'Finanzas',   href: '/CuentasCobrar',   texto: 'Cuentas por cobrar' },
        academico:  { area: 'Académico',  href: '/KPIsAcademicos',  texto: 'Analítica académica' },
        asistencia: { area: 'Asistencia', href: '/AsistenciaAdm',   texto: 'Docencia diaria' }
    };
    var ORDEN_URG = { alta: 0, media: 1, baja: 2 };

    // ── Utilidades ──────────────────────────────────────────────────────────

    function fmtNum(val) {
        if (val === null || val === undefined || val === '') return '—';
        return Number(val).toLocaleString('es-HN');
    }

    function fmtMoney(val) {
        if (val === null || val === undefined || val === '') return '—';
        return window.GC ? window.GC.fmtMoney(val) : ('L ' + Number(val).toLocaleString('es-HN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    }

    // Dinero sin centavos, para la franja (las cifras grandes no caben con decimales).
    function fmtMoneyCorto(val) {
        if (val === null || val === undefined || val === '') return '—';
        var sim = window.GC ? window.GC.currencySymbol() : 'L';
        return sim + ' ' + Math.round(Number(val)).toLocaleString('es-HN');
    }

    function setText(id, value) {
        var el = document.getElementById(id);
        if (el) el.textContent = (value !== null && value !== undefined) ? value : '—';
    }

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function nombreCurso(n) { return String(n || '').trim() || 'Sin nombre'; }

    function nivelNota(prom) { return prom >= 70 ? 'esmeralda' : (prom >= 60 ? 'ambar' : 'rojo'); }

    function poblarSelectores() {
        var anioActual = new Date().getFullYear();
        var mesActual  = new Date().getMonth() + 1;
        var selAnio = document.getElementById('sel-anio');
        var selMes  = document.getElementById('sel-mes');
        if (!selAnio || !selMes) return;
        selAnio.innerHTML = '';
        selMes.innerHTML  = '';
        for (var a = anioActual - 2; a <= anioActual + 2; a++) {
            selAnio.add(new Option(a, a, false, a === anioActual));
        }
        for (var m = 1; m <= 12; m++) {
            selMes.add(new Option(MESES_LARGOS[m - 1], m, false, m === mesActual));
        }
    }

    // ── Carga ───────────────────────────────────────────────────────────────

    function cargar() {
        var anio = $('#sel-anio').val() || new Date().getFullYear();
        var mes  = $('#sel-mes').val()  || (new Date().getMonth() + 1);

        $.getJSON(_baseUrl + '?Anio=' + anio + '&Mes=' + mes, function (res) {
            // El controller hace passthrough crudo del API (PascalCase).
            var d = res || {};
            var k = d.Kpis || {};
            var asis   = resumirAsistencia(d.AsistenciaHoy || []);
            var cursos = unirCursos(d.MatriculaPorCurso || [], d.RendimientoPorCurso || []);

            renderFranja(k);
            renderPorAtender(d.Alertas || [], asis, cursos);
            renderPorCurso(cursos);
            renderAsistenciaHoy(asis);
            renderDeuda(d.TopDeuda || []);
            renderChartCobros(d.CobrosPorMes || []);
        }).fail(function (xhr, status, err) {
            console.warn('DashboardDirector: no se pudo cargar el resumen.', status, err);
            $('#lista-pendientes').html('<li class="lista-pendientes-vacio text-danger">No se pudo cargar el resumen. Probá con Actualizar.</li>');
        });
    }

    // ── Franja de indicadores ───────────────────────────────────────────────

    function renderFranja(k) {
        setText('kpi-alumnos',   fmtNum(k.TotalAlumnos));
        setText('kpi-empleados', fmtNum(k.TotalEmpleados));
        setText('kpi-cobrado',   fmtMoneyCorto(k.TotalCobradoMes));
        setText('kpi-deuda',     fmtMoneyCorto(k.TotalDeudaPendiente));
        setText('kpi-promedio',  k.PromedioGeneral != null ? Number(k.PromedioGeneral).toFixed(1) : '—');
        setText('kpi-riesgo',    fmtNum(k.AlumnosEnRiesgo));
        var cv = k.CuentasVencidas;
        setText('kpi-deuda-label', cv ? 'Deuda · ' + fmtNum(cv) + ' vencidas' : 'Deuda pendiente');
    }

    // ── Datos combinados ────────────────────────────────────────────────────

    // Totales de asistencia de hoy y qué cursos todavía no pasan lista.
    function resumirAsistencia(data) {
        var r = { presentes: 0, ausentes: 0, tardanzas: 0, esperados: 0, registrados: 0, sinLista: [] };
        for (var i = 0; i < data.length; i++) {
            var x = data[i];
            var reg = (x.Presentes || 0) + (x.Ausentes || 0) + (x.Tardanzas || 0);
            r.presentes += x.Presentes || 0;
            r.ausentes  += x.Ausentes  || 0;
            r.tardanzas += x.Tardanzas || 0;
            r.esperados += x.TotalEsperados || 0;
            r.registrados += reg;
            if (reg === 0 && (x.TotalEsperados || 0) > 0) r.sinLista.push(nombreCurso(x.Cur_Nombre));
        }
        return r;
    }

    // Matrícula y rendimiento vienen por separado; se juntan por curso en una sola tabla.
    function unirCursos(matricula, rendimiento) {
        var mapa = {}, lista = [];
        function fila(n) {
            if (!mapa[n]) { mapa[n] = { nombre: n, alumnos: 0, promedio: null, enRiesgo: 0, conNotas: 0 }; lista.push(mapa[n]); }
            return mapa[n];
        }
        for (var i = 0; i < matricula.length; i++) {
            fila(nombreCurso(matricula[i].Cur_Nombre)).alumnos = matricula[i].TotalAlumnos || 0;
        }
        for (var j = 0; j < rendimiento.length; j++) {
            var r = rendimiento[j], f = fila(nombreCurso(r.Cur_Nombre));
            f.promedio = r.Promedio != null ? parseFloat(r.Promedio) : null;
            f.enRiesgo = r.EnRiesgo || 0;
            f.conNotas = r.TotalConNotas || 0;
        }
        // Primero los cursos con más alumnos en riesgo: es lo que el director revisa.
        lista.sort(function (a, b) { return (b.enRiesgo - a.enRiesgo) || a.nombre.localeCompare(b.nombre, 'es'); });
        return lista;
    }

    // ── Por atender ─────────────────────────────────────────────────────────

    function renderPorAtender(alertas, asis, cursos) {
        var ul = document.getElementById('lista-pendientes');
        if (!ul) return;
        var items = [];

        for (var i = 0; i < alertas.length; i++) {
            var a = alertas[i], t = (a.Tipo || '').toLowerCase();
            var dest = DESTINO[t] || { area: 'Aviso', href: null, texto: '' };
            items.push({ urg: (a.Urgencia || 'baja').toLowerCase(), area: dest.area, texto: a.Mensaje || '', detalle: '', href: dest.href, destino: dest.texto });
        }

        var bajos = cursos.filter(function (c) { return c.conNotas > 0 && c.promedio != null && c.promedio < 60; });
        if (bajos.length) {
            items.push({
                urg: 'alta', area: 'Académico',
                texto: bajos.length + (bajos.length === 1 ? ' curso con promedio bajo 60' : ' cursos con promedio bajo 60'),
                detalle: bajos.map(function (c) { return c.nombre; }).join(' · '),
                href: DESTINO.academico.href, destino: DESTINO.academico.texto
            });
        }

        // Solo si algún curso ya pasó lista hoy: así no avisa en días sin clases.
        var dia = new Date().getDay();
        if (dia >= 1 && dia <= 5 && asis.registrados > 0 && asis.sinLista.length) {
            items.push({
                urg: 'media', area: 'Asistencia',
                texto: asis.sinLista.length + (asis.sinLista.length === 1 ? ' curso sin pasar lista hoy' : ' cursos sin pasar lista hoy'),
                detalle: asis.sinLista.join(' · '),
                href: DESTINO.asistencia.href, destino: DESTINO.asistencia.texto
            });
        }

        items.sort(function (x, y) { return (ORDEN_URG[x.urg] || 2) - (ORDEN_URG[y.urg] || 2); });

        if (!items.length) {
            ul.innerHTML = '<li class="lista-pendientes-vacio"><i class="bi bi-check-circle text-success mr-1"></i>Nada por atender. No hay alertas activas.</li>';
            return;
        }

        var html = '';
        for (var j = 0; j < items.length; j++) {
            var it = items[j];
            var cls = it.urg === 'alta' ? 'outline-badge-danger' : (it.urg === 'media' ? 'outline-badge-warning' : 'outline-badge-info');
            var prio = it.urg === 'alta' ? '<span class="text-danger font-weight-bold">Prioridad alta</span>'
                     : it.urg === 'media' ? '<span class="c-ambar font-weight-bold">Prioridad media</span>' : 'Aviso';
            var cuerpo = '<span><span class="badge ' + cls + '">' + esc(it.area) + '</span></span>'
                + '<span class="fila-quien"><div class="font-weight-bold">' + esc(it.texto) + '</div>'
                + (it.detalle ? '<div class="small text-muted">' + esc(it.detalle) + '</div>' : '') + '</span>'
                + '<span class="fila-cuando"><div>' + prio + '</div>' + (it.destino ? '<div>' + esc(it.destino) + '</div>' : '') + '</span>';
            html += it.href
                ? '<li><a class="fila-pendiente" href="' + it.href + '" title="Abrir ' + esc(it.destino) + '">' + cuerpo + '<span class="fila-ir"><i class="bi bi-chevron-right"></i></span></a></li>'
                : '<li><div class="fila-pendiente">' + cuerpo + '<span></span></div></li>';
        }
        ul.innerHTML = html;
    }

    // ── Por curso ───────────────────────────────────────────────────────────

    function renderPorCurso(cursos) {
        var tbody = document.getElementById('tabla-cursos');
        var tfoot = document.getElementById('tabla-cursos-total');
        if (!tbody) return;
        if (!cursos.length) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted small py-3">Sin cursos con alumnos.</td></tr>';
            if (tfoot) tfoot.innerHTML = '';
            return;
        }

        var html = '', totAlu = 0, totRiesgo = 0;
        for (var i = 0; i < cursos.length; i++) {
            var c = cursos[i];
            totAlu += c.alumnos;
            totRiesgo += c.enRiesgo;
            var prom = '<span class="text-muted small">Sin notas</span>';
            if (c.promedio != null && c.conNotas > 0) {
                var nivel = nivelNota(c.promedio);
                var ancho = Math.min(Math.max(c.promedio, 0), 100).toFixed(0);
                prom = '<div class="prom"><b class="c-' + nivel + '">' + c.promedio.toFixed(1) + '</b>'
                     + '<div class="progress"><div class="progress-bar" role="progressbar" style="width:' + ancho + '%;background:' + GCColores[nivel] + '"></div></div></div>';
            }
            var pctR = c.conNotas > 0 ? Math.round(c.enRiesgo / c.conNotas * 100) : 0;
            var riesgo = c.enRiesgo > 0
                ? '<b class="c-rojo">' + fmtNum(c.enRiesgo) + '</b> <span class="text-muted small">' + pctR + '%</span>'
                : '<span class="c-esmeralda font-weight-bold">0</span>';
            html += '<tr>'
                + '<td class="td-wrap font-weight-bold">' + esc(c.nombre) + '</td>'
                + '<td class="text-right">' + fmtNum(c.alumnos) + '</td>'
                + '<td>' + prom + '</td>'
                + '<td class="text-right text-nowrap">' + riesgo + '</td>'
                + '</tr>';
        }
        tbody.innerHTML = html;
        if (tfoot) {
            tfoot.innerHTML = '<tr><td>Total</td><td class="text-right">' + fmtNum(totAlu) + '</td><td></td>'
                + '<td class="text-right ' + (totRiesgo ? 'c-rojo' : '') + '">' + fmtNum(totRiesgo) + '</td></tr>';
        }
    }

    // ── Asistencia de hoy ───────────────────────────────────────────────────

    function renderAsistenciaHoy(a) {
        var cont = document.getElementById('asistencia-hoy');
        if (!cont) return;
        if (a.registrados === 0) {
            cont.innerHTML = '<p class="text-muted small mb-0">Todavía no se ha pasado lista hoy'
                + (a.esperados ? ' (' + fmtNum(a.esperados) + ' alumnos esperados).' : '.') + '</p>';
            return;
        }
        var pct = Math.round((a.presentes / a.registrados) * 100);
        cont.innerHTML = '<div class="asis-hoy">'
            + '<div class="d-flex align-items-baseline"><span class="asis-hoy-pct">' + pct + '%</span><span class="text-muted small ml-2">de presencia entre ' + fmtNum(a.registrados) + ' registrados</span></div>'
            + '<div class="progress"><div class="progress-bar bg-success" role="progressbar" style="width:' + pct + '%" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"></div></div>'
            + '<div class="asis-hoy-cifras">'
            +   '<span><b class="c-esmeralda">' + fmtNum(a.presentes) + '</b> presentes</span>'
            +   '<span><b class="c-rojo">' + fmtNum(a.ausentes) + '</b> ausentes</span>'
            +   '<span><b class="c-ambar">' + fmtNum(a.tardanzas) + '</b> tardanzas</span>'
            + '</div>'
            + (a.sinLista.length ? '<p class="small text-muted mb-0 mt-2">Faltan ' + a.sinLista.length + (a.sinLista.length === 1 ? ' curso' : ' cursos') + ' por pasar lista.</p>' : '')
            + '</div>';
    }

    // ── Cursos con más deuda ────────────────────────────────────────────────

    function renderDeuda(data) {
        var ul = document.getElementById('lista-deuda');
        if (!ul) return;
        if (!data.length) {
            ul.innerHTML = '<li class="text-muted small">Ningún curso tiene deuda pendiente.</li>';
            return;
        }
        var html = '';
        for (var i = 0; i < data.length; i++) {
            var r = data[i], n = r.AlumnosConDeuda || 0;
            html += '<li>'
                + '<span class="rank-num">' + (i + 1) + '</span>'
                + '<span class="nombre">' + esc(nombreCurso(r.Cur_Nombre)) + '</span>'
                + '<span class="monto"><b>' + fmtMoney(r.MontoTotal) + '</b><small class="c-rojo">' + n + (n === 1 ? ' alumno' : ' alumnos') + '</small></span>'
                + '</li>';
        }
        ul.innerHTML = html;
    }

    // ── Cobros por mes ──────────────────────────────────────────────────────

    function renderChartCobros(data) {
        if (_chartCobros) { _chartCobros.destroy(); _chartCobros = null; }
        var ctx = document.getElementById('chart-cobros');
        if (!ctx) return;

        var labels = [], cobrados = [], pendientes = [], total = 0;
        for (var i = 0; i < data.length; i++) {
            var row = data[i];
            labels.push(MESES_CORTOS[(row.Mes || 1) - 1]);
            cobrados.push(row.TotalCobrado || 0);
            pendientes.push(row.TotalPendiente || 0);
            total += row.TotalCobrado || 0;
        }
        setText('stat-total-cobros', total > 0 ? fmtMoney(total) + ' en ' + data.length + ' meses' : '');

        function serie(label, datos, color, relleno) {
            return {
                label: label, data: datos, borderColor: color,
                backgroundColor: relleno ? GCColores.suave(color) : 'transparent', fill: !!relleno,
                tension: 0.35, borderWidth: 2, pointRadius: 3, pointHoverRadius: 5,
                pointBackgroundColor: color, pointBorderColor: '#fff', pointBorderWidth: 1
            };
        }

        _chartCobros = new Chart(ctx, {
            type: 'line',
            data: { labels: labels, datasets: [serie('Cobrado', cobrados, GCColores.esmeralda, true), serie('Pendiente', pendientes, GCColores.ambar, false)] },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { position: 'top', align: 'end', labels: { usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 10, boxHeight: 10, padding: 12, font: { size: 12, weight: '600' } } },
                    tooltip: { callbacks: { label: function (c) { return ' ' + c.dataset.label + ': ' + fmtMoney(c.parsed.y); } } }
                },
                scales: {
                    x: { grid: { display: false }, ticks: { font: { size: 11 } } },
                    y: {
                        beginAtZero: true,
                        grid: { color: '#f1f5f9' },
                        ticks: {
                            font: { size: 11 },
                            callback: function (val) {
                                return (window.GC ? window.GC.currencySymbol() : 'L') + ' ' + (val >= 1000 ? (val / 1000).toFixed(0) + 'k' : val);
                            }
                        }
                    }
                }
            }
        });
    }

    // ── API pública ─────────────────────────────────────────────────────────

    return {
        init: function (url) {
            _baseUrl = url || '';
            poblarSelectores();
            cargar();
            $('#btn-actualizar').on('click', cargar);
            document.addEventListener('gc:moneda', cargar);
        }
    };
}());
