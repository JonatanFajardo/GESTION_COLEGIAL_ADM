var DashboardSecretaria = (function () {
    'use strict';

    // Chart.js instances (destroy before recreate)
    var _chartMatriculaMes     = null;
    var _chartMatriculaSeccion = null;

    var _baseUrl = '';

    var MESES_CORTOS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];

    // Utilidades

    function fmtNum(val) {
        if (val === null || val === undefined || val === '') return '—';
        return Number(val).toLocaleString('es-HN');
    }

    function setText(id, value) {
        var el = document.getElementById(id);
        if (el) el.textContent = (value !== null && value !== undefined) ? value : '—';
    }

    function destroyChart(chart) {
        if (chart && typeof chart.destroy === 'function') {
            chart.destroy();
        }
        return null;
    }

    function cleanText(txt) {
        if (txt === null || txt === undefined) return '';
        return String(txt).replace(/\s+/g, ' ').trim();
    }

    function escapeHtml(s) {
        if (s === null || s === undefined) return '';
        return String(s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function initial(name) {
        var n = cleanText(name);
        if (!n) return '?';
        return n.charAt(0).toUpperCase();
    }

    function fmtFechaCorta(iso) {
        if (!iso) return '—';
        try {
            var d = new Date(iso);
            if (isNaN(d.getTime())) return '—';
            return d.toLocaleDateString('es-HN', { day: '2-digit', month: 'short' });
        } catch (e) { return '—'; }
    }

    // Poblar selector de Año

    function poblarSelectorAnio() {
        var anioActual = new Date().getFullYear();
        var selAnio = document.getElementById('sel-anio');
        if (!selAnio) return;

        selAnio.innerHTML = '';
        for (var a = anioActual - 2; a <= anioActual + 2; a++) {
            var opt = document.createElement('option');
            opt.value = a;
            opt.textContent = a;
            if (a === anioActual) opt.selected = true;
            selAnio.appendChild(opt);
        }
    }

    // Fetch y render

    function cargar() {
        var selAnio = document.getElementById('sel-anio');
        var anio = selAnio ? selAnio.value : new Date().getFullYear();
        var url = _baseUrl + '?Anio=' + anio;

        $.getJSON(url, function (res) {
            var d = res || {};
            renderKpis(d.Kpis                                || {});
            renderTramites(d.TramitesHoy                     || []);
            renderChartMatriculaMes(d.MatriculaPorMes        || []);
            renderChartMatriculaSeccion(d.MatriculaPorSeccion || []);
            renderDocsPorTipo(d.DocumentosPorTipo            || []);
            renderAlumnosDocs(d.AlumnosConDocsPendientes     || []);
            renderEncargados(d.EncargadosIncompletos         || []);
            renderCumpleanos(d.CumpleanosSemana              || []);
        }).fail(function (xhr, status, err) {
            console.warn('DashboardSecretaria: no se pudo cargar el resumen.', status, err);
        });
    }

    // KPI Cards

    function renderKpis(k) {
        setText('kpi-matriculados',     fmtNum(k.TotalMatriculados));
        setText('kpi-nuevas-mes',       fmtNum(k.NuevasMatriculasMes));
        setText('kpi-docs-pendientes',  fmtNum(k.DocumentosPendientes));
        setText('kpi-sin-foto',         fmtNum(k.AlumnosSinFoto));
        setText('kpi-enc-incompletos',  fmtNum(k.EncargadosIncompletos));
        setText('kpi-cumple-semana',    fmtNum(k.CumpleanosSemana));
    }

    // Bandeja Tramites de Hoy

    function renderTramites(data) {
        var cont = document.getElementById('lista-tramites');
        if (!cont) return;

        if (!data || data.length === 0) {
            cont.innerHTML = '<p class="text-center text-muted small py-4 mb-0">No hay trámites pendientes hoy.</p>';
            return;
        }

        // Ordenar por Orden ascendente si existe
        data.sort(function (a, b) {
            var oa = (a.Orden !== undefined && a.Orden !== null) ? a.Orden : 999;
            var ob = (b.Orden !== undefined && b.Orden !== null) ? b.Orden : 999;
            return oa - ob;
        });

        var iconos = {
            'cumple':    'fa-cake-candles',
            'documento': 'fa-file-lines',
            'foto':      'fa-camera'
        };

        // Una fila por trámite; el color sale de la urgencia (paleta estándar: rojo / ámbar / cian).
        var html = '<ul class="list-unstyled mb-0">';
        for (var i = 0; i < data.length; i++) {
            var t = data[i];
            var tipo = (t.Tipo || '').toLowerCase();
            var urgencia = (t.Urgencia || 'baja').toLowerCase();
            var icono = iconos[tipo] || 'fa-circle-info';

            var badgeClass = 'outline-badge-info', colorClass = 'c-cian';
            if (urgencia === 'alta')  { badgeClass = 'outline-badge-danger';  colorClass = 'c-rojo'; }
            if (urgencia === 'media') { badgeClass = 'outline-badge-warning'; colorClass = 'c-ambar'; }

            var urgLabel = urgencia.charAt(0).toUpperCase() + urgencia.slice(1);
            var alumno  = escapeHtml(cleanText(t.Alumno));
            var detalle = escapeHtml(cleanText(t.Detalle));

            html += '<li class="d-flex align-items-center py-2' + (i < data.length - 1 ? ' border-bottom' : '') + '">'
                +   '<i class="fas ' + icono + ' ' + colorClass + ' mr-3" style="width:18px;text-align:center"></i>'
                +   '<div class="flex-grow-1 mr-2">'
                +     '<span class="font-weight-bold">' + (alumno || '—') + '</span>'
                +     (detalle ? ' <span class="small text-muted">· ' + detalle + '</span>' : '')
                +   '</div>'
                +   '<span class="badge ' + badgeClass + '">' + urgLabel + '</span>'
                + '</li>';
        }
        cont.innerHTML = html + '</ul>';
    }

    // Chart Matricula por Mes (line, 2 series)

    function renderChartMatriculaMes(data) {
        _chartMatriculaMes = destroyChart(_chartMatriculaMes);
        var ctx = document.getElementById('chart-matricula-mes');
        if (!ctx) return;

        // Asegurar orden por Mes ascendente
        data.sort(function (a, b) { return (a.Mes || 0) - (b.Mes || 0); });

        var labels       = [];
        var nuevasActual = [];
        var nuevasAnter  = [];
        var totalActual  = 0;

        for (var i = 0; i < data.length; i++) {
            var row = data[i];
            var mesIdx = (row.Mes || 1) - 1;
            if (mesIdx < 0) mesIdx = 0;
            if (mesIdx > 11) mesIdx = 11;
            labels.push(MESES_CORTOS[mesIdx]);
            nuevasActual.push(row.NuevasActual   || 0);
            nuevasAnter.push(row.NuevasAnterior || 0);
            totalActual += (row.NuevasActual || 0);
        }

        var statEl = document.getElementById('stat-matricula-mes');
        if (statEl) statEl.textContent = totalActual > 0 ? totalActual.toLocaleString('es-HN') + ' nuevas YTD' : '';

        if (labels.length === 0) return;

        _chartMatriculaMes = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Año Actual',
                        data: nuevasActual,
                        borderColor: GCColores.indigo,
                        backgroundColor: GCColores.suave(GCColores.indigo),
                        fill: true,
                        tension: 0.4,
                        pointBackgroundColor: GCColores.indigo,
                        pointBorderColor: '#fff',
                        pointBorderWidth: 2,
                        pointRadius: 5,
                        pointHoverRadius: 7,
                        borderWidth: 2
                    },
                    {
                        label: 'Año Anterior',
                        data: nuevasAnter,
                        borderColor: '#94a3b8',
                        backgroundColor: 'transparent',
                        fill: false,
                        tension: 0.4,
                        pointBackgroundColor: '#94a3b8',
                        pointBorderColor: '#fff',
                        pointBorderWidth: 2,
                        pointRadius: 5,
                        pointHoverRadius: 7,
                        borderWidth: 2,
                        borderDash: [5, 4]
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: {
                        display: true,
                        position: 'top',
                        align: 'end',
                        labels: {
                            usePointStyle: true,
                            pointStyle: 'rectRounded',
                            boxWidth: 10,
                            boxHeight: 10,
                            padding: 14,
                            font: { size: 12, weight: '600' },
                            color: '#475569'
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function (c) {
                                return ' ' + c.dataset.label + ': ' + Number(c.parsed.y).toLocaleString('es-HN') + ' alumnos';
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { font: { size: 11 }, color: '#64748b' }
                    },
                    y: {
                        beginAtZero: true,
                        grid: { color: '#f1f5f9' },
                        ticks: { font: { size: 11 }, color: '#64748b' }
                    }
                }
            }
        });
    }

    // Chart Matricula por Curso (bar horizontal, agrupado por Cur_Nombre, top 8)

    function renderChartMatriculaSeccion(data) {
        _chartMatriculaSeccion = destroyChart(_chartMatriculaSeccion);
        var ctx = document.getElementById('chart-matricula-seccion');
        if (!ctx) return;

        // Agrupar por Cur_Nombre limpio
        var map = {};
        for (var i = 0; i < data.length; i++) {
            var row = data[i];
            var cur = cleanText(row.Cur_Nombre) || 'Sin nombre';
            if (!map[cur]) map[cur] = 0;
            map[cur] += (row.TotalAlumnos || 0);
        }

        // Convertir a array y top 8
        var arr = [];
        for (var k in map) {
            if (Object.prototype.hasOwnProperty.call(map, k)) {
                arr.push({ curso: k, total: map[k] });
            }
        }
        arr.sort(function (a, b) { return b.total - a.total; });
        arr = arr.slice(0, 8);

        var labels = arr.map(function (x) { return x.curso; });
        var valores = arr.map(function (x) { return x.total; });
        var totalGral = valores.reduce(function (a, b) { return a + b; }, 0);

        var statEl = document.getElementById('stat-matricula-seccion');
        if (statEl) statEl.textContent = totalGral > 0 ? totalGral.toLocaleString('es-HN') + ' alumnos' : '';

        if (labels.length === 0) return;

        _chartMatriculaSeccion = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Alumnos',
                    data: valores,
                    backgroundColor: GCColores.indigo,
                    borderRadius: 4,
                    borderSkipped: false
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function (c) {
                                return ' ' + c.parsed.x + ' alumnos';
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        grid: { color: '#f1f5f9' },
                        ticks: { font: { size: 11 }, color: '#64748b' }
                    },
                    y: {
                        grid: { display: false },
                        ticks: { font: { size: 11 }, color: '#334155' }
                    }
                }
            }
        });
    }

    // Documentos pendientes por tipo: un mini-indicador por tipo arriba de la lista de alumnos.

    function renderDocsPorTipo(data) {
        var cont = document.getElementById('docs-tipos');
        if (!cont) return;
        if (!data || data.length === 0) { cont.innerHTML = ''; cont.style.display = 'none'; return; }
        cont.style.display = '';
        cont.innerHTML = data.map(function (row) {
            return '<div class="mini-stat">'
                + '<div class="mini-stat-valor c-ambar">' + fmtNum(row.Pendientes || 0) + '</div>'
                + '<p class="mini-stat-label">' + escapeHtml(cleanText(row.TipoDocumento) || '—') + '</p>'
                + '</div>';
        }).join('');
    }

    // Alumnos con documentos pendientes: una línea por alumno (el detalle vive en Documentos del alumno).

    function renderAlumnosDocs(data) {
        var cont = document.getElementById('lista-alumnos-docs');
        if (!cont) return;

        if (!data || data.length === 0) {
            cont.innerHTML = '<p class="text-center text-muted small py-4 mb-0">Ningún alumno debe documentos.</p>';
            return;
        }

        var html = '<ul class="list-unstyled mb-0">';
        for (var i = 0; i < data.length; i++) {
            var row = data[i];
            var n = row.DocsPendientes || 0;
            html += '<li class="d-flex align-items-center py-2' + (i < data.length - 1 ? ' border-bottom' : '') + '">'
                +   '<div class="flex-grow-1 mr-2" style="min-width:0">'
                +     '<span class="font-weight-bold">' + escapeHtml(cleanText(row.Alumno) || '—') + '</span>'
                +     ' <span class="small text-muted">· ' + escapeHtml(cleanText(row.Curso) || '—') + '</span>'
                +   '</div>'
                +   '<span class="small font-weight-bold c-ambar text-nowrap">' + fmtNum(n) + (n === 1 ? ' documento' : ' documentos') + '</span>'
                + '</li>';
        }
        cont.innerHTML = html + '</ul>';
    }

    // Tabla Encargados Incompletos

    function renderEncargados(data) {
        var tbody = document.getElementById('tabla-encargados');
        if (!tbody) return;

        if (!data || data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" class="text-center text-muted small py-4">Sin datos disponibles.</td></tr>';
            return;
        }

        var html = '';
        for (var i = 0; i < data.length; i++) {
            var row = data[i];
            var nombre   = escapeHtml(cleanText(row.Nombre) || '—');
            var faltante = escapeHtml(cleanText(row.Faltante) || '—');
            html += '<tr>'
                + '<td class="font-weight-bold">' + nombre + '</td>'
                + '<td><span class="badge outline-badge-danger">' + faltante + '</span></td>'
                + '<td class="text-center font-weight-bold">' + fmtNum(row.AlumnosACargo) + '</td>'
                + '</tr>';
        }
        tbody.innerHTML = html;
    }

    // Lista Cumpleaños de la Semana

    function renderCumpleanos(data) {
        var cont = document.getElementById('lista-cumple');
        if (!cont) return;

        if (!data || data.length === 0) {
            cont.innerHTML = '<p class="text-center text-muted small py-4 mb-0">Sin cumpleaños esta semana.</p>';
            return;
        }

        var html = '';
        for (var i = 0; i < data.length; i++) {
            var row = data[i];
            var nombre = cleanText(row.Alumno) || '—';
            var curso  = escapeHtml(cleanText(row.Curso) || '—');
            var fecha  = fmtFechaCorta(row.Fecha);
            var edad   = (row.Edad !== null && row.Edad !== undefined) ? row.Edad + ' años' : '';

            html += '<div class="cumple-item">'
                +   '<div class="cumple-avatar">' + escapeHtml(initial(nombre)) + '</div>'
                +   '<div class="cumple-body">'
                +     '<div class="font-weight-bold text-truncate">' + escapeHtml(nombre) + '</div>'
                +     '<div class="small text-muted">' + curso + '</div>'
                +   '</div>'
                +   '<div class="cumple-right">'
                +     '<div class="font-weight-bold">' + fecha + '</div>'
                +     '<div class="small text-muted">' + edad + '</div>'
                +   '</div>'
                + '</div>';
        }
        cont.innerHTML = html;
    }

    // API pública

    var obj = {};

    obj.init = function (url) {
        _baseUrl = url || '';

        poblarSelectorAnio();
        cargar();

        var btn = document.getElementById('btn-actualizar');
        if (btn) {
            btn.addEventListener('click', function () {
                cargar();
            });
        }

        var selAnio = document.getElementById('sel-anio');
        if (selAnio) {
            selAnio.addEventListener('change', function () {
                cargar();
            });
        }
    };

    return obj;
}());
