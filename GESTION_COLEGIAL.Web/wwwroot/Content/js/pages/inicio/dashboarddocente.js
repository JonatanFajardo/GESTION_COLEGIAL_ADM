var DashboardDocente = (function () {
    'use strict';

    var _baseUrl = '';
    var esc = GCDash.esc;

    function fmtNum(val) {
        if (val === null || val === undefined || val === '') return '—';
        return Number(val).toLocaleString('es-HN');
    }

    function setText(id, value) {
        var el = document.getElementById(id);
        if (el) el.textContent = (value !== null && value !== undefined) ? value : '—';
    }

    function hora(t) { return t ? String(t).substring(0, 5) : '—'; }   // "07:00:00" → "07:00"

    function cargar() {
        // El controller hace passthrough crudo del API (PascalCase).
        $.getJSON(_baseUrl, function (res) {
            var d = res || {};
            var k = d.KpisDocente || {};
            var clases = (d.ClasesHoy || []).slice().sort(function (a, b) { return String(a.HoraInicio).localeCompare(String(b.HoraInicio)); });
            var porPasar = clases.filter(function (c) { return !c.AsistenciaRegistrada; });

            setText('kpi-clasesHoy', fmtNum(clases.length));
            setText('kpi-listasPendientes', fmtNum(porPasar.length));
            setText('kpi-alumnosTotal', fmtNum(k.TotalAlumnos));
            setText('kpi-materias', fmtNum(k.TotalMaterias));

            renderClases(clases);
            renderPorAtender(porPasar);
        }).fail(function (xhr, status, err) {
            console.warn('DashboardDocente: no se pudo cargar el resumen.', status, err);
            $('#clases-hoy').html('<p class="text-danger small mb-0">No se pudieron cargar tus clases.</p>');
            $('#lista-pendientes').html('<li class="lista-pendientes-vacio text-danger">No se pudo cargar.</li>');
        });
    }

    function renderClases(clases) {
        var cont = document.getElementById('clases-hoy');
        if (!cont) return;
        setText('stat-clases', clases.length ? clases.length + (clases.length === 1 ? ' clase' : ' clases') : '');
        if (!clases.length) { cont.innerHTML = '<p class="text-muted small mb-0">Hoy no tenés clases asignadas.</p>'; return; }
        var filas = clases.map(function (c) {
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
        cont.innerHTML = '<div class="table-responsive"><table class="table table-hover table-sm mb-0">'
            + '<thead><tr><th>Hora</th><th>Materia</th><th>Grado y sección</th><th>Aula</th><th class="text-center">Asistencia</th></tr></thead>'
            + '<tbody>' + filas + '</tbody></table></div>';
    }

    // Un solo aviso con las listas que faltan: el detalle clase por clase ya está en la tabla de al lado.
    function renderPorAtender(porPasar) {
        var items = [];
        if (porPasar.length) {
            var primeras = porPasar.slice(0, 3).map(function (c) { return hora(c.HoraInicio) + ' ' + (c.Mat_Nombre || '—'); });
            items.push({
                urg: 'media', area: 'Asistencia',
                texto: porPasar.length + (porPasar.length === 1 ? ' lista por pasar hoy' : ' listas por pasar hoy'),
                detalle: primeras.join(' · ') + (porPasar.length > 3 ? ' y ' + (porPasar.length - 3) + ' más' : ''),
                href: '/AsistenciaAdm', destino: 'Docencia diaria'
            });
        }
        GCDash.pendientes('lista-pendientes', items, 'Nada por atender. Todas tus listas de hoy están pasadas.');
    }

    return {
        init: function (url) {
            _baseUrl = url || '';
            cargar();
        }
    };
}());
