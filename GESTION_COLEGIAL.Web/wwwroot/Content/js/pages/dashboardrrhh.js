var DashboardRRHH = (function () {
    'use strict';

    var _baseUrl = '';
    var _charts  = {};

    var MESES_CORTOS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    var MESES_LARGOS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

    function setText(id, value) {
        var el = document.getElementById(id);
        if (el) el.textContent = (value !== null && value !== undefined) ? value : '—';
    }

    function fmtNum(val) {
        if (val === null || val === undefined || val === '') return '—';
        return Number(val).toLocaleString('es-HN');
    }

    function fmtFecha(val) {
        if (!val) return '—';
        var d = new Date(val);
        if (isNaN(d)) return '—';
        return d.getDate() + ' ' + MESES_CORTOS[d.getMonth()];
    }

    function destroyChart(key) {
        if (_charts[key] && typeof _charts[key].destroy === 'function') _charts[key].destroy();
        _charts[key] = null;
    }

    function esHoy(dia, mes) {
        var h = new Date();
        return h.getDate() === dia && (h.getMonth() + 1) === mes;
    }

    function poblarSelectores() {
        var anioActual = new Date().getFullYear();
        var mesActual  = new Date().getMonth() + 1;
        var selAnio = document.getElementById('sel-anio');
        var selMes  = document.getElementById('sel-mes');
        if (!selAnio || !selMes) return;
        selAnio.innerHTML = ''; selMes.innerHTML = '';
        for (var a = anioActual - 2; a <= anioActual + 1; a++) {
            var optA = document.createElement('option');
            optA.value = a; optA.textContent = a;
            if (a === anioActual) optA.selected = true;
            selAnio.appendChild(optA);
        }
        for (var m = 1; m <= 12; m++) {
            var optM = document.createElement('option');
            optM.value = m; optM.textContent = MESES_LARGOS[m - 1];
            if (m === mesActual) optM.selected = true;
            selMes.appendChild(optM);
        }
    }

    function cargar() {
        var anio = (document.getElementById('sel-anio') || {}).value || new Date().getFullYear();
        var mes  = (document.getElementById('sel-mes')  || {}).value || (new Date().getMonth() + 1);
        $.getJSON(_baseUrl + '?Anio=' + anio + '&Mes=' + mes, function (res) {
            var d = res || {};
            var k = d.Kpis || {};
            var nPend = renderPendientes(d.SolicitudesPendientes || [], d.Alertas || []);
            renderFranja(k, nPend, anio);
            renderAsistenciaHoy(k);
            renderChartAsistenciaDiaria(d.AsistenciaDiaria || []);
            renderChartDepartamento(d.PorDepartamento || []);
            renderChartCargo(d.PorCargo || []);
            renderChartGenero(d.PorGenero || []);
            renderChartEdad(d.PorEdad || []);
            renderChartNuevos(d.NuevosPorMes || []);
            renderCumpleanos(d.Cumpleanos || [], Number(anio), Number(mes));
            renderAntiguedad(d.TopAntiguedad || []);
        }).fail(function (xhr, status, err) {
            console.warn('DashboardRRHH: error al cargar.', status, err);
            var ul = document.getElementById('lista-pendientes');
            if (ul) ul.innerHTML = '<li class="lista-pendientes-vacio">No se pudo cargar. Probá con Actualizar.</li>';
        });
    }

    function esc(t) {
        return String(t === null || t === undefined ? '' : t)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function soloFecha(val) {
        var d = new Date(val);
        if (isNaN(d)) return null;
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }

    function hoySinHora() {
        var h = new Date();
        return new Date(h.getFullYear(), h.getMonth(), h.getDate());
    }

    function renderFranja(k, nPend, anio) {
        setText('kpi-activos', fmtNum(k.TotalEmpleadosActivos));
        setText('kpi-nuevos', k.NuevosEmpleadosAnio ? '+' + fmtNum(k.NuevosEmpleadosAnio) : '0');
        setText('kpi-nuevos-label', 'Ingresaron en ' + anio);
        setText('kpi-por-resolver', fmtNum(nPend));
        var elPend = document.getElementById('kpi-por-resolver');
        if (elPend) elPend.classList.toggle('c-ambar', nPend > 0);
        setText('kpi-cumple-mes', fmtNum(k.CumpleanosMes));
        var pres = k.PresentesHoy || 0, total = pres + (k.AusentesHoy || 0) + (k.TardanzasHoy || 0);
        setText('kpi-pct-hoy', total > 0 ? Math.round((pres / total) * 100) + '%' : '—');
    }

    // "Por resolver": solicitudes sin aprobar + alertas que no repiten las solicitudes.
    // Cada fila lleva a la pantalla dueña; aquí no se aprueba nada.
    function renderPendientes(solicitudes, alertas) {
        var ul = document.getElementById('lista-pendientes');
        if (!ul) return 0;
        var hoy = hoySinHora(), DIA = 86400000;
        var badge = { 'Vacaciones': 'outline-badge-info', 'Permiso': 'outline-badge-warning', 'Incapacidad': 'outline-badge-danger' };
        var html = '';

        for (var i = 0; i < solicitudes.length; i++) {
            var s = solicitudes[i], tipo = s.Tipo || '—';
            var ini = soloFecha(s.Vac_FechaInicio), fin = soloFecha(s.Vac_FechaFin) || ini;
            var dias = s.Vac_DiasTotal || 0;
            var periodo = fmtFecha(s.Vac_FechaInicio) + (fin && ini && fin.getTime() !== ini.getTime() ? ' – ' + fmtFecha(s.Vac_FechaFin) : '')
                        + ' · ' + dias + (dias === 1 ? ' día' : ' días');
            var estado = '';
            if (fin && fin < hoy)        estado = '<span class="text-danger font-weight-bold">Ya pasó sin resolver</span>';
            else if (ini && ini <= hoy)  estado = '<span class="c-ambar font-weight-bold">En curso</span>';
            else if (ini) {
                var n = Math.round((ini - hoy) / DIA);
                estado = n === 1 ? 'Empieza mañana' : 'Empieza en ' + n + ' días';
            }
            html += '<li><a class="fila-pendiente" href="/VacacionesAdm" title="Abrir Vacaciones y permisos">'
                  +   '<span><span class="badge ' + (badge[tipo] || 'outline-badge-info') + '">' + esc(tipo) + '</span></span>'
                  +   '<span class="fila-quien"><div class="font-weight-bold">' + esc(s.NombreEmpleado || '—') + '</div>'
                  +     '<div class="small text-muted">' + esc(s.Cargo || '') + (s.Vac_Motivo ? ' · ' + esc(s.Vac_Motivo) : '') + '</div></span>'
                  +   '<span class="fila-cuando"><div>' + periodo + '</div><div>' + estado + '</div></span>'
                  +   '<span class="fila-ir"><i class="bi bi-chevron-right"></i></span>'
                  + '</a></li>';
        }

        var extra = 0;
        var destino = { 'contacto': '/Empleados' };
        for (var j = 0; j < alertas.length; j++) {
            var a = alertas[j], t = (a.Tipo || '').toLowerCase();
            if (t === 'solicitudes' || t === 'cumpleanos') continue;   // ya están en la lista o en Próximos cumpleaños
            extra++;
            var urg = (a.Urgencia || 'baja').toLowerCase();
            var cls = urg === 'alta' ? 'outline-badge-danger' : (urg === 'media' ? 'outline-badge-warning' : 'outline-badge-info');
            var cuerpo = '<span><span class="badge ' + cls + '">Alerta</span></span>'
                       + '<span class="fila-quien"><div class="font-weight-bold">' + esc(a.Mensaje || '') + '</div></span>'
                       + '<span class="fila-cuando"></span>';
            html += destino[t]
                ? '<li><a class="fila-pendiente" href="' + destino[t] + '">' + cuerpo + '<span class="fila-ir"><i class="bi bi-chevron-right"></i></span></a></li>'
                : '<li><div class="fila-pendiente">' + cuerpo + '<span></span></div></li>';
        }

        ul.innerHTML = html || '<li class="lista-pendientes-vacio"><i class="bi bi-check-circle text-success mr-1"></i>Nada pendiente. Todas las solicitudes están resueltas.</li>';
        return solicitudes.length + extra;
    }

    function renderAsistenciaHoy(k) {
        var cont = document.getElementById('asistencia-hoy');
        if (!cont) return;
        var pres = k.PresentesHoy || 0, ause = k.AusentesHoy || 0, tard = k.TardanzasHoy || 0;
        var total = pres + ause + tard;
        if (total === 0) {
            cont.innerHTML = '<p class="text-muted small mb-0">Todavía no hay asistencia registrada hoy.</p>';
            return;
        }
        var pct = Math.round((pres / total) * 100);
        cont.innerHTML = '<div class="asis-hoy">'
            + '<div class="d-flex align-items-baseline"><span class="asis-hoy-pct">' + pct + '%</span><span class="text-muted small ml-2">de presencia</span></div>'
            + '<div class="progress"><div class="progress-bar bg-success" role="progressbar" style="width:' + pct + '%" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"></div></div>'
            + '<div class="asis-hoy-cifras">'
            +   '<span><b class="c-esmeralda">' + fmtNum(pres) + '</b> presentes</span>'
            +   '<span><b class="c-rojo">' + fmtNum(ause) + '</b> ausentes</span>'
            +   '<span><b class="c-ambar">' + fmtNum(tard) + '</b> tardanzas</span>'
            + '</div></div>';
    }

    // Próximos cumpleaños: del mes elegido; si es el mes en curso, solo de hoy en adelante.
    function renderCumpleanos(data, anio, mes) {
        var ul = document.getElementById('lista-cumpleanos');
        if (!ul) return;
        var link = document.getElementById('link-cumples');
        if (link) link.innerHTML = (data.length ? 'Ver los ' + data.length : 'Ver todos') + ' <i class="bi bi-arrow-right"></i>';
        var h = new Date(), esMesActual = (h.getFullYear() === anio && (h.getMonth() + 1) === mes);
        var lista = data.filter(function (c) { return !esMesActual || (c.Dia || 0) >= h.getDate(); })
                        .sort(function (a, b) { return (a.Dia || 0) - (b.Dia || 0); });
        if (lista.length === 0) {
            ul.innerHTML = '<li class="text-muted small">' + (data.length ? 'Nadie más cumple años este mes.' : 'Sin cumpleaños este mes.') + '</li>';
            return;
        }
        var html = '';
        for (var i = 0; i < Math.min(lista.length, 5); i++) {
            var c = lista[i], hoyFlag = esMesActual && esHoy(c.Dia, mes);
            html += '<li' + (hoyFlag ? ' class="es-hoy"' : '') + '>'
                  + '<span class="nombre">' + esc(c.NombreCompleto || '—') + (c.Cargo ? ' <span class="cargo">· ' + esc(c.Cargo) + '</span>' : '') + '</span>'
                  + (hoyFlag ? '<span class="badge badge-primary">Hoy</span>' : '<span class="small text-muted text-nowrap">' + c.Dia + ' ' + MESES_CORTOS[mes - 1] + '</span>')
                  + '</li>';
        }
        ul.innerHTML = html;
    }

    function renderChartAsistenciaDiaria(data) {
        destroyChart('asist-diaria');
        var ctx = document.getElementById('chart-asistencia-diaria');
        if (!ctx) return;
        var labels = [], pres = [], ause = [], tard = [];
        for (var i = 0; i < data.length; i++) {
            labels.push(fmtFecha(data[i].Fecha));
            pres.push(data[i].Presentes || 0);
            ause.push(data[i].Ausentes  || 0);
            tard.push(data[i].Tardanzas || 0);
        }
        // Sin registros: una línea de texto en vez de un gráfico vacío.
        var hayDatos = pres.concat(ause, tard).some(function (v) { return v > 0; });
        var vacio = document.getElementById('asistencia-diaria-vacia');
        if (vacio) vacio.classList.toggle('d-none', hayDatos);
        ctx.style.display = hayDatos ? '' : 'none';
        if (!hayDatos) return;
        _charts['asist-diaria'] = new Chart(ctx, {
            type: 'line',
            data: { labels: labels, datasets: [
                { label:'Presentes', data:pres, borderColor:GCColores.esmeralda, backgroundColor:GCColores.suave(GCColores.esmeralda, .1), fill:true, tension:0.4, pointBackgroundColor:GCColores.esmeralda, pointBorderColor:'#fff', pointBorderWidth:2, pointRadius:4, pointHoverRadius:6, borderWidth:2 },
                { label:'Ausentes',  data:ause, borderColor:GCColores.rojo, backgroundColor:'transparent', fill:false, tension:0.4, pointBackgroundColor:GCColores.rojo, pointBorderColor:'#fff', pointBorderWidth:2, pointRadius:4, pointHoverRadius:6, borderWidth:2 },
                { label:'Tardanzas', data:tard, borderColor:GCColores.ambar, backgroundColor:'transparent', fill:false, tension:0.4, pointBackgroundColor:GCColores.ambar, pointBorderColor:'#fff', pointBorderWidth:2, pointRadius:4, pointHoverRadius:6, borderWidth:2 }
            ]},
            options: {
                responsive:true, maintainAspectRatio:true, interaction:{mode:'index',intersect:false},
                plugins: { legend:{display:true,position:'top',align:'end',labels:{usePointStyle:true,pointStyle:'circle',boxWidth:8,boxHeight:8,padding:12,font:{size:11,weight:'600'},color:'#475569'}} },
                scales: { x:{grid:{display:false},ticks:{font:{size:10},color:'#64748b',maxRotation:45}}, y:{beginAtZero:true,grid:{color:'#f1f5f9'},ticks:{font:{size:11},color:'#64748b',precision:0}} }
            }
        });
    }

    function renderChartDepartamento(data) {
        destroyChart('departamento');
        var ctx = document.getElementById('chart-departamento');
        if (!ctx) return;
        var labels = [], valores = [], total = 0;
        var palette = GCColores.serie;
        for (var i = 0; i < data.length; i++) { labels.push(data[i].Departamento||'—'); valores.push(data[i].TotalEmpleados||0); total+=data[i].TotalEmpleados||0; }
        var el = document.getElementById('stat-total-depto');
        if (el) el.textContent = total + ' empleados';
        _charts['departamento'] = new Chart(ctx, {
            type: 'doughnut',
            data: { labels:labels, datasets:[{data:valores, backgroundColor:palette.slice(0,labels.length), borderWidth:2, borderColor:'#fff'}] },
            options: {
                responsive:true, maintainAspectRatio:false, cutout:'60%',
                plugins: { legend:{position:'bottom',labels:{font:{size:11},boxWidth:12,padding:10}}, tooltip:{callbacks:{label:function(c){var t=c.dataset.data.reduce(function(a,b){return a+b;},0);return ' '+c.label+': '+c.parsed+' ('+((c.parsed/t)*100).toFixed(1)+'%)';}}} }
            }
        });
    }

    function renderChartCargo(data) {
        destroyChart('cargo');
        var ctx = document.getElementById('chart-cargo');
        if (!ctx) return;
        var labels = [], valores = [];
        for (var i = 0; i < data.length; i++) { labels.push(data[i].Cargo||'—'); valores.push(data[i].TotalEmpleados||0); }
        _charts['cargo'] = new Chart(ctx, {
            type:'bar',
            data:{labels:labels,datasets:[{label:'Empleados',data:valores,backgroundColor:GCColores.cian,borderRadius:5,borderSkipped:false}]},
            options:{indexAxis:'y',responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:function(c){return ' '+c.parsed.x+' empleados';}}}},scales:{x:{beginAtZero:true,grid:{color:'#f1f5f9'},ticks:{font:{size:11},color:'#64748b',precision:0}},y:{grid:{display:false},ticks:{font:{size:11},color:'#334155'}}}}
        });
    }

    function renderChartGenero(data) {
        destroyChart('genero');
        var ctx = document.getElementById('chart-genero');
        if (!ctx) return;
        var labels = [], valores = [];
        for (var i = 0; i < data.length; i++) { labels.push(data[i].Genero||'—'); valores.push(data[i].Total||0); }
        _charts['genero'] = new Chart(ctx, {
            type:'pie',
            data:{labels:labels,datasets:[{data:valores,backgroundColor:labels.map(GCColores.genero),borderWidth:2,borderColor:'#fff'}]},
            options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{font:{size:11},boxWidth:12,padding:10}},tooltip:{callbacks:{label:function(c){var t=c.dataset.data.reduce(function(a,b){return a+b;},0);return ' '+c.label+': '+c.parsed+' ('+((c.parsed/t)*100).toFixed(1)+'%)';}}}}}
        });
    }

    function renderChartEdad(data) {
        destroyChart('edad');
        var ctx = document.getElementById('chart-edad');
        if (!ctx) return;
        var labels = [], valores = [];
        var colors = GCColores.serie;
        for (var i = 0; i < data.length; i++) { labels.push(data[i].RangoEdad||'—'); valores.push(data[i].Total||0); }
        _charts['edad'] = new Chart(ctx, {
            type:'bar',
            data:{labels:labels,datasets:[{label:'Empleados',data:valores,backgroundColor:colors.slice(0,labels.length),borderRadius:5,borderSkipped:false}]},
            options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:function(c){return ' '+c.parsed.y+' empleados';}}}},scales:{x:{grid:{display:false},ticks:{font:{size:10},color:'#64748b'}},y:{beginAtZero:true,grid:{color:'#f1f5f9'},ticks:{font:{size:11},color:'#64748b',precision:0}}}}
        });
    }

    function renderChartNuevos(data) {
        destroyChart('nuevos');
        var ctx = document.getElementById('chart-nuevos');
        if (!ctx) return;
        var labels = [], valores = [];
        var hayIngresos = data.some(function (r) { return (r.NuevosEmpleados || 0) > 0; });
        var col = document.getElementById('col-ingresos');
        if (col) col.classList.toggle('d-none', !hayIngresos);
        if (!hayIngresos) return;
        for (var i = 0; i < data.length; i++) { labels.push(MESES_CORTOS[(data[i].Mes||1)-1]+' '+String(data[i].Anio||'').slice(-2)); valores.push(data[i].NuevosEmpleados||0); }
        _charts['nuevos'] = new Chart(ctx, {
            type:'bar',
            data:{labels:labels,datasets:[{label:'Nuevos',data:valores,backgroundColor:GCColores.cian,borderRadius:5,borderSkipped:false}]},
            options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:function(c){return ' '+c.parsed.y+' empleados';}}}},scales:{x:{grid:{display:false},ticks:{font:{size:10},color:'#64748b'}},y:{beginAtZero:true,grid:{color:'#f1f5f9'},ticks:{font:{size:11},color:'#64748b',precision:0}}}}
        });
    }

    function renderAntiguedad(data) {
        var cont = document.getElementById('lista-antiguedad');
        if (!cont) return;
        if (!data || data.length === 0) { cont.innerHTML = '<p class="text-muted small mb-0">Sin datos.</p>'; return; }
        var html = '';
        for (var i = 0; i < Math.min(data.length, 5); i++) {
            var e = data[i], ini = (e.NombreEmpleado||'?').charAt(0).toUpperCase();
            var av = e.Per_Imagen && e.Per_Imagen.trim()
                ? '<img class="antig-avatar" src="'+e.Per_Imagen+'" alt="" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\';"><div class="antig-avatar-ph" style="display:none;">'+ini+'</div>'
                : '<div class="antig-avatar-ph">'+ini+'</div>';
            var anos = e.AnosServicio || 0;
            html += '<div class="antig-item">'+av+'<div class="antig-info"><div class="font-weight-bold text-truncate">'+(e.NombreEmpleado||'—')+'</div><div class="small text-muted text-truncate">'+(e.Cargo||'')+' · '+(e.Departamento||'')+'</div></div><div class="badge outline-badge-primary">'+anos+(anos===1?' año':' años')+'</div></div>';
        }
        cont.innerHTML = html;
    }

    var obj = {};
    obj.init = function (url) {
        _baseUrl = url || '';
        poblarSelectores();
        cargar();
        var btn = document.getElementById('btn-actualizar');
        if (btn) btn.addEventListener('click', function () { cargar(); });
    };
    return obj;
}());
