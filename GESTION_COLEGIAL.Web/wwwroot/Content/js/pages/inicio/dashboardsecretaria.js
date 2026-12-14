var DashboardSecretaria = (function () {
    'use strict';

    var _chartMatriculaMes = null;
    var _baseUrl = '';
    var _verDocumentos = false;

    var MESES_CORTOS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    var esc = GCDash.esc;

    function fmtNum(val) {
        if (val === null || val === undefined || val === '') return '—';
        return Number(val).toLocaleString('es-HN');
    }

    function setText(id, value) {
        var el = document.getElementById(id);
        if (el) el.textContent = (value !== null && value !== undefined) ? value : '—';
    }

    function limpio(txt) { return txt == null ? '' : String(txt).replace(/\s+/g, ' ').trim(); }

    function plural(n, uno, varios) { return fmtNum(n) + ' ' + (n === 1 ? uno : varios); }

    function poblarSelectorAnio() {
        var anioActual = new Date().getFullYear();
        var sel = document.getElementById('sel-anio');
        if (!sel) return;
        sel.innerHTML = '';
        for (var a = anioActual - 2; a <= anioActual + 2; a++) sel.add(new Option(a, a, false, a === anioActual));
    }

    // ── Carga ───────────────────────────────────────────────────────────────

    function cargar() {
        var anio = $('#sel-anio').val() || new Date().getFullYear();
        $.getJSON(_baseUrl + '?Anio=' + anio, function (res) {
            var d = res || {};
            var k = d.Kpis || {};
            renderFranja(k);
            renderPorAtender(k, d.TramitesHoy || [], d.DocumentosPorTipo || [], d.EncargadosIncompletos || []);
            renderAlumnosDocs(d.AlumnosConDocsPendientes || [], k.DocumentosPendientes || 0);
            renderCumpleanos(d.CumpleanosSemana || []);
            renderEncargados(d.EncargadosIncompletos || [], k.EncargadosIncompletos || 0);
            renderChartMatriculaMes(d.MatriculaPorMes || []);
        }).fail(function (xhr, status, err) {
            console.warn('DashboardSecretaria: no se pudo cargar el resumen.', status, err);
            $('#lista-pendientes').html('<li class="lista-pendientes-vacio text-danger">No se pudo cargar el resumen. Probá con Actualizar.</li>');
        });
    }

    // ── Franja ──────────────────────────────────────────────────────────────

    function renderFranja(k) {
        setText('kpi-matriculados',    fmtNum(k.TotalMatriculados));
        setText('kpi-nuevas-mes',      fmtNum(k.NuevasMatriculasMes));
        setText('kpi-docs-pendientes', fmtNum(k.DocumentosPendientes));
        setText('kpi-sin-foto',        fmtNum(k.AlumnosSinFoto));
        setText('kpi-enc-incompletos', fmtNum(k.EncargadosIncompletos));
        setText('kpi-cumple-semana',   fmtNum(k.CumpleanosSemana));
    }

    // ── Por atender: un renglón por tipo de trámite (no uno por alumno) ─────

    function nombres(lista, campo, max) {
        var n = lista.slice(0, max).map(function (x) { return limpio(x[campo]); }).filter(Boolean);
        return n.join(' · ') + (lista.length > max ? ' y ' + (lista.length - max) + ' más' : '');
    }

    function renderPorAtender(k, tramites, docsTipo, encargados) {
        var items = [];
        var nDocs = k.DocumentosPendientes || 0;
        if (nDocs) {
            items.push({
                urg: 'media', area: 'Documentos',
                texto: plural(nDocs, 'alumno debe documentos', 'alumnos deben documentos'),
                detalle: docsTipo.map(function (t) { return limpio(t.TipoDocumento) + ': ' + fmtNum(t.Pendientes); }).join(' · '),
                href: _verDocumentos ? '/DocumentosAlumnoAdm' : null, destino: _verDocumentos ? 'Documentos del alumno' : ''
            });
        }
        var nFoto = k.AlumnosSinFoto || 0;
        if (nFoto) {
            var fotos = tramites.filter(function (t) { return (t.Tipo || '').toLowerCase() === 'foto'; });
            items.push({
                urg: 'baja', area: 'Carnet',
                texto: plural(nFoto, 'alumno sin foto para el carnet', 'alumnos sin foto para el carnet'),
                detalle: fotos.length ? nombres(fotos, 'Alumno', 3) : '',
                href: '/Alumnos', destino: 'Alumnos'
            });
        }
        var nEnc = k.EncargadosIncompletos || 0;
        if (nEnc) {
            items.push({
                urg: 'baja', area: 'Encargados',
                texto: plural(nEnc, 'encargado con datos incompletos', 'encargados con datos incompletos'),
                detalle: 'Falta teléfono o correo para avisarles',
                href: '/Encargados', destino: 'Encargados'
            });
        }
        // Otros trámites que mande la API (no foto/documento/cumpleaños, que ya están arriba o al lado).
        for (var i = 0; i < tramites.length; i++) {
            var t = tramites[i], tipo = (t.Tipo || '').toLowerCase();
            if (tipo === 'foto' || tipo === 'documento' || tipo === 'cumple') continue;
            items.push({ urg: (t.Urgencia || 'baja').toLowerCase(), area: 'Trámite', texto: limpio(t.Alumno), detalle: limpio(t.Detalle) });
        }
        GCDash.pendientes('lista-pendientes', items, 'Nada por atender. Expedientes completos.');
    }

    // ── Listas ──────────────────────────────────────────────────────────────

    function renderAlumnosDocs(data, total) {
        var ul = document.getElementById('lista-alumnos-docs');
        if (!ul) return;
        if (!data.length) { ul.innerHTML = '<li class="text-muted small">Ningún alumno debe documentos.</li>'; return; }
        var html = '';
        for (var i = 0; i < Math.min(data.length, 6); i++) {
            var r = data[i], n = r.DocsPendientes || 0;
            html += '<li><span class="lm-info"><div class="font-weight-bold">' + esc(limpio(r.Alumno) || '—') + '</div>'
                + '<div class="small text-muted">' + esc(limpio(r.Curso) || '—') + '</div></span>'
                + '<span class="lm-monto c-ambar">' + plural(n, 'documento', 'documentos') + '</span></li>';
        }
        if (total > 6) html += '<li class="small text-muted">y ' + fmtNum(total - Math.min(data.length, 6)) + ' alumnos más</li>';
        ul.innerHTML = html;
    }

    function renderEncargados(data, total) {
        var ul = document.getElementById('lista-encargados');
        if (!ul) return;
        if (!data.length) { ul.innerHTML = '<li class="text-muted small">Todos los encargados tienen sus datos completos.</li>'; return; }
        var html = '';
        for (var i = 0; i < Math.min(data.length, 5); i++) {
            var r = data[i], a = r.AlumnosACargo || 0;
            html += '<li><span class="lm-info"><div class="font-weight-bold">' + esc(limpio(r.Nombre) || '—') + '</div>'
                + '<div class="small text-muted">' + (a ? plural(a, 'alumno a cargo', 'alumnos a cargo') : 'Sin alumnos a cargo') + '</div></span>'
                + '<span class="badge outline-badge-danger">' + esc(limpio(r.Faltante) || '—') + '</span></li>';
        }
        if (total > 5) html += '<li class="small text-muted">y ' + fmtNum(total - Math.min(data.length, 5)) + ' más</li>';
        ul.innerHTML = html;
    }

    // Cumpleaños: los que faltan de la semana (hoy primero), hasta 6.
    function renderCumpleanos(data) {
        var ul = document.getElementById('lista-cumple');
        if (!ul) return;
        var hoy = new Date(); hoy.setHours(0, 0, 0, 0);
        var proximos = data.filter(function (r) {
            var f = new Date(r.Fecha); f.setHours(0, 0, 0, 0);
            return !isNaN(f) && f >= hoy;
        }).sort(function (a, b) { return new Date(a.Fecha) - new Date(b.Fecha); });
        setText('stat-cumple', data.length ? plural(data.length, 'esta semana', 'esta semana') : '');
        if (!proximos.length) {
            ul.innerHTML = '<li class="text-muted small">' + (data.length ? 'Ya pasaron todos los de esta semana.' : 'Sin cumpleaños esta semana.') + '</li>';
            return;
        }
        var html = '';
        for (var i = 0; i < Math.min(proximos.length, 6); i++) {
            var r = proximos[i], f = new Date(r.Fecha); f.setHours(0, 0, 0, 0);
            var esHoy = f.getTime() === hoy.getTime();
            html += '<li><span class="lm-chip cian' + (esHoy ? ' hoy' : '') + '">' + (esHoy ? 'Hoy' : f.getDate()) + '<small>' + (esHoy ? '&nbsp;' : MESES_CORTOS[f.getMonth()]) + '</small></span>'
                + '<span class="lm-info"><div class="font-weight-bold">' + esc(limpio(r.Alumno) || '—') + '</div>'
                + '<div class="small text-muted">' + esc(limpio(r.Curso) || '') + '</div></span>'
                + '<span class="small text-muted text-nowrap">' + (r.Edad != null ? 'Cumple ' + r.Edad : '') + '</span></li>';
        }
        if (proximos.length > 6) html += '<li class="small text-muted">y ' + (proximos.length - 6) + ' más esta semana</li>';
        ul.innerHTML = html;
    }

    // ── Nuevas matrículas por mes ───────────────────────────────────────────

    function renderChartMatriculaMes(data) {
        if (_chartMatriculaMes) { _chartMatriculaMes.destroy(); _chartMatriculaMes = null; }
        var ctx = document.getElementById('chart-matricula-mes');
        if (!ctx) return;
        data = data.slice().sort(function (a, b) { return (a.Anio - b.Anio) || (a.Mes - b.Mes); });
        var labels = [], actual = [], anterior = [], total = 0;
        for (var i = 0; i < data.length; i++) {
            labels.push(MESES_CORTOS[Math.min(Math.max((data[i].Mes || 1) - 1, 0), 11)]);
            actual.push(data[i].NuevasActual || 0);
            anterior.push(data[i].NuevasAnterior || 0);
            total += data[i].NuevasActual || 0;
        }
        setText('stat-matricula-mes', total > 0 ? plural(total, 'nueva', 'nuevas') + ' en ' + data.length + ' meses' : '');

        _chartMatriculaMes = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    { label: 'Este año', data: actual, borderColor: GCColores.indigo, backgroundColor: GCColores.suave(GCColores.indigo), fill: true, tension: 0.35, borderWidth: 2, pointRadius: 3, pointBackgroundColor: GCColores.indigo },
                    { label: 'Año anterior', data: anterior, borderColor: GCColores.gris, backgroundColor: 'transparent', fill: false, tension: 0.35, borderWidth: 2, borderDash: [5, 4], pointRadius: 3, pointBackgroundColor: GCColores.gris }
                ]
            },
            options: {
                responsive: true, maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { position: 'top', align: 'end', labels: { usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 10, boxHeight: 10, padding: 12, font: { size: 12, weight: '600' } } },
                    tooltip: { callbacks: { label: function (c) { return ' ' + c.dataset.label + ': ' + fmtNum(c.parsed.y) + ' alumnos'; } } }
                },
                scales: {
                    x: { grid: { display: false }, ticks: { font: { size: 11 } } },
                    y: { beginAtZero: true, grid: { color: '#f1f5f9' }, ticks: { font: { size: 11 }, precision: 0 } }
                }
            }
        });
    }

    return {
        init: function (url, verDocumentos) {
            _baseUrl = url || '';
            _verDocumentos = !!verDocumentos;
            poblarSelectorAnio();
            cargar();
            $('#btn-actualizar').on('click', cargar);
            $('#sel-anio').on('change', cargar);
        }
    };
}());
