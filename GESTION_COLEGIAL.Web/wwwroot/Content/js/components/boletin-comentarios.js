/**
 * BoletinComentarios — comentarios de los docentes debajo del boletín (Boletín de calificaciones, Notas y
 * boletín, ficha del alumno). Escucha "boletin:cargado" (alumno, año) y "boletin:semestre" de
 * boletin-notas.js; pinta en el contenedor de _BoletinComentarios.cshtml.
 *
 *   BoletinComentarios.init({ url: "/ComentariosBoletin/AlumnoAsync" });
 */
var BoletinComentarios = (function () {
    var url = "", datos = [], semestre = "", pedido = 0, listo = false;

    function esc(s) {
        return String(s === null || s === undefined ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    // "Primero" → "Primer" delante de un sustantivo (Primer parcial).
    function ordinal(t) {
        t = String(t || "").trim();
        return t.toLowerCase() === "primero" ? "Primer" : t;
    }

    function codigos(json) {
        if (!json) return [];
        if ($.isArray(json)) return json;
        try { var v = JSON.parse(json); return $.isArray(v) ? v : []; } catch (e) { return []; }
    }

    function itemHtml(c) {
        var lista = codigos(c.Codigos), html = '<div class="bc-item">';
        html += '<div class="bc-materia">' + (c.Mat_Id ? esc(c.Mat_Nombre) : '<i class="bi bi-person-badge mr-1" aria-hidden="true"></i>Comentario general del docente guía') + "</div>";
        if (lista.length) {
            html += '<ul class="bc-codigos">';
            $.each(lista, function (_, k) {
                html += '<li><span class="badge outline-badge-primary bc-codigo">' + esc(k.Codigo) + "</span>" + esc(k.Texto) + "</li>";
            });
            html += "</ul>";
        }
        if (c.Cbl_Texto) html += '<p class="bc-texto">' + esc(c.Cbl_Texto) + "</p>";
        if (c.Autor) html += '<div class="bc-autor">' + esc(c.Autor) + "</div>";
        return html + "</div>";
    }

    function pintar() {
        var $panel = $("#boletin-comentarios"), $cuerpo = $("#boletin-comentarios-cuerpo");
        if (!$panel.length || !listo) return;
        var lista = datos.filter(function (c) { return !semestre || String(c.Sem_Id) === String(semestre); });
        if (!lista.length) {
            $cuerpo.html('<p class="text-muted mb-0">Todavía no hay comentarios de los docentes' + (semestre ? " en este semestre." : " para este alumno en el año.") + "</p>");
            $panel.removeAttr("hidden");
            return;
        }
        // Un bloque por semestre × parcial; dentro, el comentario general primero y luego cada materia.
        var html = "", clave = null;
        $.each(lista, function (_, c) {
            var k = c.Sem_Id + "-" + c.Pac_Id;
            if (k !== clave) {
                if (clave !== null) html += "</div></section>";
                clave = k;
                html += '<section class="bc-periodo"><h5 class="bc-periodo-titulo">' + esc(ordinal(c.Pac_Descripcion)) + " parcial · " +
                        esc(ordinal(c.Sem_Descripcion)) + ' semestre</h5><div class="bc-lista">';
            }
            html += itemHtml(c);
        });
        html += "</div></section>";
        $cuerpo.html(html);
        $panel.removeAttr("hidden");
    }

    function cargar(alu, anio) {
        var mio = ++pedido;
        datos = [];
        listo = false;
        $.getJSON(url, { Alu_Id: alu, Anio: anio }).done(function (res) {
            if (mio !== pedido) return;
            datos = (res && res.data) ? res.data : ($.isArray(res) ? res : []);
            listo = true;
            pintar();
        }).fail(function () {
            if (mio !== pedido) return;
            $("#boletin-comentarios-cuerpo").html('<p class="text-muted mb-0">No se pudieron cargar los comentarios.</p>');
            $("#boletin-comentarios").removeAttr("hidden");
        });
    }

    function init(cfg) {
        url = cfg.url;
        semestre = "";
        // Con nombre propio: la ficha del alumno vuelve a cargar este archivo cada vez que se abre la pestaña.
        $(document).off(".boletinComentarios")
            .on("boletin:cargado.boletinComentarios", function (_, alu, anio) { semestre = ""; cargar(alu, anio); })
            .on("boletin:semestre.boletinComentarios", function (_, sem) { semestre = sem || ""; pintar(); });
    }

    return { init: init };
}());
