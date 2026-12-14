/* Planes de graduación (lista y página de un plan): crear, cambiar, copiar, activar y quitar planes y
 * etapas; agregar, cambiar y quitar requisitos; tipos de horas. Todo se valida de nuevo en el servidor. */
(function () {
    'use strict';
    var URL = '/RequisitosGraduacion/Accion';

    function aviso(ok, texto) {
        if (window.toastr) { ok ? toastr.success(texto) : toastr.error(texto); } else { alert(texto); }
    }

    function enviar(accion, datos, $boton, alTerminar) {
        if ($boton) $boton.prop('disabled', true);
        $.post(URL + '?accion=' + encodeURIComponent(accion), datos)
            .done(function (r) {
                if (r && r.success) {
                    aviso(true, r.message || 'Listo.');
                    if (alTerminar) alTerminar(r); else setTimeout(function () { location.reload(); }, 600);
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
        // Casillas sin marcar: se mandan en false.
        $form.find('input[type=checkbox][name]').each(function () { o[this.name] = this.checked ? 'true' : 'false'; });
        return o;
    }

    var nodos = [];
    try { nodos = JSON.parse($('#rg-nodos').text() || '[]'); } catch (e) { nodos = []; }
    function nodo(id) { return nodos.filter(function (n) { return n.id === id; })[0]; }

    // ───────── Plan / etapa ─────────
    var $mPlan = $('#modal-plan'), $fPlan = $('#form-plan');

    function reglaVisible() {
        var op = $fPlan.find('[name=Operador]').val();
        var usa = $('#plan-usa-creditos').is(':checked');
        $fPlan.find('.rg-cantidad').prop('hidden', op !== 'al_menos');
        $fPlan.find('.rg-usa-creditos').prop('hidden', op === 'al_menos_creditos');
        $fPlan.find('.rg-creditos').prop('hidden', !(op === 'al_menos_creditos' || usa));
    }
    $fPlan.on('change', '[name=Operador], #plan-usa-creditos', reglaVisible);

    function abrirPlan(n, padre) {
        $fPlan[0].reset();
        var esEtapa = !!(n ? n.padre : padre);
        $fPlan.find('[name=Id]').val(n ? n.id : 0);
        $fPlan.find('[name=PadreId]').val(n ? (n.padre || '') : (padre ? padre.id : ''));
        $fPlan.find('.rg-solo-plan').prop('hidden', esEtapa);
        $fPlan.find('.rg-solo-etapa').prop('hidden', !esEtapa);
        $('#modal-plan-titulo').text(n ? (esEtapa ? 'Cambiar etapa' : 'Cambiar plan')
            : (esEtapa ? 'Nueva etapa en «' + padre.nombre + '»' : 'Nuevo plan'));
        if (n) {
            $fPlan.find('[name=Nombre]').val(n.nombre);
            $fPlan.find('[name=Cur_Id]').val(n.cur || '');
            $fPlan.find('[name=Descripcion]').val(n.descripcion || '');
            $fPlan.find('[name=Operador]').val(n.operador);
            $fPlan.find('[name=Cantidad]').val(n.cantidad || '');
            $fPlan.find('[name=CreditosRequeridos]').val(n.creditos || '');
            $('#plan-usa-creditos').prop('checked', !!n.usaCreditos && n.operador !== 'al_menos_creditos');
            $('#plan-negado').prop('checked', !!n.negado);
        }
        reglaVisible();
        $mPlan.modal('show');
    }

    $('#btn-nuevo-plan').on('click', function () { abrirPlan(null, null); });
    $(document).on('click', '.rg-editar-nodo', function () { abrirPlan(nodo($(this).data('id')), null); });
    $(document).on('click', '.rg-nueva-etapa', function () {
        abrirPlan(null, { id: $(this).data('padre'), nombre: String($(this).data('nombre')) });
    });

    $fPlan.on('submit', function (e) {
        e.preventDefault();
        var d = datosDe($fPlan);
        if (!$.trim(d.Nombre)) { aviso(false, 'Escriba el nombre.'); return; }
        var nuevoPlan = d.Id === '0' && !d.PadreId;
        enviar('GuardarPlan', d, $fPlan.find('[type=submit]'), function (r) {
            if (nuevoPlan && r.id) location.href = '/RequisitosGraduacion/Plan/' + r.id;
            else setTimeout(function () { location.reload(); }, 600);
        });
    });

    $(document).on('click', '.rg-estado', function () {
        var activo = String($(this).data('activo')) === '1';
        var n = nodo($(this).data('id'));
        if (!activo && n && !n.padre && !confirm('¿Desactivar el plan? Dejará de pedirse para graduar.')) return;
        enviar('EstadoPlan', { Id: $(this).data('id'), Activo: activo ? 'true' : 'false' }, $(this));
    });

    $(document).on('click', '.rg-quitar-nodo', function () {
        var raiz = String($(this).data('raiz')) === '1';
        var nombre = String($(this).data('nombre'));
        if (!confirm(raiz ? '¿Quitar el plan «' + nombre + '» con todas sus etapas y requisitos?'
                          : '¿Quitar la etapa «' + nombre + '» con todo lo que tiene? Quien estaba eximido de sus requisitos pierde la exención.')) return;
        enviar('EliminarPlan', { Id: $(this).data('id') }, $(this), function () {
            setTimeout(function () { location.href = raiz ? '/RequisitosGraduacion' : location.href; }, 600);
        });
    });

    // ───────── Copiar ─────────
    $(document).on('click', '.rg-copiar', function () {
        var $f = $('#form-copiar');
        $f[0].reset();
        $f.find('[name=Id]').val($(this).data('id'));
        $f.find('[name=Nombre]').val('Copia de ' + $(this).data('nombre'));
        $('#modal-copiar').modal('show');
    });
    $('#form-copiar').on('submit', function (e) {
        e.preventDefault();
        var d = datosDe($(this));
        if (!$.trim(d.Nombre)) { aviso(false, 'Escriba el nombre de la copia.'); return; }
        enviar('CopiarPlan', d, $(this).find('[type=submit]'), function (r) {
            setTimeout(function () { location.href = '/RequisitosGraduacion/Plan/' + r.id; }, 600);
        });
    });

    // ───────── Requisitos ─────────
    var $fReq = $('#form-req');
    function tipoVisible() {
        var t = $fReq.find('[name=Tipo]').val();
        $fReq.find('.rg-tipo').prop('hidden', true);
        $fReq.find('.rg-tipo-' + t).prop('hidden', false);
        $fReq.find('.rg-desc-opcional').prop('hidden', t === 'manual');
    }
    $fReq.on('change', '[name=Tipo]', tipoVisible);

    $(document).on('click', '.rg-nuevo-req', function () {
        $fReq[0].reset();
        $fReq.find('[name=Id]').val(0);
        $fReq.find('[name=PadreId]').val($(this).data('padre'));
        $fReq.find('.rg-solo-nuevo').prop('hidden', false);
        $('#modal-req-titulo').text('Nuevo requisito en «' + $(this).data('nombre') + '»');
        tipoVisible();
        $('#modal-req').modal('show');
    });

    $(document).on('click', '.rg-editar-req', function () {
        var b = $(this).data();
        $fReq[0].reset();
        $fReq.find('[name=Id]').val(b.id);
        $fReq.find('[name=Tipo]').val(b.tipo);
        tipoVisible();
        $fReq.find('.rg-solo-nuevo').prop('hidden', true);
        $fReq.find('.rg-desc-opcional').prop('hidden', true);
        $fReq.find('[name=Descripcion]').val(b.descripcion);
        $fReq.find('[name=NotaMinima]').val(b.nota);
        $fReq.find('[name=Horas]').val(b.horas);
        $fReq.find('[name=Creditos]').val(b.creditos);
        $('#req-obligatorio').prop('checked', String(b.obligatorio) === '1');
        $('#req-negado').prop('checked', String(b.negado) === '1');
        $('#modal-req-titulo').text('Cambiar requisito');
        $('#modal-req').modal('show');
    });

    $fReq.on('submit', function (e) {
        e.preventDefault();
        var d = datosDe($fReq);
        d.Materias = $fReq.find('.rg-materia:checked').map(function () { return this.value; }).get().join(',');
        if (d.Id === '0' && d.Tipo === 'materia' && !d.Materias) { aviso(false, 'Elija al menos una materia.'); return; }
        if (d.Tipo === 'horas' && !(parseFloat(d.Horas) > 0)) { aviso(false, 'Diga cuántas horas pide.'); return; }
        if (d.Tipo === 'manual' && !$.trim(d.Descripcion)) { aviso(false, 'Escriba qué pide el requisito.'); return; }
        enviar('GuardarRequisito', d, $fReq.find('[type=submit]'));
    });

    $(document).on('click', '.rg-quitar-req', function () {
        var ex = parseInt($(this).data('exenciones'), 10) || 0;
        if (!confirm('¿Quitar «' + $(this).data('nombre') + '»?' + (ex > 0 ? ' ' + ex + ' alumno(s) pierden su exención.' : ''))) return;
        enviar('QuitarRequisito', { Id: $(this).data('id') }, $(this));
    });

    // ───────── Tipos de horas ─────────
    function abrirConcepto(id, nombre, activo) {
        var $f = $('#form-concepto');
        $f[0].reset();
        $f.find('[name=Id]').val(id || 0);
        $f.find('[name=Nombre]').val(nombre || '');
        $('#concepto-activo').prop('checked', activo !== false);
        $('#modal-concepto').modal('show');
    }
    $('#btn-nuevo-concepto').on('click', function () { abrirConcepto(0, '', true); });
    $(document).on('click', '.rg-editar-concepto', function () {
        abrirConcepto($(this).data('id'), String($(this).data('nombre')), String($(this).data('activo')) === '1');
    });
    $('#form-concepto').on('submit', function (e) {
        e.preventDefault();
        var d = datosDe($(this));
        if (!$.trim(d.Nombre)) { aviso(false, 'Escriba el nombre.'); return; }
        enviar('GuardarConcepto', d, $(this).find('[type=submit]'));
    });
})();
