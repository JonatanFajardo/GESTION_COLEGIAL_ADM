var DashboardDocente = (function () {
    'use strict';

    var _baseUrl = '';

    function fmtNum(val) {
        if (val === null || val === undefined || val === '') return '—';
        return Number(val).toLocaleString('es-HN');
    }

    function setText(id, value) {
        var el = document.getElementById(id);
        if (el) el.textContent = (value !== null && value !== undefined) ? value : '—';
    }

    function cargar() {
        // El UI controller hace passthrough crudo del API (PascalCase).
        $.getJSON(_baseUrl, function (res) {
            var d = res || {};

            // KPIs (DashboardDocente_KpisDocenteResult): TotalAlumnos, TotalMaterias
            var k = d.KpisDocente || {};
            setText('kpi-alumnosTotal', fmtNum(k.TotalAlumnos));
            setText('kpi-materias', fmtNum(k.TotalMaterias));

            var clases = d.ClasesHoy || [];
            setText('kpi-clasesHoy', fmtNum(clases.length));

            // Clases de hoy que todavía no tienen la asistencia registrada.
            var porPasar = clases.filter(function (c) { return !c.AsistenciaRegistrada; }).length;
            setText('kpi-listasPendientes', fmtNum(porPasar));

            renderClases(clases);
        }).fail(function (xhr, status, err) {
            console.warn('DashboardDocente: no se pudo cargar el resumen.', status, err);
            renderClases(null);
        });
    }

    function esc(t) {
        return $('<div>').text(t == null ? '' : String(t)).html();
    }

    function hora(t) {
        // "07:00:00" → "07:00"
        return t ? String(t).substring(0, 5) : '—';
    }

    function renderClases(clases) {
        var tbody = document.getElementById('tabla-clases-hoy');
        if (!tbody) return;
        if (clases === null) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted small py-4">No se pudieron cargar tus clases.</td></tr>';
            return;
        }
        if (!clases.length) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted small py-4">Hoy no tenés clases asignadas.</td></tr>';
            return;
        }
        clases.sort(function (a, b) { return String(a.HoraInicio).localeCompare(String(b.HoraInicio)); });
        tbody.innerHTML = clases.map(function (c) {
            var grado = [c.Cun_Descripcion, c.Sec_Descripcion].filter(Boolean).join(' · ');
            var asis = c.AsistenciaRegistrada
                ? '<span class="badge outline-badge-success">Registrada</span>'
                : '<span class="badge outline-badge-warning">Por pasar</span>';
            return '<tr>'
                + '<td class="text-nowrap font-weight-bold">' + hora(c.HoraInicio) + ' – ' + hora(c.HoraFin) + '</td>'
                + '<td>' + esc(c.Mat_Nombre || '—') + '</td>'
                + '<td><div>' + esc(grado || '—') + '</div><div class="small text-muted">' + esc(c.Cur_Nombre || '') + '</div></td>'
                + '<td>' + esc(c.Aul_Descripcion || '—') + '</td>'
                + '<td class="text-center">' + asis + '</td>'
                + '</tr>';
        }).join('');
    }

    var obj = {};

    obj.init = function (url) {
        _baseUrl = url || '';
        cargar();
    };

    return obj;
}());
