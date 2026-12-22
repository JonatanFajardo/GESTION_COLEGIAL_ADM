// Importador de empleados y encargados (CSV o Excel).
// El navegador lee el archivo (SheetJS, ya incluido para exportar), arma las filas y las manda al servidor;
// la base las revisa una por una (fila, campo y motivo) y solo con la confirmación del usuario guarda.
var Importador = (function () {
    var obj = {};
    var cfg = {};
    var filas = [];          // filas ya normalizadas, con Fila = número de fila en el archivo
    var columnasUsadas = []; // campos reconocidos del archivo
    var validado = false;

    // Columnas de cada tipo: campo (nombre que entiende la API), título de la plantilla, si es obligatoria,
    // ejemplo y otros nombres con que puede venir en el archivo (se comparan sin tildes ni espacios).
    var TIPOS = {
        empleados: {
            titulo: 'Empleados',
            columnas: [
                { c: 'Codigo', t: 'Codigo', req: true, ej: '2001', alias: ['codigoempleado', 'codempleado', 'numeroempleado'] },
                { c: 'Identidad', t: 'Identidad', req: true, ej: '0801199012345', alias: ['dni', 'numerodeidentidad', 'noidentidad', 'cedula'], texto: true },
                { c: 'PrimerNombre', t: 'PrimerNombre', req: true, ej: 'Ana', alias: ['nombre', 'nombres', 'primernombre'] },
                { c: 'SegundoNombre', t: 'SegundoNombre', ej: 'María' },
                { c: 'ApellidoPaterno', t: 'ApellidoPaterno', req: true, ej: 'López', alias: ['apellido', 'primerapellido', 'apellidos'] },
                { c: 'ApellidoMaterno', t: 'ApellidoMaterno', ej: 'Pérez', alias: ['segundoapellido'] },
                { c: 'FechaNacimiento', t: 'FechaNacimiento', req: true, ej: '15/03/1990', alias: ['fechadenacimiento', 'nacimiento'], fecha: true },
                { c: 'Sexo', t: 'Sexo', req: true, ej: 'F', alias: ['genero'] },
                { c: 'Correo', t: 'Correo', ej: 'ana.lopez@correo.com', alias: ['correoelectronico', 'email', 'mail'] },
                { c: 'Telefono', t: 'Telefono', req: true, ej: '9999-1234', alias: ['celular', 'telefonocelular'] },
                { c: 'Direccion', t: 'Direccion', ej: 'Col. Centro, Tegucigalpa', alias: ['domicilio'] },
                { c: 'Cargo', t: 'Cargo', req: true, ej: 'Docencia' },
                { c: 'Titulo', t: 'Titulo', req: true, ej: 'Licenciatura en Matematicas', alias: ['titulo academico', 'profesion'] },
                { c: 'FechaIngreso', t: 'FechaIngreso', ej: '01/02/2024', alias: ['fechadeingreso', 'ingreso', 'fechacontratacion'], fecha: true },
                { c: 'TipoContrato', t: 'TipoContrato', ej: 'Indefinido', alias: ['contrato'] },
                { c: 'SalarioBase', t: 'SalarioBase', ej: '15000', alias: ['salario', 'sueldo', 'sueldobase'], salario: true },
                { c: 'ContactoNombre', t: 'ContactoEmergencia', ej: 'Rosa López', alias: ['contactodeemergencia', 'contactonombre', 'emergencia'] },
                { c: 'ContactoParentesco', t: 'ParentescoEmergencia', ej: 'Madre', alias: ['contactoparentesco', 'parentescocontacto'] },
                { c: 'ContactoTelefono', t: 'TelefonoEmergencia', ej: '9888-4321', alias: ['contactotelefono', 'telefonocontacto'] }
            ],
            ayuda: 'Una fila por empleado. <b>Cargo</b> y <b>Titulo</b> deben ser iguales a los que ya existen en el sistema (si no, el reporte le dice cuáles son los válidos). Tipo de contrato: Indefinido, Plazo fijo, Por horas o Servicios profesionales. Fechas como dd/mm/aaaa. La identidad lleva 13 dígitos (con o sin guiones).',
            ok: 'Se crean la persona, el empleado y sus datos laborales. Los empleados nuevos no tienen usuario de acceso: se crean después desde Usuarios.'
        },
        encargados: {
            titulo: 'Encargados',
            columnas: [
                { c: 'Identidad', t: 'Identidad', req: true, ej: '0801198012345', alias: ['dni', 'numerodeidentidad', 'noidentidad', 'cedula', 'identidadencargado'], texto: true },
                { c: 'PrimerNombre', t: 'PrimerNombre', req: true, ej: 'Rosa', alias: ['nombre', 'nombres'] },
                { c: 'SegundoNombre', t: 'SegundoNombre', ej: '' },
                { c: 'ApellidoPaterno', t: 'ApellidoPaterno', req: true, ej: 'Martínez', alias: ['apellido', 'primerapellido', 'apellidos'] },
                { c: 'ApellidoMaterno', t: 'ApellidoMaterno', ej: '', alias: ['segundoapellido'] },
                { c: 'FechaNacimiento', t: 'FechaNacimiento', ej: '', alias: ['fechadenacimiento', 'nacimiento'], fecha: true },
                { c: 'Sexo', t: 'Sexo', req: true, ej: 'F', alias: ['genero'] },
                { c: 'Correo', t: 'Correo', ej: 'rosa@correo.com', alias: ['correoelectronico', 'email', 'mail'] },
                { c: 'Telefono', t: 'Telefono', req: true, ej: '9777-1111', alias: ['celular', 'telefonocelular'] },
                { c: 'Direccion', t: 'Direccion', ej: 'Col. Kennedy', alias: ['domicilio'] },
                { c: 'Ocupacion', t: 'Ocupacion', ej: 'Comerciante', alias: ['profesion', 'trabajo'] },
                { c: 'DniAlumno', t: 'IdentidadAlumno', ej: '0801201012345', alias: ['dnialumno', 'identidaddelalumno', 'identidadhijo', 'dnihijo'], texto: true },
                { c: 'Parentesco', t: 'Parentesco', ej: 'Madre', alias: ['relacion', 'vinculo'] }
            ],
            ayuda: 'Una fila por encargado y alumno: si una madre tiene dos hijos, escríbala en dos filas con la misma identidad. Si indica <b>IdentidadAlumno</b> (el alumno ya debe existir) también debe indicar el <b>Parentesco</b> (Madre, Padre, Tutor(a) legal, etc.) y se crea el vínculo. La fecha de nacimiento es opcional (si falta se guarda 01/01/1900). Si el encargado ya existe, solo se agrega el vínculo con el alumno.',
            ok: 'Se crea el encargado (o se reutiliza si ya existe) y se vincula con su alumno.'
        },
        alumnos: {
            titulo: 'Alumnos',
            columnas: [
                { c: 'Nombre', t: 'Nombre', ej: '' }, { c: 'Apellido', t: 'Apellido', ej: '' }, { c: 'Identidad', t: 'Identidad', ej: '', texto: true },
                { c: 'FechaNacimiento', t: 'FechaNacimiento', ej: '', fecha: true }, { c: 'Sexo', t: 'Sexo', ej: '' }, { c: 'NivelEducativo', t: 'NivelEducativo', ej: '' }
            ],
            soloVista: true,
            ayuda: 'Los alumnos entran por <b>Matrícula</b> (necesitan nivel, grado y sección). Aquí solo puede revisar cómo se lee su archivo; no se guarda nada.',
            ok: ''
        }
    };

    function esc(t) { return $('<div>').text(t == null ? '' : String(t)).html(); }
    function norm(t) { return String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
    function tipoActual() { return TIPOS[$('#imp-tipo').val()]; }
    function columnasDe(t) { return t.columnas.filter(function (c) { return !c.salario || cfg.verSalario; }); }

    // ───── Ayuda y plantillas ─────
    function pintarAyuda() {
        var t = tipoActual();
        var cols = columnasDe(t).map(function (c) { return c.req ? '<code>' + c.t + '</code> <span class="text-danger">*</span>' : '<code>' + c.t + '</code>'; }).join(', ');
        $('#imp-ayuda').html('<strong>' + t.titulo + ' · columnas</strong> (<span class="text-danger">*</span> = obligatoria): ' + cols + '<br /><small>' + t.ayuda + '</small>');
        reiniciar();
    }

    function filasPlantilla() {
        var t = tipoActual(), cols = columnasDe(t);
        return [cols.map(function (c) { return c.t; }), cols.map(function (c) { return c.ej; })];
    }

    function descargarPlantilla(formato) {
        var t = tipoActual(), nombre = 'plantilla_' + $('#imp-tipo').val();
        var aoa = filasPlantilla();
        if (formato === 'xlsx') {
            var ws = XLSX.utils.aoa_to_sheet(aoa);
            var cols = columnasDe(t);
            // Identidades y teléfonos como texto para que Excel no les quite el cero inicial.
            cols.forEach(function (c, i) {
                var ref = XLSX.utils.encode_cell({ r: 1, c: i });
                if (ws[ref]) { ws[ref].t = 's'; ws[ref].z = '@'; }
            });
            ws['!cols'] = cols.map(function (c) { return { wch: Math.max(14, c.t.length + 2) }; });
            var wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, t.titulo);
            XLSX.writeFile(wb, nombre + '.xlsx');
        } else {
            var csv = aoa.map(function (f) { return f.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
            var blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob); a.download = nombre + '.csv';
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        }
    }

    // ───── Leer el archivo ─────
    function leerArchivo(file) {
        return new Promise(function (resolve, reject) {
            var lector = new FileReader();
            var esExcel = /\.xlsx$/i.test(file.name);
            lector.onerror = function () { reject('No se pudo leer el archivo.'); };
            lector.onload = function () {
                try {
                    var wb;
                    if (esExcel) {
                        wb = XLSX.read(lector.result, { type: 'array', cellDates: true });
                    } else {
                        var texto;
                        try { texto = new TextDecoder('utf-8', { fatal: true }).decode(lector.result); }
                        catch (e) { texto = new TextDecoder('windows-1252').decode(lector.result); } // CSV de Excel en español
                        wb = XLSX.read(texto.replace(/^﻿/, ''), { type: 'string', raw: true });
                    }
                    var ws = wb.Sheets[wb.SheetNames[0]];
                    if (!ws) { reject('El archivo no tiene hojas.'); return; }
                    var datos = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false });
                    resolve({ datos: datos, esExcel: esExcel });
                } catch (e) { reject('El archivo no se pudo leer. Revise que sea un CSV o un Excel (.xlsx) válido.'); }
            };
            lector.readAsArrayBuffer(file);
        });
    }

    function fechaIso(v) {
        v = String(v == null ? '' : v).trim();
        var m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(v);
        if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
        m = /^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/.exec(v);
        if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
        return v; // la base lo rechaza con un mensaje claro si no es una fecha
    }

    // Convierte la hoja en filas con los nombres que entiende la API. Devuelve {error} o {filas, usadas, ignoradas}.
    function armarFilas(datos, tipo, esExcel) {
        if (!datos.length) return { error: 'El archivo está vacío.' };
        var cols = columnasDe(tipo);
        var mapa = {}; // posición de columna -> definición
        var ignoradas = [];
        datos[0].forEach(function (h, i) {
            var n = norm(h);
            if (!n) return;
            var def = cols.filter(function (c) { return norm(c.t) === n || norm(c.c) === n || (c.alias || []).some(function (a) { return norm(a) === n; }); })[0];
            if (def && !Object.keys(mapa).some(function (k) { return mapa[k] === def; })) mapa[i] = def;
            else ignoradas.push(String(h));
        });
        var presentes = Object.keys(mapa).map(function (k) { return mapa[k]; });
        var faltan = cols.filter(function (c) { return c.req && presentes.indexOf(c) < 0; }).map(function (c) { return c.t; });
        if (faltan.length) return { error: 'Al archivo le faltan columnas obligatorias: ' + faltan.join(', ') + '. Descargue la plantilla para ver el formato.' };

        var out = [];
        for (var r = 1; r < datos.length; r++) {
            var fila = { Fila: r + 1 }, vacia = true;
            Object.keys(mapa).forEach(function (i) {
                var def = mapa[i], v = datos[r][i];
                if (v instanceof Date) v = v.getFullYear() + '-' + ('0' + (v.getMonth() + 1)).slice(-2) + '-' + ('0' + v.getDate()).slice(-2); // celdas de fecha de Excel
                v = String(v == null ? '' : v).trim();
                if (v !== '') vacia = false;
                if (def.fecha) v = fechaIso(v);
                // Excel guarda 0801... como número y se come el cero inicial: se devuelve si faltan 13 dígitos justo uno.
                if (def.texto && esExcel && /^\d{12}$/.test(v)) v = '0' + v;
                fila[def.c] = v;
            });
            if (!vacia) out.push(fila);
        }
        if (!out.length) return { error: 'El archivo solo tiene la fila de títulos: agregue los datos debajo.' };
        return { filas: out, usadas: presentes, ignoradas: ignoradas };
    }

    // ───── Pantalla ─────
    function reiniciar() {
        filas = []; validado = false;
        $('#imp-resultado').hide();
        $('#btn-importar').prop('disabled', true);
    }

    function kpi(valor, texto, clase) {
        return '<div class="col-6 col-md-3 mb-2"><div class="border rounded p-2 text-center"><div class="h4 mb-0 ' + clase + '">' + valor + '</div><small class="text-muted">' + texto + '</small></div></div>';
    }

    function pintarResultado(res, soloVista) {
        var t = tipoActual();
        var errores = (res && res.errores) || [], r = (res && res.resumen) || null;
        var conError = {};
        errores.forEach(function (e) { conError[e.Fila] = true; });

        var k = '';
        if (soloVista) {
            k = kpi(filas.length, 'filas leídas', 'text-primary');
        } else if (r) {
            if (r.SoloValidar) {
                k = kpi(r.Total, 'filas en el archivo', 'text-primary') + kpi(r.Validas, 'listas para importar', 'text-success') + kpi(r.ConError, 'con problemas', r.ConError ? 'text-danger' : 'text-muted');
            } else {
                k = kpi(r.Total, 'filas en el archivo', 'text-primary') + kpi(r.Importadas, 'importadas', 'text-success') + kpi(r.ConError, 'no importadas', r.ConError ? 'text-danger' : 'text-muted') +
                    (r.Vinculos ? kpi(r.Vinculos, 'vínculos con alumnos', 'text-info') : '');
            }
        }
        $('#imp-kpis').html(k);

        var extra = '';
        if (columnasUsadas.length) extra += '<span class="text-muted">Columnas reconocidas: ' + columnasUsadas.map(function (c) { return esc(c.t); }).join(', ') + '.</span> ';
        if (obj._ignoradas && obj._ignoradas.length) extra += '<span class="text-warning">Columnas ignoradas (no se usan): ' + obj._ignoradas.map(esc).join(', ') + '.</span>';
        $('#imp-columnas').html(extra);

        if (errores.length) {
            $('#imp-errores').html(errores.map(function (e) { return '<tr><td>' + e.Fila + '</td><td><code>' + esc(e.Campo) + '</code></td><td style="white-space:normal">' + esc(e.Mensaje) + '</td></tr>'; }).join(''));
            $('#imp-errores-caja').show();
        } else { $('#imp-errores-caja').hide(); }

        var limite = 200, cols = columnasUsadas;
        $('#imp-thead').html('<tr><th></th><th>Fila</th>' + cols.map(function (c) { return '<th>' + esc(c.t) + '</th>'; }).join('') + '</tr>');
        $('#imp-tbody').html(filas.slice(0, limite).map(function (f) {
            var mal = conError[f.Fila];
            var estado = soloVista ? '' : (mal ? '<i class="bi bi-x-circle-fill text-danger"></i>' : '<i class="bi bi-check-circle-fill text-success"></i>');
            return '<tr class="' + (mal ? 'table-danger' : '') + '"><td>' + estado + '</td><td>' + f.Fila + '</td>' +
                cols.map(function (c) { return '<td>' + esc(f[c.c]) + '</td>'; }).join('') + '</tr>';
        }).join(''));
        $('#imp-previa-nota').text(filas.length > limite ? '(primeras ' + limite + ' de ' + filas.length + ' filas; la revisión cubrió todas)' : '(' + filas.length + ' filas)');

        var puede = !soloVista && r && r.SoloValidar && r.Validas > 0;
        $('#btn-importar').prop('disabled', !puede).toggle(!soloVista);
        $('#btn-importar-texto').text(puede ? 'Importar ' + r.Validas + (r.Validas === 1 ? ' fila válida' : ' filas válidas') : 'Importar');
        $('#imp-confirma-nota').text(soloVista ? '' : (puede ? (r.ConError ? 'Las ' + r.ConError + ' fila(s) con problemas no se importan: corríjalas en el archivo y vuélvalo a cargar. ' : '') + t.ok : (r && r.SoloValidar ? 'No hay filas válidas para importar. Corrija el archivo y vuelva a revisarlo.' : '')));
        $('#imp-resultado').show();
    }

    function enviar(soloValidar) {
        var tipo = $('#imp-tipo').val();
        return $.ajax({
            url: cfg.urlProcesar, type: 'POST', contentType: 'application/json',
            data: JSON.stringify({ Tipo: tipo, SoloValidar: soloValidar, Filas: filas })
        });
    }

    function revisar() {
        var input = document.getElementById('archivo-importar');
        if (!input.files || !input.files.length) { toastr.warning('Seleccione un archivo CSV o Excel.', 'Importador'); return; }
        var tipo = tipoActual();
        $('#btn-validar').prop('disabled', true);
        leerArchivo(input.files[0]).then(function (l) {
            var a = armarFilas(l.datos, tipo, l.esExcel);
            if (a.error) { toastr.error(a.error, 'Importador'); reiniciar(); return; }
            filas = a.filas; columnasUsadas = a.usadas; obj._ignoradas = a.ignoradas;
            if (tipo.soloVista) { pintarResultado(null, true); return; }
            return enviar(true).done(function (res) {
                if (!res.success) { toastr.error(res.message || 'No se pudo revisar el archivo.', 'Importador'); return; }
                validado = true; pintarResultado(res, false);
            }).fail(function () { toastr.error('No se pudo revisar el archivo. Intente de nuevo.', 'Importador'); });
        }).catch(function (m) { toastr.error(m, 'Importador'); })
          .then(function () { $('#btn-validar').prop('disabled', false); });
    }

    function importar() {
        if (!validado || !filas.length) return;
        var t = tipoActual();
        if (!confirm('Se van a importar los datos de ' + t.titulo.toLowerCase() + ' sin problemas. ¿Continuar?')) return;
        $('#btn-importar').prop('disabled', true);
        enviar(false).done(function (res) {
            if (!res.success) { toastr.error(res.message || 'No se pudo importar.', 'Importador'); $('#btn-importar').prop('disabled', false); return; }
            validado = false; pintarResultado(res, false);
            $('#btn-importar').prop('disabled', true);
            $('#btn-importar-texto').text('Importación terminada');
            $('#imp-confirma-nota').text('Para cargar otro archivo, selecciónelo y pulse «Revisar archivo».');
            var r = res.resumen || {};
            toastr[r.Importadas ? 'success' : 'warning'](r.Importadas + ' fila(s) importadas' + (r.ConError ? ', ' + r.ConError + ' sin importar.' : '.'), 'Importador');
        }).fail(function () { toastr.error('No se pudo importar. Intente de nuevo.', 'Importador'); $('#btn-importar').prop('disabled', false); });
    }

    obj.armarFilas = armarFilas; obj.tipos = TIPOS; obj.configurar = function (c) { cfg = c; }; // expuestos para pruebas

    obj.init = function (config) {
        cfg = config || {};
        $('#imp-tipo').on('change', pintarAyuda);
        $('#archivo-importar').on('change', function () {
            $(this).closest('.custom-file').find('.custom-file-label').text($(this).val().split('\\').pop() || 'Seleccionar archivo...');
            reiniciar();
        });
        $('#btn-plantilla-csv').on('click', function () { descargarPlantilla('csv'); });
        $('#btn-plantilla-xlsx').on('click', function () { descargarPlantilla('xlsx'); });
        $('#btn-validar').on('click', revisar);
        $('#btn-importar').on('click', importar);
        pintarAyuda();
    };

    return obj;
}());
