/* Inicio del administrador: saludo, frase del día y accesos a sus módulos.
   Los módulos salen del menú lateral (#accordionExample), que el servidor ya filtró por permisos. */
var DashboardAdmin = (function () {
    'use strict';

    var VISIBLES = 4;   // enlaces que se ven por módulo antes de "Ver N más"

    var FRASES = [
        'Enseñar es dejar una huella en la vida de una persona.',
        'Cada alumno aprende a su ritmo; nuestro trabajo es no dejar a nadie atrás.',
        'Un dato a tiempo evita un problema mañana.',
        'La constancia vence lo que la prisa no alcanza.',
        'Un colegio ordenado le da más tiempo a lo importante: enseñar.',
        'El entusiasmo se contagia: compartilo.',
        'Lo que se mide se puede mejorar.',
        'Las grandes metas se logran con pequeños pasos todos los días.',
        'Escuchar también es enseñar.',
        'Un buen equipo convierte el trabajo difícil en trabajo posible.',
        'Celebrá los avances, por pequeños que sean.',
        'La educación es el mejor regalo que una comunidad se da a sí misma.',
        'La claridad ahorra tiempo: decí las cosas una vez y bien.',
        'Cada día es una nueva oportunidad para hacerlo mejor.',
        'Detrás de cada número hay un alumno y una familia.'
    ];

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function mayuscula(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

    // ── Saludo ──────────────────────────────────────────────────────────────

    function renderSaludo() {
        var ahora = new Date(), h = ahora.getHours();
        var saludo = h < 12 ? 'Buenos días' : (h < 19 ? 'Buenas tardes' : 'Buenas noches');
        $('#hero-saludo').text(saludo);
        $('#hero-icono').attr('class', h >= 6 && h < 19 ? 'bi bi-sun' : 'bi bi-moon-stars');
        $('#hero-fecha').text(mayuscula(ahora.toLocaleDateString('es-HN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })));
        $('#hero-hora').text(ahora.toLocaleTimeString('es-HN', { hour: 'numeric', minute: '2-digit' }));

        // Una frase por día del año: cambia sola cada día y es la misma para todos.
        var inicioAnio = new Date(ahora.getFullYear(), 0, 0);
        var dia = Math.floor((ahora - inicioAnio) / 86400000);
        $('#frase-dia').text(FRASES[dia % FRASES.length]);
    }

    // ── Módulos ─────────────────────────────────────────────────────────────

    function leerModulos() {
        var modulos = [];
        $('#accordionExample > li.menu').not('.menu-heading').each(function () {
            var $li = $(this), $ul = $li.children('ul.submenu');
            if (!$ul.length || $ul.attr('id') === 'DevNuevas') return;   // Dev · Nuevas es solo para desarrollo

            var vistos = {}, enlaces = [];
            $ul.find('a[href]').each(function () {
                var href = $(this).attr('href');
                if (!href || href.charAt(0) === '#' || vistos[href.toLowerCase()]) return;
                vistos[href.toLowerCase()] = true;
                var $copia = $(this).clone();
                var nuevo = $copia.find('.sidebar-badge-nuevo').length > 0;   // la marca "Nuevo" del menú va aparte
                $copia.find('.sidebar-badge').remove();
                enlaces.push({ texto: $.trim($copia.text()), href: href, nuevo: nuevo });
            });
            if (!enlaces.length) return;

            var $svg = $li.find('> a .h6 svg').first();
            modulos.push({
                titulo: $.trim($li.find('> a .h6 span').first().text()),
                icono: $svg.length ? $svg.prop('outerHTML') : '<i class="bi bi-grid"></i>',
                enlaces: enlaces
            });
        });
        return modulos;
    }

    function renderModulos() {
        var modulos = leerModulos();
        var total = modulos.reduce(function (n, m) { return n + m.enlaces.length; }, 0);
        $('#modulos-resumen').html('Tenés acceso a <b>' + modulos.length + '</b> ' + (modulos.length === 1 ? 'módulo' : 'módulos')
            + ' y <b>' + total + '</b> ' + (total === 1 ? 'pantalla' : 'pantallas') + '.');

        if (!modulos.length) {
            $('#grilla-modulos').html('<div class="col-12"><p class="text-muted">Todavía no tenés pantallas asignadas. Pedile al administrador que revise tu rol.</p></div>');
            return;
        }

        var html = '';
        for (var i = 0; i < modulos.length; i++) {
            var m = modulos[i], n = m.enlaces.length, extra = n - VISIBLES;
            var lis = '';
            for (var j = 0; j < n; j++) {
                lis += '<li' + (j >= VISIBLES ? ' class="d-none extra"' : '') + '><a href="' + esc(m.enlaces[j].href) + '">'
                    + '<span>' + esc(m.enlaces[j].texto)
                    + (m.enlaces[j].nuevo ? ' <span class="badge outline-badge-info inicio-nuevo">Nuevo</span>' : '')
                    + '</span><i class="bi bi-chevron-right"></i></a></li>';
            }
            html += '<div class="col-xl-3 col-lg-4 col-md-6 mb-4">'
                + '<div class="inicio-modulo acento-' + (i % 3) + '">'
                +   '<div class="inicio-modulo-cabeza">'
                +     '<span class="inicio-modulo-icono">' + m.icono + '</span>'
                +     '<div><h6>' + esc(m.titulo) + '</h6><small>' + n + (n === 1 ? ' pantalla' : ' pantallas') + '</small></div>'
                +   '</div>'
                +   '<ul class="inicio-modulo-enlaces">' + lis + '</ul>'
                +   (extra > 0 ? '<button type="button" class="inicio-ver-mas" data-extra="' + extra + '">Ver ' + extra + ' más <i class="bi bi-chevron-down"></i></button>' : '')
                + '</div></div>';
        }
        $('#grilla-modulos').html(html);
    }

    function alternarVerMas() {
        var $btn = $(this), $card = $btn.closest('.inicio-modulo');
        var abierto = $card.toggleClass('abierto').hasClass('abierto');
        $card.find('li.extra').toggleClass('d-none', !abierto);
        $btn.html(abierto ? 'Ver menos <i class="bi bi-chevron-up"></i>'
                          : 'Ver ' + $btn.data('extra') + ' más <i class="bi bi-chevron-down"></i>');
    }

    return {
        init: function () {
            renderSaludo();
            renderModulos();
            $('#grilla-modulos').on('click', '.inicio-ver-mas', alternarVerMas);
        }
    };
}());
