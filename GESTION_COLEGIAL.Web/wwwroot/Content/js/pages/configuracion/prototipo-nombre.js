/* Prototipo: comparación de nombres del sistema.
   Pinta una tarjeta por candidato y permite "probar" el nombre en la barra lateral,
   el encabezado y la pestaña reales de esta página (no guarda nada). */
(function ($) {
    'use strict';

    var SVG_PUPITRE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5l18-2.5"/><path d="M5 7.2V19"/><path d="M19 5.3V19"/><path d="M5 13.5h14"/></svg>';
    var SVG_TIZA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 3.5l7 7-4 4-7-7z"/><path d="M3 20c2.5-1.8 4.5 1.2 7-.6s4.5 1.2 7-.6"/></svg>';

    // Config declarativa: un objeto por candidato.
    var CANDIDATOS = [
        {
            nombre: 'Guara',
            veredicto: 'ok',
            etiqueta: 'Recomendado',
            significado: 'La guara roja, ave nacional de Honduras: colorida, lista y "habla" (como el aviso a los padres).',
            degradado: 'linear-gradient(135deg, #c1121f 0%, #f4a100 55%, #1d4e89 100%)',
            icono: '<i class="fa-solid fa-feather-pointed"></i>',
            choque: 'No encontré productos de educación con este nombre. Solo una app de hábitos en Brasil ("Guará") y una empresa de seguridad en Argentina: otros rubros.',
            dominios: 'guara.hn (probablemente libre) · guaraescolar.com · miguara.com'
        },
        {
            nombre: 'Pupitre',
            veredicto: 'riesgo',
            etiqueta: 'Riesgo de marca',
            significado: 'El escritorio del alumno: el nombre que más suena a colegio.',
            degradado: 'linear-gradient(135deg, #6f4226 0%, #b5793f 100%)',
            icono: SVG_PUPITRE,
            choque: 'Ya hay 3 productos de educación llamados "Pupitre": la app infantil de Santillana, mipupitre.com (app para universitarios en Venezuela: clases, tareas y pagos) y pupitreapp.com.',
            dominios: 'pupitre.hn (probablemente libre) · pupitreescolar.com'
        },
        {
            nombre: 'Tiza',
            veredicto: 'malo',
            etiqueta: 'Ya existe',
            significado: 'La tiza del pizarrón: corto y simple.',
            degradado: 'linear-gradient(135deg, #1f4037 0%, #3d7a66 100%)',
            icono: SVG_TIZA,
            choque: 'tizaescolar.com ya se presenta como "Plataforma de gestión para colegios": hace lo mismo que este sistema.',
            dominios: 'solo tiza.hn (probablemente libre); los .com están tomados'
        }
    ];

    var INSTITUCION = 'Inst. Nova Sula';
    var BADGE = { ok: 'badge-success', riesgo: 'badge-warning', malo: 'badge-danger' };

    function logo(c, extraClase) {
        return $('<div class="pn-logo"></div>').addClass(extraClase || '').css('background', c.degradado).html(c.icono);
    }

    function seccion(texto) {
        return $('<div class="pn-seccion"></div>').text(texto);
    }

    function tarjeta(c, i) {
        var $area = $('<div class="widget-content widget-content-area h-100 d-flex flex-column"></div>');

        $area.append(
            $('<div class="pn-titulo"></div>').append(
                $('<h5></h5>').text(c.nombre),
                $('<span class="badge"></span>').addClass(BADGE[c.veredicto]).text(c.etiqueta)
            ),
            $('<p class="pn-significado"></p>').text(c.significado)
        );

        // Pantalla de ingreso
        $area.append(seccion('Pantalla de ingreso'),
            $('<div class="pn-login"></div>').append(
                logo(c, 'pn-logo-grande'),
                $('<div class="pn-login-nombre"></div>').text(c.nombre),
                $('<div class="pn-login-sub"></div>').text('gestión escolar')
            ));

        // Barra lateral
        $area.append(seccion('Barra lateral'),
            $('<div class="pn-sidebar"></div>').append(
                logo(c),
                $('<div></div>').append(
                    $('<div class="pn-sb-nombre"></div>').text(c.nombre),
                    $('<div class="pn-sb-sub"></div>').text(INSTITUCION)
                )
            ));

        // Pestaña + encabezado
        $area.append(seccion('Pestaña y encabezado'),
            $('<div class="pn-navegador"></div>').append(
                $('<div class="pn-tab-barra"></div>').append(
                    $('<span class="pn-tab"></span>').append(logo(c), $('<span></span>').text(c.nombre + ' · Inicio'))
                ),
                $('<div class="pn-header"></div>').text(c.nombre.toUpperCase())
            ));

        // Pie del recibo
        $area.append(seccion('Pie del recibo y la planilla'),
            $('<div class="pn-recibo"></div>').append(
                document.createTextNode('© ' + new Date().getFullYear() + ' '),
                $('<strong></strong>').text(c.nombre),
                document.createTextNode(' · gestión escolar')
            ));

        // Así suena
        $area.append(seccion('Así suena'),
            $('<ul class="pn-frases"></ul>').append(
                $('<li></li>').text('"Las notas ya están en ' + c.nombre + '."'),
                $('<li></li>').text('"Pagá la mensualidad desde ' + c.nombre + '."'),
                $('<li></li>').text('"Entrá a ' + c.nombre + ' con tu usuario."')
            ));

        // ¿Ya lo usa otro?
        $area.append(seccion('¿Ya lo usa otro?'),
            $('<div class="pn-choque"></div>').addClass('pn-choque-' + c.veredicto).text(c.choque),
            $('<div class="pn-dominios"></div>').append($('<strong>Dominios libres: </strong>'), document.createTextNode(c.dominios)));

        $area.append(
            $('<button type="button" class="btn btn-outline-primary btn-block pn-probar mt-auto"></button>')
                .attr('data-indice', i)
                .html('<i class="bi bi-eye mr-1"></i>')
                .append(document.createTextNode('Probar «' + c.nombre + '» en el sistema'))
        );

        var $card = $('<div class="statbox widget box box-shadow h-100 pn-card"></div>').append($area);
        if (c.veredicto === 'ok') { $card.addClass('pn-recomendado'); }
        return $('<div class="col-xl-4 col-lg-4 col-md-12 layout-spacing"></div>').append($card);
    }

    // --- Probar en el sistema: cambia la marca real de esta página y la deja volver ---
    var original = null;

    function guardarOriginal() {
        if (original) { return; }
        original = {
            titulo: document.title,
            logoHtml: $('.sidebar-brand-logo').html(),
            logoStyle: $('.sidebar-brand-logo').attr('style') || '',
            nombre: $('.sidebar-brand-name').text(),
            header: $('.theme-logo > a').html()
        };
    }

    function probar(c) {
        guardarOriginal();
        $('.sidebar-brand-logo').html(c.icono).css({ background: c.degradado, fontSize: '16px' });
        $('.sidebar-brand-name').text(c.nombre);
        $('.theme-logo > a').text(c.nombre.toUpperCase());
        document.title = c.nombre + ' · Inicio';
        $('#pn-probando-nombre').text(c.nombre);
        $('#pn-probando').removeClass('d-none');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function volver() {
        if (!original) { return; }
        $('.sidebar-brand-logo').html(original.logoHtml).attr('style', original.logoStyle);
        $('.sidebar-brand-name').text(original.nombre);
        $('.theme-logo > a').html(original.header);
        document.title = original.titulo;
        $('#pn-probando').addClass('d-none');
    }

    $(function () {
        var $fila = $('#pn-candidatos');
        $.each(CANDIDATOS, function (i, c) { $fila.append(tarjeta(c, i)); });

        $fila.on('click', '.pn-probar', function () {
            probar(CANDIDATOS[+$(this).attr('data-indice')]);
        });
        $('#pn-volver').on('click', volver);

        $('#pn-elegir').on('click', function () {
            var msg = 'Prototipo: todavía no guarda. Cuando elijas, el nombre se cambia en el ingreso, la barra lateral, el encabezado, la pestaña, el recibo y la planilla.';
            if (typeof Swal !== 'undefined') { Swal.fire({ icon: 'info', title: 'Prototipo', text: msg }); }
            else { alert(msg); }
        });
    });
})(jQuery);
