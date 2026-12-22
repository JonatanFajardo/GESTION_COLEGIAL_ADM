var CentroAnuncios = (function () {
    var obj = {};
    var urlList, urlCreate, urlDelete, urlOpciones, urlResumen;
    var tiposAviso = [];
    var todosLosAnuncios = [];
    var filtroActivo = "todos";

    obj.init = function (ul, uc, ud, uo, ur) {
        urlOpciones = uo;
        urlResumen = ur;
        urlList   = ul;
        urlCreate = uc;
        urlDelete = ud;

        cargarAnuncios();
        iniciarPublico();
        cargarResumen();
        $("#anu-publico").on("change", llenarTipos);

        $(document).on("click", "#tabs-anuncios .nav-link", function () {
            $("#tabs-anuncios .nav-link").removeClass("active");
            $(this).addClass("active");
            filtroActivo = $(this).data("filtro");
            renderCards();
        });

        $("#form-nuevo").on("submit", function (e) {
            e.preventDefault();
            var titulo    = $("input[name='Anu_Titulo']").val().trim();
            var contenido = $("textarea[name='Anu_Contenido']").val().trim();
            if (!titulo || !contenido) {
                alert("El título y el contenido son obligatorios.");
                return;
            }
            if ($("#anu-publico").val() === "grupo" && !$("#anu-grupo").val()) {
                alert("Elija el grupo al que va dirigido el anuncio.");
                return;
            }
            var archivos = $("#anu-archivos")[0].files;
            $.post(urlCreate, $(this).serialize(), function (res) {
                if (res && res.success) {
                    $("#modal-nuevo").modal("hide");
                    $("#form-nuevo")[0].reset();
                    reiniciarPublico();
                    llenarTipos();
                    // Sube los adjuntos al anuncio recién creado, uno por uno.
                    var p = $.Deferred().resolve();
                    $.each(archivos, function (_, f) {
                        p = p.then(function () {
                            var q = $.Deferred(), d = new FormData();
                            d.append("entidad", "Anuncio"); d.append("id", res.anuId); d.append("archivo", f);
                            $.ajax({ url: UrlSubirAdjunto, type: "POST", data: d, processData: false, contentType: false, dataType: "json" })
                                .done(function () { q.resolve(); })
                                .fail(function (xhr) {
                                    var m = f.name; try { m += ": " + JSON.parse(xhr.responseText).message; } catch (e) { }
                                    alert("No se adjuntó " + m); q.resolve();
                                });
                            return q;
                        });
                    });
                    p.then(cargarAnuncios);
                } else {
                    alert((res && res.message) || "No se pudo publicar el anuncio. Intente de nuevo.");
                }
            });
        });

        $(document).on("click", ".btn-adjuntos-anuncio", function () {
            Adjuntos.establecer("#adjuntos-anuncio", $(this).data("id"));
            $("#modal-adjuntos-anuncio").modal("show");
        });

        $(document).on("click", ".btn-eliminar-anuncio", function () {
            var id = $(this).data("id");
            if (!confirm("¿Está seguro de que desea eliminar este anuncio?")) return;
            $.post(urlDelete, { Anu_Id: id }, function (res) {
                if (res && res.success) cargarAnuncios();
            });
        });
    };

    // Público del anuncio: Nivel > Grado > Sección en cascada estricta
    function vaciar($sel, texto, deshabilitar) {
        $sel.empty().append($("<option>").val("").text(texto)).prop("disabled", deshabilitar);
    }

    function llenar($sel, tipo, padre, texto, cb) {
        vaciar($sel, texto, true);
        $.getJSON(urlOpciones, { tipo: tipo, padre: padre }, function (res) {
            (res.data || []).forEach(function (o) {
                $sel.append($("<option>").val(o.Id).text(o.Texto));
            });
            if (cb) cb();
        });
    }

    // Grupos que quien publica puede ver (los restringidos solo si tiene permiso); la API filtra por la sesión.
    function cargarGrupos() {
        var $g = $("#anu-grupo");
        vaciar($g, "Cargando grupos…", true);
        $.getJSON(urlOpciones, { tipo: "grupo" }, function (res) {
            var filas = res.data || [];
            vaciar($g, filas.length ? "Elija un grupo" : "No hay grupos activos que pueda ver", !filas.length);
            filas.forEach(function (o) { $g.append($("<option>").val(o.Id).text(o.Texto)); });
        });
    }

    function reiniciarPublico() {
        $("#anu-familias").hide();
        $("#anu-grupo-caja").hide();
        vaciar($("#anu-grupo"), "Elija un grupo", true);
        vaciar($("#anu-grado"), "Todos los grados", true);
        vaciar($("#anu-seccion"), "Todas las secciones", true);
        llenar($("#anu-nivel"), "nivel", null, "Todas las familias", function () { $("#anu-nivel").prop("disabled", false); });
    }

    function iniciarPublico() {
        reiniciarPublico();
        $("#anu-publico").on("change", function () {
            var v = $(this).val();
            $("#anu-familias").toggle(v === "familias");
            $("#anu-grupo-caja").toggle(v === "grupo");
            if (v === "grupo") cargarGrupos();
        });
        $("#anu-nivel").on("change", function () {
            var v = $(this).val();
            vaciar($("#anu-seccion"), "Todas las secciones", true);
            vaciar($("#anu-grado"), "Todos los grados", true);
            if (!v) return;
            llenar($("#anu-grado"), "grado", v, "Todos los grados", function () { $("#anu-grado").prop("disabled", false); });
        });
        $("#anu-grado").on("change", function () {
            var v = $(this).val();
            vaciar($("#anu-seccion"), "Todas las secciones", true);
            if (!v) return;
            llenar($("#anu-seccion"), "seccion", v, "Todas las secciones", function () { $("#anu-seccion").prop("disabled", false); });
        });
    }

    // Resumen de avisos silenciados y tipos del formulario (salen de la misma lista)
    function cargarResumen() {
        $.getJSON(urlResumen, function (res) {
            var filas = res.data || [];
            tiposAviso = filas;
            llenarTipos();
            var html = "";
            filas.forEach(function (f) {
                var pct = f.Total > 0 ? Math.round(100 * f.Silenciaron / f.Total) : 0;
                html += '<tr><td>' + escapeHtml(f.Tav_Nombre) + '</td>'
                    + '<td>' + (f.Audiencia === "familias" ? "Familias" : "Personal") + '</td>'
                    + '<td class="text-right">' + f.Silenciaron + ' de ' + f.Total + ' (' + pct + '%)</td>'
                    + '<td><div class="progress"><div class="progress-bar bg-warning" style="width:' + pct + '%"></div></div></td></tr>';
            });
            $("#resumen-avisos-tbody").html(html || '<tr><td colspan="4" class="text-muted">Sin datos.</td></tr>');
        });
    }

    // Tipos que aplican al público elegido (familias, personal, o cualquiera si es para todos)
    function llenarTipos() {
        var publico = $("#anu-publico").val();
        var vistos = {}, opciones = [];
        tiposAviso.forEach(function (f) {
            var aplica = publico === "todos" || ((publico === "familias" || publico === "grupo") && f.Audiencia === "familias") || (publico === "personal" && f.Audiencia === "personal");
            if (aplica && !vistos[f.Tav_Codigo]) { vistos[f.Tav_Codigo] = 1; opciones.push(f); }
        });
        var $t = $("#anu-tipo"), actual = $t.val();
        $t.empty();
        opciones.forEach(function (o) { $t.append($("<option>").val(o.Tav_Codigo).text(o.Tav_Nombre)); });
        if (actual && vistos[actual]) $t.val(actual);
    }

    function insigniaPublico(a) {
        var cls = a.Anu_Publico === "personal" ? "badge-secondary" : (a.Anu_Publico === "familias" ? "badge-info" : (a.Anu_Publico === "grupo" ? "badge-success" : "badge-primary"));
        var ico = a.Anu_Publico === "personal" ? "bi-person-badge" : (a.Anu_Publico === "familias" ? "bi-people" : (a.Anu_Publico === "grupo" ? "bi-collection" : "bi-building"));
        return '<span class="badge ' + cls + '"><i class="bi ' + ico + ' mr-1"></i>' + escapeHtml(a.PublicoTexto || "") + '</span>';
    }

    function cargarAnuncios() {
        $.ajax({
            url: urlList,
            dataType: "json",
            success: function (res) {
                todosLosAnuncios = res.data || [];
                renderCards();
            }
        });
    }

    function renderCards() {
        var vigentes  = todosLosAnuncios.filter(function (a) { return a.EsVigente == 1; });
        var expirados = todosLosAnuncios.filter(function (a) { return a.EsVigente != 1; });

        var lista;
        if      (filtroActivo === "vigentes")  lista = vigentes;
        else if (filtroActivo === "expirados") lista = expirados;
        else                                   lista = todosLosAnuncios;

        // Actualizar contadores en tabs
        $("[data-filtro='todos'] .tab-count").text(todosLosAnuncios.length);
        $("[data-filtro='vigentes'] .tab-count").text(vigentes.length);
        $("[data-filtro='expirados'] .tab-count").text(expirados.length);

        var container = $("#cards-anuncios");
        var vacio     = $("#anuncios-vacio");

        if (lista.length === 0) {
            container.html("");
            vacio.show();
            return;
        }
        vacio.hide();

        var html = "";
        lista.forEach(function (a) {
            var esVigente = a.EsVigente == 1;
            var badge     = esVigente
                ? '<span class="badge badge-success">Vigente</span>'
                : '<span class="badge badge-secondary">Expirado</span>';

            var diasHtml = "";
            if (esVigente && a.Anu_FechaExpiracion) {
                var dias = Math.ceil((new Date(a.Anu_FechaExpiracion) - new Date()) / 86400000);
                var clsDias = dias <= 7 ? "outline-badge-danger" : "outline-badge-info";
                diasHtml = '<div class="mt-1"><span class="badge ' + clsDias + '"><i class="fa-solid fa-clock fa-xs mr-1"></i>' + dias + ' días restantes</span></div>';
            }

            var fechaPub = a.Anu_FechaPublicacion
                ? (typeof a.Anu_FechaPublicacion === "string" ? a.Anu_FechaPublicacion.substring(0, 10) : new Date(a.Anu_FechaPublicacion).toISOString().substring(0, 10))
                : "";

            html += '<div class="col-lg-4 col-md-6 mb-4">'
                +   '<div class="card component-card_1 h-100' + (esVigente ? ' border-primary' : '') + '">'
                +     '<div class="card-body d-flex flex-column">'
                +       '<div class="d-flex justify-content-between align-items-center mb-3">'
                +         '<i class="fa-solid fa-bullhorn ' + (esVigente ? 'text-primary' : 'text-muted') + ' h4 mb-0"></i>'
                +         badge
                +       '</div>'
                +       '<div class="mb-2">' + insigniaPublico(a)
                +         (a.Anu_EsUrgente ? ' <span class="badge badge-danger">Urgente</span>' : '')
                +         (a.TipoNombre ? ' <span class="badge outline-badge-primary">' + escapeHtml(a.TipoNombre) + '</span>' : '')
                +       '</div>'
                +       '<h5 class="card-title">' + escapeHtml(a.Anu_Titulo) + '</h5>'
                +       '<p class="card-text text-muted flex-grow-1">' + escapeHtml(a.Anu_Contenido) + '</p>'
                +       '<hr class="my-2">'
                +       '<div class="small text-muted">'
                +         '<div><i class="fa-solid fa-calendar-days mr-1"></i>' + fechaPub + '</div>'
                +         '<div><i class="fa-solid fa-user mr-1"></i>' + escapeHtml(a.PublicadoPor || '') + '</div>'
                +         diasHtml
                +       '</div>'
                +       '<div class="text-right mt-3">'
                +         '<button type="button" class="btn btn-sm btn-outline-primary btn-adjuntos-anuncio mr-1" data-id="' + a.Anu_Id + '">'
                +           '<i class="fa-solid fa-paperclip fa-xs mr-1"></i> Adjuntos'
                +         '</button>'
                +         '<button type="button" class="btn btn-sm btn-outline-danger btn-eliminar-anuncio" data-id="' + a.Anu_Id + '">'
                +           '<i class="fa-solid fa-trash fa-xs mr-1"></i> Eliminar'
                +         '</button>'
                +       '</div>'
                +     '</div>'
                +   '</div>'
                + '</div>';
        });

        container.html(html);
    }

    function escapeHtml(str) {
        if (!str) return "";
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    return obj;
}());
