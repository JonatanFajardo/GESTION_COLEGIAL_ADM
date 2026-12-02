/* Avance de graduación: filtros en cascada (Carrera → Grado → Sección) y, en la página de un alumno,
 * registrar o quitar horas, marcar requisitos manuales y eximir. Todo se valida de nuevo en el servidor. */
(function () {
    'use strict';
    var URL = '/AvanceGraduacion/Accion';
    var alumno = window.AG_ALUMNO || 0;

    function aviso(ok, texto) {
        if (window.toastr) { ok ? toastr.success(texto) : toastr.error(texto); } else { alert(texto); }
    }

    function enviar(accion, datos, $boton) {
        if ($boton) $boton.prop('disabled', true);
        datos.Alu_Id = alumno;
        $.post(URL + '?accion=' + encodeURIComponent(accion), datos)
            .done(function (r) {
                if (r && r.success) {
                    aviso(true, r.message || 'Listo.');
                    setTimeout(function () { location.reload(); }, 600);
                } else {
                    aviso(false, (r && r.message) || 'No se pudo guardar.');
                    if ($boton) $boton.prop('disabled', false);
                }
            })
            .fail(function () {
                aviso(false, 'No se pudo conectar con el servidor. Intente de nuevo.');
                if ($boton) $boton.prop('disabled', false);
            });
    }

    function datosDe($form) {
        var o = {};
        $form.serializeArray().forEach(function (x) { o[x.name] = x.value; });
        return o;
    }

    // ───────── Lista: cascada estricta; al cambiar un padre se limpian los hijos ─────────
    var $filtros = $('#ag-filtros');
    $('#ag-carrera').on('change', function () {
        $('#ag-grado, #ag-seccion').val('').prop('disabled', true);
        $filtros.submit();
    });
    $('#ag-grado').on('change', function () {
        $('#ag-seccion').val('').prop('disabled', true);
        $filtros.submit();
    });
    $('#ag-seccion, #ag-todos').on('change', function () { $filtros.submit(); });

    function filtrar() {
        var estado = $('#ag-estado').val();
        var texto = ($('#ag-buscar').val() || '').toLowerCase().trim();
        $('#ag-tabla tbody tr').each(function () {
            var $f = $(this);
            var ok = (!estado || $f.data('estado') === estado) && (!texto || String($f.data('buscar')).indexOf(texto) >= 0);
            $f.toggle(ok);
        });
    }
    $('#ag-estado').on('change', filtrar);
    $('#ag-buscar').on('input', filtrar);

    // ───────── Alumno ─────────
    $(document).on('click', '.ag-horas', function () {
        var $f = $('#form-horas');
        $f.find('[name=Horas], [name=Texto]').val('');
        var c = $(this).data('concepto');
        if (c) $f.find('[name=Chg_Id]').val(c);
        $('#modal-horas').modal('show');
    });
    $('#form-horas').on('submit', function (e) {
        e.preventDefault();
        var d = datosDe($(this));
        if (!d.Fecha) { aviso(false, 'Indique la fecha.'); return; }
        if (!(parseFloat(d.Horas) > 0)) { aviso(false, 'Indique las horas.'); return; }
        if (!$.trim(d.Texto)) { aviso(false, 'Escriba la actividad o el lugar.'); return; }
        enviar('RegistrarHoras', d, $(this).find('[type=submit]'));
    });
    $(document).on('click', '.ag-quitar-horas', function () {
        if (!confirm('¿Quitar este registro de horas?')) return;
        enviar('QuitarHoras', { Id: $(this).data('id') }, $(this));
    });

    $(document).on('click', '.ag-marcar', function () {
        var $f = $('#form-marcar');
        $f.find('[name=Rqg_Id]').val($(this).data('rqg'));
        $f.find('[name=Texto]').val('');
        $('#marcar-nombre').text($(this).data('nombre'));
        $('#modal-marcar').modal('show');
    });
    $('#form-marcar').on('submit', function (e) {
        e.preventDefault();
        var d = datosDe($(this));
        d.Activo = 'true';
        enviar('MarcarCumplido', d, $(this).find('[type=submit]'));
    });
    $(document).on('click', '.ag-desmarcar', function () {
        if (!confirm('¿Quitar la marca de «' + $(this).data('nombre') + '»?')) return;
        enviar('MarcarCumplido', { Rqg_Id: $(this).data('rqg'), Activo: 'false' }, $(this));
    });

    $(document).on('click', '.ag-eximir', function () {
        var $f = $('#form-eximir');
        $f.find('[name=Rqg_Id]').val($(this).data('rqg'));
        $f.find('[name=Texto]').val('');
        $('#eximir-nombre').text($(this).data('nombre'));
        $('#modal-eximir').modal('show');
    });
    $('#form-eximir').on('submit', function (e) {
        e.preventDefault();
        var d = datosDe($(this));
        if (!$.trim(d.Texto)) { aviso(false, 'Escriba el motivo de la exención.'); return; }
        d.Activo = 'true';
        enviar('Eximir', d, $(this).find('[type=submit]'));
    });
    $(document).on('click', '.ag-retirar', function () {
        if (!confirm('¿Retirar la exención de «' + $(this).data('nombre') + '»?')) return;
        enviar('Eximir', { Rqg_Id: $(this).data('rqg'), Activo: 'false' }, $(this));
    });
})();
