var DashboardConsulta = (function () {
    'use strict';

    var _baseUrl = '';
    var _chartEvolucion = null;
    var esc = GCDash.esc;

    function setText(id, value) {
        var el = document.getElementById(id);
        if (el) el.textContent = (value !== null && value !== undefined) ? value : '—';
    }

    function fmtNum(val) {
        if (val === null || val === undefined || val === '') return '—';
        return Number(val).toLocaleString('es-HN');
    }

    function limpio(t) { return String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); }

    function poblarSelectores() {
        var anioActual = new Date().getFullYear();
        var sel = document.getElementById('sel-anio');
        if (!sel) return;
        sel.innerHTML = '';
        for (var a = anioActual - 2; a <= anioActual + 1; a++) sel.add(new Option(a, a, false, a === anioActual));
    }

    // ── Carga ───────────────────────────────────────────────────────────────

    function cargar() {
        var anio = $('#sel-anio').val() || new Date().getFullYear();
        $.getJSON(_baseUrl + '?Anio=' + anio, function (res) {
            var d = res || {};
            renderFranja(d.Kpis || {});
            renderIndicadores(d.IndicadoresInstitucionales || []);
            renderCursos(d.MatriculaPorCurso || []);
            renderEvolucion(d.EvolucionMatricula || []);
            renderAlumnos(d);
            renderPersonal(d.EmpleadosPorDepartamento || [], d.EmpleadosPorCargo || []);
        }).fail(function (xhr, status, err) {
            console.warn('DashboardConsulta: error al cargar.', status, err);
            $('#lista-indicadores').html('<p class="text-danger small mb-0">No se pudo cargar el resumen. Probá con Actualizar.</p>');
        });
    }

    // ── Franja ──────────────────────────────────────────────────────────────

    function renderFranja(k) {
        setText('kpi-alumnos', fmtNum(k.TotalAlumnos));
        var act = k.TotalAlumnosActivos;
        setText('kpi-alumnos-label', act != null && act !== k.TotalAlumnos ? 'Alumnos · ' + fmtNum(act) + ' activos' : 'Alumnos');
        setText('kpi-empleados', fmtNum(k.TotalEmpleados));
        setText('kpi-empleados-label', k.TotalDocentes ? 'Empleados · ' + fmtNum(k.TotalDocentes) + ' docentes' : 'Empleados');
        setText('kpi-cursos', fmtNum(k.TotalCursos));
        setText('kpi-niveles', fmtNum(k.TotalNiveles));
        setText('kpi-niveles-label', k.TotalJornadas ? 'Niveles · ' + fmtNum(k.TotalJornadas) + ' jornadas' : 'Niveles');
        setText('kpi-clases', fmtNum(k.TotalClasesHorario));
        setText('kpi-cobrado', k.PorcentajeCobrado != null ? Number(k.PorcentajeCobrado).toFixed(1) + '%' : '—');
        var el = document.getElementById('kpi-cobrado');
        if (el) el.className = 'kpi-franja-valor ' + (Number(k.PorcentajeCobrado) >= 70 ? 'c-esmeralda' : (Number(k.PorcentajeCobrado) >= 40 ? 'c-ambar' : 'c-rojo'));
    }

    // ── Indicadores del año: cuadrícula compacta ────────────────────────────

    function renderIndicadores(data) {
        var cont = document.getElementById('lista-indicadores');
        if (!cont) return;
        if (!data.length) { cont.innerHTML = '<p class="text-muted small mb-0">Sin indicadores para este año.</p>'; return; }
        data = data.slice().sort(function (a, b) { return (a.Orden || 0) - (b.Orden || 0); });
        cont.innerHTML = data.map(function (ind) {
            var tipo = (ind.Tipo || '').toLowerCase();
            var cls = tipo === 'positive' ? ' positivo' : (tipo === 'negative' ? ' negativo' : '');
            return '<div class="indicador"><div class="indicador-valor' + cls + '">' + esc(ind.Valor || '—') + '</div>'
                 + '<div class="indicador-label">' + esc(ind.Indicador || '') + '</div></div>';
        }).join('');
    }

    // ── Matrícula por curso ─────────────────────────────────────────────────

    function renderCursos(data) {
        var total = data.reduce(function (s, c) { return s + (c.TotalAlumnos || 0); }, 0);
        setText('stat-cursos', total ? fmtNum(total) + ' alumnos' : '');
        var filas = data.slice().sort(function (a, b) { return (b.TotalAlumnos || 0) - (a.TotalAlumnos || 0); }).map(function (c) {
            return { texto: limpio(c.CursoNombre) + (c.NivelNombre ? ' · ' + limpio(c.NivelNombre) : ''), valor: c.TotalAlumnos || 0, etiqueta: fmtNum(c.TotalAlumnos) };
        });
        GCDash.barras('lista-cursos', filas, 'Sin alumnos matriculados.', GCColores.indigo);
    }

    // ── Evolución de matrícula ──────────────────────────────────────────────

    function renderEvolucion(data) {
        if (_chartEvolucion) { _chartEvolucion.destroy(); _chartEvolucion = null; }
        var ctx = document.getElementById('chart-evolucion');
        if (!ctx) return;
        data = data.slice().sort(function (a, b) { return a.Anio - b.Anio; });
        var labels = data.map(function (r) { return String(r.Anio); });
        var valores = data.map(function (r) { return r.TotalAlumnos || 0; });
        var conDato = valores.filter(function (v) { return v > 0; }).length;
        setText('stat-evolucion', conDato < 2 && conDato > 0 ? 'Solo hay datos de ' + labels[valores.findIndex(function (v) { return v > 0; })] : '');
        _chartEvolucion = new Chart(ctx, {
            type: 'bar',
            data: { labels: labels, datasets: [{ label: 'Alumnos', data: valores, backgroundColor: GCColores.indigo, borderRadius: 4, borderSkipped: false, maxBarThickness: 48 }] },
            options: {
                responsive: true, maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return ' ' + fmtNum(c.parsed.y) + ' alumnos'; } } } },
                scales: {
                    x: { grid: { display: false }, ticks: { font: { size: 11 } } },
                    y: { beginAtZero: true, grid: { color: '#f1f5f9' }, ticks: { font: { size: 11 }, precision: 0 } }
                }
            }
        });
    }

    // ── Alumnos y personal: listas con barra ────────────────────────────────

    function filas(data, campoTexto, campoValor) {
        return data.map(function (r) { return { texto: limpio(r[campoTexto]) || '—', valor: r[campoValor] || 0, etiqueta: fmtNum(r[campoValor]) }; });
    }

    function renderAlumnos(d) {
        GCDash.barras('lista-nivel', filas(d.MatriculaPorNivel || [], 'NivelNombre', 'TotalAlumnos'), 'Sin datos.', GCColores.indigo);
        GCDash.barras('lista-jornada', filas(d.MatriculaPorJornada || [], 'JornadaNombre', 'TotalAlumnos'), 'Sin datos.', GCColores.indigo);
        GCDash.barras('lista-genero', (d.AlumnosPorGenero || []).map(function (g) {
            return { texto: limpio(g.Genero) || '—', valor: g.Total || 0, etiqueta: fmtNum(g.Total), color: GCColores.genero(g.Genero) };
        }), 'Sin datos.');
        var edades = (d.AlumnosPorEdad || []).slice().sort(function (a, b) { return (a.Orden || 0) - (b.Orden || 0); });
        GCDash.barras('lista-edad', edades.map(function (e) {
            return { texto: limpio(e.RangoEdad) + ' años', valor: e.Total || 0, etiqueta: fmtNum(e.Total) };
        }), 'Sin datos.', GCColores.indigo);
    }

    function renderPersonal(deptos, cargos) {
        var total = deptos.reduce(function (s, x) { return s + (x.TotalEmpleados || 0); }, 0);
        setText('stat-deptos', total ? fmtNum(total) + ' empleados' : '');
        GCDash.barras('lista-departamento', filas(deptos, 'DepartamentoNombre', 'TotalEmpleados'), 'Sin datos.', GCColores.cian);
        GCDash.barras('lista-cargo', filas(cargos, 'CargoNombre', 'TotalEmpleados'), 'Sin datos.', GCColores.cian);
    }

    return {
        init: function (url) {
            _baseUrl = url || '';
            poblarSelectores();
            cargar();
            $('#btn-actualizar').on('click', cargar);
            $('#sel-anio').on('change', cargar);
        }
    };
}());
