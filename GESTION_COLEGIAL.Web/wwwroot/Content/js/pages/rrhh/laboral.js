// Tarjeta "Datos laborales" del empleado (detalle y ficha 360). Lee /Empleados/LaboralAsync?id=.
// El salario y la cuenta bancaria llegan solo si el usuario tiene permiso; si no, no se muestran.
var Laboral = (function () {
    var obj = {};

    function esc(t) { return $('<div>').text(t == null ? '' : String(t)).html(); }
    function fecha(f) { return f ? f.substring(8, 10) + '/' + f.substring(5, 7) + '/' + f.substring(0, 4) : ''; }
    function dato(titulo, valor, icono) {
        return '<div class="col-md-4 mb-3 d-flex align-items-start"><i class="bi ' + icono + ' text-primary mr-3 mt-1"></i><div>' +
            '<p class="text-muted small mb-0">' + titulo + '</p><p class="font-weight-bold mb-0">' +
            (valor ? valor : '<span class="text-muted font-weight-normal">Sin registrar</span>') + '</p></div></div>';
    }

    obj.cargar = function (id) {
        var $card = $('#laboral-card');
        var $cuerpo = $('#laboral-cuerpo');
        id = id || parseInt($card.data('emp'), 10) || 0;
        if (!id) { $cuerpo.text('Elija un empleado.'); return; }
        $cuerpo.text('Cargando...');
        $.getJSON($card.data('url'), { id: id }).done(function (d) {
            if (!d || !d.Emp_Id) { $cuerpo.text('No se pudieron leer los datos laborales.'); return; }
            var ingreso = d.FechaIngreso ? esc(fecha(d.FechaIngreso)) + (d.IngresoEsEstimado ? ' <span class="badge badge-light-warning" title="Todavía no se registró la fecha real: se usa la fecha de alta en el sistema">estimada</span>' : '') : '';
            var contacto = d.ContactoNombre ? esc(d.ContactoNombre) + (d.ContactoParentesco ? ' <small class="text-muted">(' + esc(d.ContactoParentesco) + ')</small>' : '') : '';
            var html = '<div class="row">' +
                dato('Fecha de ingreso', ingreso, 'bi-calendar-check') +
                dato('Antigüedad', esc(d.Antiguedad), 'bi-hourglass-split') +
                dato('Tipo de contrato', esc(d.TipoContrato), 'bi-file-earmark-text') +
                dato('Contacto de emergencia', contacto, 'bi-person-heart') +
                dato('Teléfono de emergencia', esc(d.ContactoTelefono), 'bi-telephone') + '</div>';
            if (d.VerSalario) {
                var salario = d.SalarioBase != null ? 'L. ' + Number(d.SalarioBase).toLocaleString('es-HN', { minimumFractionDigits: 2 }) : '';
                var cuenta = d.NumeroCuenta ? esc(d.Banco || '') + ' · ' + esc(d.TipoCuenta || '') + ' · ' + esc(d.NumeroCuenta) : '';
                html += '<hr class="mt-0" /><div class="row">' +
                    dato('Salario base mensual', salario, 'bi-cash-coin') +
                    dato('Cuenta bancaria', cuenta, 'bi-bank') + '</div>' +
                    '<p class="text-muted small mb-0"><i class="bi bi-lock mr-1"></i>Solo lo ven RRHH y el administrador. La nómina de docentes se calcula por horas de clase, no con este salario.</p>';
            }
            $cuerpo.removeClass('text-muted small').html(html);
        }).fail(function () { $cuerpo.text('No se pudieron leer los datos laborales.'); });
    };

    $(function () { if (parseInt($('#laboral-card').data('emp'), 10) > 0) obj.cargar(); });
    return obj;
}());
