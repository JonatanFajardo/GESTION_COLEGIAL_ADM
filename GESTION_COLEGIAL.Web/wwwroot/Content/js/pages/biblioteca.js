/* Biblioteca — catálogo (títulos y ejemplares), mostrador (escanear, prestar, recibir, renovar,
   prestar a una sección, multas), cola de reservas y reglas de préstamo.
   Las reglas (estados, cola, límites, multas) las aplica el servidor; aquí solo se pinta y se envía.
   Todo texto que escribió una persona se escapa antes de pintarlo. */
(function ($) {
    "use strict";

    var $app = $("#bib-app");
    if (!$app.length) return;
    var PAGINA = String($app.data("pagina"));
    var ADMINISTRA = String($app.data("administra")) === "1";
    var URL = "/Biblioteca/";

    /* ───────────────────────────── utilidades ───────────────────────────── */

    function esc(s) {
        return String(s === null || s === undefined ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function fecha(v) {
        var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
        return m ? m[3] + "/" + m[2] + "/" + m[1] : "—";
    }
    function dinero(v) {
        var n = Number(v || 0);
        return "L " + n.toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }
    function enviar(accion, datos) {
        return $.ajax({
            url: URL + accion, type: "POST", contentType: "application/json; charset=utf-8",
            data: JSON.stringify(datos || {}), headers: { RequestVerificationToken: token() }, dataType: "json"
        }).then(function (r) { return r || { Ok: false, Mensaje: "No hubo respuesta del servidor." }; },
                function () { return $.Deferred().resolve({ Ok: false, Mensaje: "No se pudo conectar con el servidor. Intente de nuevo." }); });
    }
    function leer(accion, datos) {
        return $.ajax({ url: URL + accion, type: "GET", data: datos || {}, dataType: "json", cache: false });
    }
    function avisar(ok, texto) {
        texto = texto || (ok ? "Listo." : "Ocurrió un error. Intente de nuevo.");
        if (window.toastr) { window.toastr[ok ? "success" : "error"](texto); return; }
        window.alert(texto);
    }
    function confirmar(texto, boton) {
        if (window.Swal) {
            return Swal.fire({ icon: "question", text: texto, showCancelButton: true, confirmButtonText: boton || "Sí",
                               cancelButtonText: "Cancelar", reverseButtons: true })
                .then(function (r) { return !!(r && (r.isConfirmed || r.value)); });
        }
        return Promise.resolve(window.confirm(texto));
    }
    function ocupado($btn, si) {
        if (si) { $btn.data("html", $btn.html()).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1" role="status"></span> Un momento…'); }
        else { $btn.prop("disabled", false).html($btn.data("html")); }
    }

    var ESTADOS = {
        disponible: ["En el estante", "badge-success"],
        prestado: ["Prestado", "badge-info"],
        reservado: ["Apartado", "badge-warning"],
        danado: ["Dañado", "badge-warning"],
        perdido: ["Perdido", "badge-danger"],
        baja: ["Dado de baja", "badge-secondary"]
    };
    function textoEstado(e) { return (ESTADOS[e] || [e || "—"])[0]; }
    function badgeEstado(e) { var x = ESTADOS[e] || [e || "—", "badge-secondary"]; return '<span class="badge ' + x[1] + '">' + esc(x[0]) + "</span>"; }
    var MULTAS = { pendiente: ["Sin decidir", "badge-warning"], cargada: ["En su estado de cuenta", "badge-info"], condonada: ["Condonada", "badge-secondary"] };
    function badgeMulta(e) { var x = MULTAS[e] || [e || "—", "badge-secondary"]; return '<span class="badge ' + x[1] + '">' + esc(x[0]) + "</span>"; }
    var VUELTAS = { bien: "En buen estado", danado: "Dañado", perdido: "Se perdió" };
    function tipoTitulo(t) { return t === "texto" ? '<span class="badge outline-badge-info">Texto</span>' : '<span class="badge outline-badge-primary">Biblioteca</span>'; }
    function atraso(dias) {
        return dias > 0 ? '<span class="badge badge-danger">' + dias + " día(s)</span>" : '<span class="badge badge-success">A tiempo</span>';
    }
    function lectorHtml(nombre, detalle, tipo) {
        if (!nombre) return '<span class="text-muted">—</span>';
        return esc(nombre) + '<div class="small text-muted">' + (tipo === "empleado" ? "Empleado · " : "") + esc(detalle || "") + "</div>";
    }
    function lectorDatos(tipo, id) { return tipo === "empleado" ? { Emp_Id: id } : { Alu_Id: id }; }

    /* Indicadores de arriba (mismos textos que _Indicadores.cshtml). */
    function refrescarIndicadores() {
        if (!$("#bib-kpi-valor-0").length) return;
        leer("ResumenAsync").done(function (r) {
            if (!r) return;
            var n = function (v) { return Number(v || 0).toLocaleString("es-HN"); };
            $("#bib-kpi-valor-0").text(n(r.EnEstante));
            $("#bib-kpi-ayuda-0").text(n(r.Ejemplares) + " ejemplares de " + n(r.Titulos) + " títulos");
            $("#bib-kpi-valor-1").text(n(r.Prestados));
            $("#bib-kpi-ayuda-1").text(r.Atrasados > 0 ? n(r.Atrasados) + " atrasado(s)" : "Ninguno atrasado");
            $("#bib-kpi-valor-2").text(n((r.Apartados || 0) + (r.EnEspera || 0)));
            $("#bib-kpi-ayuda-2").text(n(r.Apartados) + " apartado(s) para retirar · " + n(r.EnEspera) + " en espera");
            $("#bib-kpi-valor-3").text(dinero(r.MontoMultasPendientes));
            $("#bib-kpi-ayuda-3").text(n(r.MultasPendientes) + " multa(s) por cargar o condonar");
        });
    }

    /* Buscador de alumnos y empleados: escribe → lista con un botón por persona. */
    function buscadorLectores($input, $lista, textoBoton, alElegir) {
        var reloj = null, ultima = "";
        function pintar(filas) {
            if (!filas.length) { $lista.html('<p class="text-muted mb-0">Nadie activo coincide con «' + esc(ultima) + '».</p>'); return; }
            $lista.html('<div class="list-group">' + filas.map(function (l, i) {
                var lleno = l.Tipo === "alumno" ? l.PrestamosBiblioteca >= l.Maximo : l.PrestamosBiblioteca >= l.Maximo;
                var extra = [];
                extra.push((l.Tipo === "empleado" ? "Empleado" : "Alumno") + (l.Detalle ? " · " + l.Detalle : ""));
                extra.push(l.PrestamosBiblioteca + " de " + l.Maximo + " libros de biblioteca");
                if (l.Atrasados > 0) extra.push(l.Atrasados + " atrasado(s)");
                if (l.MultasPendientes > 0) extra.push(l.MultasPendientes + " multa(s) sin decidir");
                return '<div class="list-group-item">' +
                    '<div><div class="bib-lector-nombre">' + esc(l.Nombre) + '</div><div class="small text-muted">' + esc(extra.join(" · ")) + "</div>" +
                    (lleno ? '<div class="small text-danger">Ya tiene el máximo de libros de biblioteca.</div>' : "") + "</div>" +
                    '<button type="button" class="btn btn-sm btn-primary bib-elegir" data-i="' + i + '">' + esc(textoBoton) + "</button></div>";
            }).join("") + "</div>");
            $lista.find(".bib-elegir").on("click", function () { alElegir(filas[+$(this).data("i")], $(this)); });
        }
        $input.off(".bib").on("input.bib", function () {
            var q = $.trim($input.val());
            clearTimeout(reloj);
            if (q.length < 2) { $lista.html(q.length ? '<p class="text-muted mb-0">Escriba al menos 2 letras.</p>' : ""); return; }
            reloj = setTimeout(function () {
                ultima = q;
                $lista.html('<p class="text-muted mb-0">Buscando…</p>');
                leer("LectoresAsync", { buscar: q }).done(function (filas) { if (q === ultima) pintar(filas || []); })
                    .fail(function () { $lista.html('<p class="text-danger mb-0">No se pudo buscar. Intente de nuevo.</p>'); });
            }, 300);
        });
        return { limpiar: function () { $input.val(""); $lista.html(""); } };
    }

    /* ───────────────────────────── Catálogo ───────────────────────────── */

    function iniciarCatalogo() {
        var titulos = [], tablaT, tablaE, actual = null;
        var $tipo = $("#bib-filtro-tipo"), $estado = $("#bib-filtro-estado");

        tablaT = GcTabla.crear({
            elemento: "#bib-tabla-titulos", nombre: "biblioteca-titulos", url: URL + "TitulosAsync",
            archivo: "catalogo-biblioteca", tituloPdf: "Catálogo de la biblioteca",
            buscarEn: ["Bti_Titulo", "Bti_Autores", "Bti_Isbn", "MateriaTexto", "Codigos"],
            filtroExtra: function (d) { return !$tipo.val() || d.Bti_Tipo === $tipo.val(); },
            ocultas: ["EnEspera"],
            alCargar: function (filas) { titulos = filas || []; },
            columnas: [
                { title: "Título", field: "Bti_Titulo", minWidth: 230, widthGrow: 3, cssClass: "bib-celda-varias",
                  formatter: function (c) { var d = c.getData(); return '<a href="#" class="bib-ver font-weight-bold" data-id="' + d.Bti_Id + '">' + esc(d.Bti_Titulo) + '</a><div class="small text-muted">' + esc(d.Bti_Autores || "") + "</div>"; } },
                { title: "Tipo", field: "TipoTexto", width: 115, mutator: function (v, d) { return d.Bti_Tipo === "texto" ? "Libro de texto" : "Biblioteca"; },
                  formatter: function (c) { return tipoTitulo(c.getData().Bti_Tipo); } },
                { title: "Materia", field: "MateriaTexto", minWidth: 130, cssClass: "bib-celda-varias", mutator: function (v, d) { return d.Materia || d.Bti_Categoria || ""; } },
                { title: "Ejempl.", field: "Ejemplares", hozAlign: "center", width: 95 },
                { title: "Libres", field: "Disponibles", hozAlign: "center", width: 85 },
                { title: "Prest.", field: "Prestados", hozAlign: "center", width: 85 },
                { title: "Cola", field: "EnEspera", hozAlign: "center", width: 80 },
                { title: "Acciones", field: "Acciones", headerSort: false, download: false,
                  formatter: function (c) { return '<button type="button" class="btn btn-sm btn-outline-primary bib-ver" data-id="' + c.getData().Bti_Id + '">Ver</button>'; } }
            ]
        });
        $tipo.on("change", function () { tablaT.filtrar(); });

        var creadaE = false;
        function crearTablaEjemplares() {
            if (creadaE) return;
            creadaE = true;
            tablaE = GcTabla.crear({
                elemento: "#bib-tabla-ejemplares", nombre: "biblioteca-ejemplares", url: URL + "EjemplaresAsync",
                archivo: "ejemplares-biblioteca", tituloPdf: "Ejemplares de la biblioteca",
                buscarEn: ["Bej_Codigo", "Bti_Titulo", "QuienTexto", "Bej_Ubicacion"],
                filtroExtra: function (d) { return $estado.val() ? d.EstadoActual === $estado.val() : d.EstadoActual !== "baja"; },
                ocultas: ["Bej_Ubicacion"],
                columnas: [
                    { title: "Código", field: "Bej_Codigo", formatter: function (c) { return '<span class="bib-codigo">' + esc(c.getValue()) + "</span>"; } },
                    { title: "Título", field: "Bti_Titulo", minWidth: 200, widthGrow: 2, cssClass: "bib-celda-varias" },
                    { title: "Estado", field: "EstadoTexto", mutator: function (v, d) { return textoEstado(d.EstadoActual); },
                      formatter: function (c) { return badgeEstado(c.getData().EstadoActual); } },
                    { title: "Quién lo tiene", field: "QuienTexto", minWidth: 200, cssClass: "bib-celda-varias",
                      mutator: function (v, d) { return d.Lector || (d.ApartadoPara ? "Apartado para " + d.ApartadoPara : ""); },
                      formatter: function (c) {
                          var d = c.getData();
                          if (d.Lector) return lectorHtml(d.Lector, d.LectorDetalle, d.TipoLector);
                          if (d.ApartadoPara) return "Apartado para " + esc(d.ApartadoPara) + '<div class="small text-muted">Retirar hasta ' + fecha(d.ApartadoHasta) + "</div>";
                          return '<span class="text-muted">—</span>';
                      } },
                    { title: "Devolver", field: "FechaVence", formatter: function (c) {
                          var d = c.getData(); if (!d.FechaVence) return "—";
                          return fecha(d.FechaVence) + (d.DiasAtraso > 0 ? ' <span class="badge badge-danger">' + d.DiasAtraso + " día(s) tarde</span>" : "");
                      } },
                    { title: "Ubicación", field: "Bej_Ubicacion" },
                    { title: "Acciones", field: "Acciones", headerSort: false, download: false, visible: ADMINISTRA,
                      formatter: function (c) { return ADMINISTRA ? '<button type="button" class="btn btn-sm btn-outline-primary bib-editar-ej">Editar</button>' : ""; },
                      cellClick: function (e, c) { if ($(e.target).closest(".bib-editar-ej").length) abrirEjemplar(c.getData()); } }
                ]
            });
            $estado.on("change", function () { tablaE.filtrar(); });
        }
        $('a[href="#bib-ejemplares"]').on("shown.bs.tab", crearTablaEjemplares);

        function recargarTodo() {
            tablaT.recargar();
            if (tablaE) tablaE.recargar();
            refrescarIndicadores();
        }

        /* Detalle de un título */
        function pintarDetalle() {
            var t = titulos.filter(function (x) { return x.Bti_Id === actual; })[0];
            if (!t) return;
            $("#bib-detalle-titulo").text(t.Bti_Titulo);
            var datos = [t.Bti_Autores, t.Bti_Editorial, t.Bti_AnioPublicacion, t.Bti_Isbn ? "ISBN " + t.Bti_Isbn : null,
                         t.Materia || t.Bti_Categoria, t.Bti_Tipo === "texto" ? "Libro de texto" : "Libro de biblioteca"]
                .filter(function (x) { return x; }).map(esc).join(" · ");
            $("#bib-detalle-datos").html(datos + (t.Bti_Resumen ? '<br><span class="small">' + esc(t.Bti_Resumen) + "</span>" : ""));
            var $tb = $("#bib-detalle-ejemplares").html('<tr><td colspan="5" class="text-muted">Cargando…</td></tr>');
            leer("EjemplaresAsync", { btiId: actual }).done(function (filas) {
                filas = filas || [];
                $("#bib-quitar-titulo").toggleClass("d-none", filas.length > 0);
                if (!filas.length) { $tb.html('<tr><td colspan="5" class="text-muted">Todavía no tiene ejemplares en el estante.</td></tr>'); return; }
                $tb.html(filas.map(function (d, i) {
                    var quien = d.Lector ? lectorHtml(d.Lector, d.LectorDetalle, d.TipoLector) + '<div class="small">Devolver el ' + fecha(d.FechaVence) + "</div>"
                              : d.ApartadoPara ? "Apartado para " + esc(d.ApartadoPara) : '<span class="text-muted">—</span>';
                    return "<tr><td class=\"bib-codigo\">" + esc(d.Bej_Codigo) + "</td><td>" + badgeEstado(d.EstadoActual) + "</td><td>" + quien +
                        "</td><td>" + esc(d.Bej_Ubicacion || "—") + '</td><td class="text-right">' +
                        (ADMINISTRA ? '<button type="button" class="btn btn-sm btn-outline-primary bib-det-editar" data-i="' + i + '">Editar</button>' : "") + "</td></tr>";
                }).join(""));
                $tb.find(".bib-det-editar").on("click", function () { abrirEjemplar(filas[+$(this).data("i")]); });
            });
            var $cod = $("#bib-ej-codigo");
            if ($cod.length && !$cod.val()) $cod.val("");
        }
        $(document).on("click", ".bib-ver", function (e) {
            e.preventDefault();
            actual = +$(this).data("id");
            $("#bib-form-ejemplares")[0] && $("#bib-form-ejemplares")[0].reset();
            pintarDetalle();
            $("#bib-modal-detalle").modal("show");
        });

        if (!ADMINISTRA) return;

        /* Agregar ejemplares */
        function ayudaCodigos() {
            var c = $.trim($("#bib-ej-codigo").val()), n = +$("#bib-ej-cantidad").val() || 1;
            $("#bib-ej-ayuda").text(c && n > 1 ? "Se crearán: " + c + ", " + c + "-1 … " + c + "-" + (n - 1) : "Si son varios, se numeran solos: X, X-1, X-2…");
        }
        $("#bib-ej-codigo, #bib-ej-cantidad").on("input", ayudaCodigos);
        $("#bib-form-ejemplares").on("submit", function (e) {
            e.preventDefault();
            var $b = $(this).find("[type=submit]");
            var datos = { Bti_Id: actual, Codigo: $.trim($("#bib-ej-codigo").val()), Cantidad: +$("#bib-ej-cantidad").val() || 0, Ubicacion: $.trim($("#bib-ej-ubicacion").val()) };
            if (!datos.Codigo) { $("#bib-ej-codigo").addClass("is-invalid").focus(); return; }
            $("#bib-ej-codigo").removeClass("is-invalid");
            ocupado($b, true);
            enviar("EjemplaresAgregarAsync", datos).then(function (r) {
                ocupado($b, false);
                avisar(r.Ok, r.Ok ? r.Cantidad + " ejemplar(es) en el estante: " + r.Detalle + "." : r.Mensaje);
                if (r.Ok) { $("#bib-form-ejemplares")[0].reset(); ayudaCodigos(); tablaT.recargar(); setTimeout(pintarDetalle, 400); if (tablaE) tablaE.recargar(); refrescarIndicadores(); }
            });
        });

        /* Crear / editar título */
        var materias = null;
        function cargarMaterias(sel) {
            if (materias) { $("#bib-t-materia").val(sel || ""); return; }
            leer("MateriasAsync").done(function (filas) {
                materias = filas || [];
                $("#bib-t-materia").append(materias.map(function (m) { return '<option value="' + m.Mat_Id + '">' + esc(m.Mat_Nombre) + "</option>"; }).join(""))
                    .val(sel || "");
            });
        }
        function abrirTitulo(t) {
            var f = $("#bib-form-titulo")[0]; f.reset();
            $("#bib-t-titulo").removeClass("is-invalid");
            $("#bib-titulo-encabezado").text(t ? "Editar título" : "Nuevo título");
            $("#bib-t-id").val(t ? t.Bti_Id : "");
            if (t) {
                $("#bib-t-titulo").val(t.Bti_Titulo); $("#bib-t-tipo").val(t.Bti_Tipo); $("#bib-t-autores").val(t.Bti_Autores || "");
                $("#bib-t-isbn").val(t.Bti_Isbn || ""); $("#bib-t-editorial").val(t.Bti_Editorial || ""); $("#bib-t-anio").val(t.Bti_AnioPublicacion || "");
                $("#bib-t-categoria").val(t.Bti_Categoria || ""); $("#bib-t-resumen").val(t.Bti_Resumen || "");
            }
            cargarMaterias(t ? t.Mat_Id : "");
            $("#bib-modal-titulo").modal("show");
        }
        $("#bib-nuevo-titulo").on("click", function () { abrirTitulo(null); });
        $("#bib-editar-titulo").on("click", function () {
            var t = titulos.filter(function (x) { return x.Bti_Id === actual; })[0];
            $("#bib-modal-detalle").modal("hide");
            abrirTitulo(t);
        });
        $("#bib-form-titulo").on("submit", function (e) {
            e.preventDefault();
            var $b = $(this).find("[type=submit]");
            var datos = {
                Bti_Id: +$("#bib-t-id").val() || null, Titulo: $.trim($("#bib-t-titulo").val()), Tipo: $("#bib-t-tipo").val(),
                Autores: $.trim($("#bib-t-autores").val()), Isbn: $.trim($("#bib-t-isbn").val()), Editorial: $.trim($("#bib-t-editorial").val()),
                AnioPublicacion: +$("#bib-t-anio").val() || null, Mat_Id: +$("#bib-t-materia").val() || null,
                Categoria: $.trim($("#bib-t-categoria").val()), Resumen: $.trim($("#bib-t-resumen").val())
            };
            if (!datos.Titulo) { $("#bib-t-titulo").addClass("is-invalid").focus(); return; }
            $("#bib-t-titulo").removeClass("is-invalid");
            ocupado($b, true);
            enviar("TituloGuardarAsync", datos).then(function (r) {
                ocupado($b, false);
                avisar(r.Ok, r.Ok ? "Se guardó «" + r.Detalle + "»." : r.Mensaje);
                if (r.Ok) {
                    $("#bib-modal-titulo").modal("hide");
                    recargarTodo();
                    if (!datos.Bti_Id) { // título nuevo: abrir su detalle para poner los ejemplares
                        actual = r.Id;
                        setTimeout(function () { pintarDetalle(); $("#bib-modal-detalle").modal("show"); }, 700);
                    }
                }
            });
        });
        $("#bib-quitar-titulo").on("click", function () {
            confirmar("¿Quitar este título del catálogo? Solo se puede si nunca tuvo ejemplares.", "Quitar").then(function (si) {
                if (!si) return;
                enviar("TituloEliminarAsync", { Id: actual }).then(function (r) {
                    avisar(r.Ok, r.Ok ? "Se quitó el título del catálogo." : r.Mensaje);
                    if (r.Ok) { $("#bib-modal-detalle").modal("hide"); recargarTodo(); }
                });
            });
        });

        /* Editar ejemplar */
        var AYUDA_ESTADO = {
            disponible: "Está en el estante y se puede prestar.",
            danado: "No se presta hasta que vuelva a «En el estante».",
            perdido: "No se presta. Si aparece, vuelva a ponerlo «En el estante».",
            baja: "Sale del catálogo para siempre (su historial se conserva)."
        };
        function abrirEjemplar(d) {
            $("#bib-e-id").val(d.Bej_Id); $("#bib-e-codigo").val(d.Bej_Codigo); $("#bib-e-estado").val(d.Bej_Estado);
            $("#bib-e-ubicacion").val(d.Bej_Ubicacion || ""); $("#bib-e-nota").val(d.Bej_Nota || "");
            $("#bib-ejemplar-encabezado").text("Ejemplar " + d.Bej_Codigo);
            $("#bib-e-estado").prop("disabled", d.Bej_Estado === "baja").trigger("change");
            $("#bib-modal-ejemplar").modal("show");
        }
        $("#bib-e-estado").on("change", function () { $("#bib-e-ayuda").text(AYUDA_ESTADO[$(this).val()] || ""); });
        $("#bib-form-ejemplar").on("submit", function (e) {
            e.preventDefault();
            var $b = $(this).find("[type=submit]");
            var datos = { Bej_Id: +$("#bib-e-id").val(), Codigo: $.trim($("#bib-e-codigo").val()), Estado: $("#bib-e-estado").val(),
                          Ubicacion: $.trim($("#bib-e-ubicacion").val()), Nota: $.trim($("#bib-e-nota").val()) };
            ocupado($b, true);
            enviar("EjemplarEditarAsync", datos).then(function (r) {
                ocupado($b, false);
                avisar(r.Ok, r.Ok ? "Se guardó el ejemplar " + r.Detalle + "." : r.Mensaje);
                if (r.Ok) { $("#bib-modal-ejemplar").modal("hide"); recargarTodo(); if ($("#bib-modal-detalle").hasClass("show")) setTimeout(pintarDetalle, 400); }
            });
        });
    }

    /* ───────────────────────────── Mostrador ───────────────────────────── */

    function iniciarMostrador() {
        var tablaP, tablaM = null, tablaD = null, escaneado = null, buscador = null;
        var $res = $("#bib-escaneado"), $cod = $("#bib-codigo");

        function recargarTablas() {
            tablaP.recargar();
            if (tablaM) tablaM.recargar();
            if (tablaD) tablaD.recargar();
            refrescarIndicadores();
            if (escaneado) escanear(escaneado.Bej_Codigo, true);
        }

        /* Escanear */
        function escanear(codigo, silencioso) {
            if (!codigo) { $cod.addClass("is-invalid").focus(); return; }
            $cod.removeClass("is-invalid");
            if (!silencioso) $res.html('<p class="text-muted">Buscando…</p>');
            leer("EjemplarAsync", { codigo: codigo }).done(function (d) {
                escaneado = d && d.Bej_Id ? d : null;
                $("#bib-limpiar").removeClass("d-none");
                if (!escaneado) { $res.html('<div class="alert alert-light-warning mb-0">No hay ningún ejemplar con el código «' + esc(codigo) + "».</div>"); return; }
                pintarEscaneado(escaneado);
            }).fail(function () { $res.html('<div class="alert alert-light-danger mb-0">No se pudo buscar el ejemplar. Intente de nuevo.</div>'); });
        }
        function pintarEscaneado(d) {
            var cab = '<div class="bib-ficha"><div class="d-flex flex-wrap justify-content-between align-items-start">' +
                '<div class="mr-3 mb-2"><h5>' + esc(d.Bti_Titulo) + "</h5>" +
                '<div class="small text-muted"><span class="bib-codigo">' + esc(d.Bej_Codigo) + "</span> · " + esc(d.Bti_Autores || "") + " " + tipoTitulo(d.Bti_Tipo) + "</div></div>" +
                "<div>" + badgeEstado(d.EstadoActual) + "</div></div>";
            var cuerpo = "";
            if (d.EstadoActual === "prestado") {
                cuerpo = '<p class="mb-2">Lo tiene <strong>' + esc(d.Lector) + "</strong> (" + (d.TipoLector === "empleado" ? "empleado · " : "") + esc(d.LectorDetalle || "") + ")." +
                    " Prestado el " + fecha(d.FechaPrestamo) + ", devolver el <strong>" + fecha(d.FechaVence) + "</strong>" +
                    (d.DiasAtraso > 0 ? ' <span class="badge badge-danger">' + d.DiasAtraso + " día(s) de atraso</span>" : "") + ".</p>" +
                    (d.EnEspera > 0 ? '<p class="small text-muted mb-2">' + d.EnEspera + " persona(s) esperan este título.</p>" : "") +
                    '<div class="d-flex flex-wrap align-items-center">' +
                    '<button type="button" class="btn btn-primary mr-2 mb-1" id="bib-esc-recibir"><i class="bi bi-box-arrow-in-down-left mr-1" aria-hidden="true"></i> Recibir</button>' +
                    (d.MotivoNoRenovar
                        ? '<span class="small text-muted mb-1">No se puede renovar: ' + esc(d.MotivoNoRenovar) + "</span>"
                        : '<button type="button" class="btn btn-outline-primary mb-1" id="bib-esc-renovar"><i class="bi bi-arrow-repeat mr-1" aria-hidden="true"></i> Renovar</button>') +
                    "</div>";
            } else if (d.EstadoActual === "reservado") {
                cuerpo = '<p class="mb-2">Está apartado para <strong>' + esc(d.ApartadoPara) + "</strong> (" + esc(d.ApartadoDetalle || "") + ") hasta el " + fecha(d.ApartadoHasta) + ".</p>" +
                    '<button type="button" class="btn btn-primary" id="bib-esc-entregar"><i class="bi bi-box-arrow-up-right mr-1" aria-hidden="true"></i> Entregar a ' + esc(d.ApartadoPara) + "</button>";
            } else if (d.EstadoActual === "disponible") {
                cuerpo = '<div class="form-group mb-2"><label for="bib-esc-buscar">¿Quién se lo lleva?</label>' +
                    '<input type="search" class="form-control" id="bib-esc-buscar" autocomplete="off" placeholder="Nombre, identidad o código de empleado" /></div>' +
                    '<div id="bib-esc-lectores" class="bib-lectores"></div>' +
                    (d.Bti_Tipo === "texto" ? '<p class="small text-muted mt-2 mb-0">Libro de texto: se presta hasta el fin del año escolar y no cuenta en el máximo.</p>' : "");
            } else {
                cuerpo = '<div class="alert alert-light-warning mb-0">Este ejemplar no se presta: ' + esc(textoEstado(d.EstadoActual).toLowerCase()) + "." +
                    (ADMINISTRA ? ' Si ya está en el estante, cámbielo en el <a href="/Biblioteca">catálogo</a>.' : "") + "</div>";
            }
            $res.html(cab + '<div class="mt-2">' + cuerpo + "</div></div>");

            $("#bib-esc-recibir").on("click", function () {
                abrirDevolver({ Bpr_Id: d.Bpr_Id, Bti_Titulo: d.Bti_Titulo, Bej_Codigo: d.Bej_Codigo, Lector: d.Lector, TipoLector: d.TipoLector, DiasAtraso: d.DiasAtraso });
            });
            $("#bib-esc-renovar").on("click", function () { renovar(d.Bpr_Id, $(this)); });
            $("#bib-esc-entregar").on("click", function () { prestar(d, lectorDatos(d.ApartadoTipo, d.ApartadoLectorId), d.ApartadoPara, $(this)); });
            if (d.EstadoActual === "disponible") {
                buscador = buscadorLectores($("#bib-esc-buscar"), $("#bib-esc-lectores"), "Prestar", function (l, $b) {
                    prestar(d, lectorDatos(l.Tipo, l.Id), l.Nombre, $b);
                });
                $("#bib-esc-buscar").focus();
            }
        }
        function prestar(ej, lector, nombre, $b) {
            ocupado($b, true);
            enviar("PrestarAsync", $.extend({ Bej_Id: ej.Bej_Id }, lector)).then(function (r) {
                ocupado($b, false);
                avisar(r.Ok, r.Ok ? "Se prestó «" + ej.Bti_Titulo + "» a " + nombre + ". Devolver el " + fecha(r.Fecha) + "." : r.Mensaje);
                if (r.Ok) { $cod.val("").focus(); escaneado = null; $res.html(""); $("#bib-limpiar").addClass("d-none"); recargarTablas(); }
            });
        }
        function renovar(bprId, $b) {
            ocupado($b, true);
            enviar("RenovarAsync", { Id: bprId }).then(function (r) {
                ocupado($b, false);
                avisar(r.Ok, r.Ok ? "Renovado: ahora se devuelve el " + fecha(r.Fecha) + "." : r.Mensaje);
                if (r.Ok) recargarTablas();
            });
        }
        $("#bib-form-escanear").on("submit", function (e) { e.preventDefault(); escanear($.trim($cod.val())); });
        $("#bib-limpiar").on("click", function () { $cod.val("").focus(); escaneado = null; $res.html(""); $(this).addClass("d-none"); });

        /* Recibir y decidir la multa */
        var devolviendo = null, multaId = null;
        function abrirDevolver(p) {
            devolviendo = p; multaId = null;
            $("#bib-devolver-paso1, #bib-devolver-pie1").removeClass("d-none");
            $("#bib-devolver-paso2, #bib-devolver-pie2").addClass("d-none");
            $("#bib-devolver-estado").val("bien");
            $("#bib-devolver-motivo").val("").removeClass("is-invalid");
            $("#bib-devolver-titulo").text("Recibir ejemplar");
            $("#bib-devolver-datos").html("<strong>" + esc(p.Bti_Titulo) + '</strong> · <span class="bib-codigo">' + esc(p.Bej_Codigo) + "</span><br>" +
                "Lo devuelve " + esc(p.Lector) + "." + (p.DiasAtraso > 0 ? ' <span class="badge badge-danger">' + p.DiasAtraso + " día(s) de atraso</span>" : ""));
            $("#bib-modal-devolver").modal("show");
        }
        $("#bib-devolver-confirmar").on("click", function () {
            var $b = $(this);
            ocupado($b, true);
            enviar("DevolverAsync", { Bpr_Id: devolviendo.Bpr_Id, EstadoEjemplar: $("#bib-devolver-estado").val() }).then(function (r) {
                ocupado($b, false);
                if (!r.Ok) { avisar(false, r.Mensaje); return; }
                var texto = "Se recibió «" + devolviendo.Bti_Titulo + "»." + (r.Detalle ? " Queda apartado para " + r.Detalle + " (estaba en la cola)." : "");
                recargarTablas();
                if (r.Estado === "multa" && devolviendo.TipoLector !== "empleado") {
                    multaId = r.Id;
                    $("#bib-devolver-titulo").text("Multa por atraso");
                    $("#bib-devolver-multa").html(esc(texto) + "<br>Volvió con <strong>" + r.Cantidad + " día(s) de atraso</strong>: multa de <strong>" + dinero(r.Monto) + "</strong> para " + esc(devolviendo.Lector) + ".");
                    $("#bib-devolver-paso1, #bib-devolver-pie1").addClass("d-none");
                    $("#bib-devolver-paso2, #bib-devolver-pie2").removeClass("d-none");
                } else {
                    avisar(true, texto);
                    $("#bib-modal-devolver").modal("hide");
                }
            });
        });
        function cargarMulta(id, $b, alTerminar) {
            ocupado($b, true);
            enviar("MultaCargarAsync", { Id: id }).then(function (r) {
                ocupado($b, false);
                avisar(r.Ok, r.Ok ? "Multa de " + dinero(r.Monto) + " cargada a su estado de cuenta (cargo #" + r.Cantidad + ")." : r.Mensaje);
                if (r.Ok) { if (alTerminar) alTerminar(); recargarTablas(); }
            });
        }
        function condonarMulta(id, motivo, $b, alTerminar) {
            ocupado($b, true);
            enviar("MultaCondonarAsync", { Bpr_Id: id, Motivo: motivo }).then(function (r) {
                ocupado($b, false);
                avisar(r.Ok, r.Ok ? "Multa condonada." : r.Mensaje);
                if (r.Ok) { if (alTerminar) alTerminar(); recargarTablas(); }
            });
        }
        $("#bib-devolver-cargar").on("click", function () { cargarMulta(multaId, $(this), function () { $("#bib-modal-devolver").modal("hide"); }); });
        $("#bib-devolver-condonar").on("click", function () {
            var motivo = $.trim($("#bib-devolver-motivo").val());
            if (!motivo) { $("#bib-devolver-motivo").addClass("is-invalid").focus(); return; }
            condonarMulta(multaId, motivo, $(this), function () { $("#bib-modal-devolver").modal("hide"); });
        });

        var condonando = null;
        $("#bib-form-condonar").on("submit", function (e) {
            e.preventDefault();
            var motivo = $.trim($("#bib-condonar-motivo").val());
            if (!motivo) { $("#bib-condonar-motivo").addClass("is-invalid").focus(); return; }
            condonarMulta(condonando, motivo, $(this).find("[type=submit]"), function () { $("#bib-modal-condonar").modal("hide"); });
        });

        /* Tablas */
        var $soloAtrasados = $("#bib-solo-atrasados");
        tablaP = GcTabla.crear({
            elemento: "#bib-tabla-prestados", nombre: "biblioteca-prestados", url: URL + "PrestamosAsync?estado=abiertos",
            archivo: "prestamos-biblioteca", tituloPdf: "Libros prestados",
            buscarEn: ["Bti_Titulo", "Bej_Codigo", "Lector", "LectorDetalle"],
            filtroExtra: function (d) { return !$soloAtrasados.is(":checked") || d.DiasAtraso > 0; },
            columnas: [
                { title: "Libro", field: "Bti_Titulo", minWidth: 220, cssClass: "bib-celda-varias", formatter: function (c) { var d = c.getData(); return esc(d.Bti_Titulo) + '<div class="small bib-codigo">' + esc(d.Bej_Codigo) + "</div>"; } },
                { title: "Quién lo tiene", field: "Lector", minWidth: 200, cssClass: "bib-celda-varias", formatter: function (c) { var d = c.getData(); return lectorHtml(d.Lector, d.LectorDetalle, d.TipoLector); } },
                { title: "Prestado", field: "FechaPrestamo", formatter: function (c) { return fecha(c.getValue()); } },
                { title: "Devolver", field: "FechaVence", formatter: function (c) { return fecha(c.getValue()); } },
                { title: "Atraso", field: "DiasAtraso", formatter: function (c) { return atraso(c.getValue()); } },
                { title: "Multa a hoy", field: "Multa", hozAlign: "right", formatter: function (c) { return c.getValue() > 0 ? dinero(c.getValue()) : "—"; } },
                { title: "Acciones", field: "Acciones", headerSort: false, download: false, minWidth: 170,
                  formatter: function (c) {
                      var d = c.getData();
                      return '<button type="button" class="btn btn-sm btn-primary mr-1 bib-p-recibir">Recibir</button>' +
                          (d.MotivoNoRenovar ? '<button type="button" class="btn btn-sm btn-outline-secondary" disabled title="' + esc(d.MotivoNoRenovar) + '">Renovar</button>'
                                             : '<button type="button" class="btn btn-sm btn-outline-primary bib-p-renovar">Renovar</button>');
                  },
                  cellClick: function (e, c) {
                      var d = c.getData();
                      if ($(e.target).closest(".bib-p-recibir").length) abrirDevolver(d);
                      if ($(e.target).closest(".bib-p-renovar").length) renovar(d.Bpr_Id, $(e.target).closest("button"));
                  } }
            ]
        });
        $soloAtrasados.on("change", function () { tablaP.filtrar(); });

        $('a[href="#bib-multas"]').on("shown.bs.tab", function () {
            if (tablaM) return;
            tablaM = GcTabla.crear({
                elemento: "#bib-tabla-multas", nombre: "biblioteca-multas", url: URL + "MultasAsync",
                archivo: "multas-biblioteca", tituloPdf: "Multas de la biblioteca",
                buscarEn: ["Lector", "LectorDetalle", "Bti_Titulo", "EstadoTexto"],
                columnas: [
                    { title: "Quién", field: "Lector", minWidth: 200, cssClass: "bib-celda-varias", formatter: function (c) { var d = c.getData(); return lectorHtml(d.Lector, d.LectorDetalle, d.TipoLector); } },
                    { title: "Libro", field: "Bti_Titulo", minWidth: 180 },
                    { title: "Devuelto", field: "FechaDevolucion", formatter: function (c) { return fecha(c.getValue()); } },
                    { title: "Atraso", field: "DiasAtraso", formatter: function (c) { return c.getValue() + " día(s)"; } },
                    { title: "Multa", field: "Multa", hozAlign: "right", formatter: function (c) { return dinero(c.getValue()); } },
                    { title: "Estado", field: "EstadoTexto", mutator: function (v, d) { return (MULTAS[d.MultaEstado] || [d.MultaEstado])[0]; },
                      formatter: function (c) {
                          var d = c.getData();
                          return badgeMulta(d.MultaEstado) + (d.MultaMotivo ? '<div class="small text-muted">' + esc(d.MultaMotivo) + "</div>" : "") +
                              (d.DecididoPor ? '<div class="small text-muted">' + esc(d.DecididoPor) + " · " + fecha(d.MultaFecha) + "</div>" : "");
                      } },
                    { title: "Acciones", field: "Acciones", headerSort: false, download: false, minWidth: 200,
                      formatter: function (c) {
                          var d = c.getData();
                          if (d.MultaEstado !== "pendiente") return "";
                          return (d.TipoLector === "alumno" ? '<button type="button" class="btn btn-sm btn-success mr-1 bib-m-cargar">Cargar a su cuenta</button>' : "") +
                              '<button type="button" class="btn btn-sm btn-outline-secondary bib-m-condonar">Condonar</button>';
                      },
                      cellClick: function (e, c) {
                          var d = c.getData();
                          if ($(e.target).closest(".bib-m-cargar").length) {
                              var $b = $(e.target).closest("button");
                              confirmar("¿Cargar la multa de " + dinero(d.Multa) + " al estado de cuenta de " + d.Lector + "?", "Cargar").then(function (si) { if (si) cargarMulta(d.Bpr_Id, $b); });
                          }
                          if ($(e.target).closest(".bib-m-condonar").length) {
                              condonando = d.Bpr_Id;
                              $("#bib-condonar-datos").html("Multa de <strong>" + dinero(d.Multa) + "</strong> de " + esc(d.Lector) + " por «" + esc(d.Bti_Titulo) + "».");
                              $("#bib-condonar-motivo").val("").removeClass("is-invalid");
                              $("#bib-modal-condonar").modal("show");
                          }
                      } }
                ]
            });
        });

        $('a[href="#bib-devueltos"]').on("shown.bs.tab", function () {
            if (tablaD) return;
            tablaD = GcTabla.crear({
                elemento: "#bib-tabla-devueltos", nombre: "biblioteca-devueltos", url: URL + "PrestamosAsync?estado=devueltos&dias=30",
                archivo: "devoluciones-biblioteca", tituloPdf: "Libros devueltos",
                buscarEn: ["Bti_Titulo", "Bej_Codigo", "Lector"],
                columnas: [
                    { title: "Libro", field: "Bti_Titulo", minWidth: 200, formatter: function (c) { var d = c.getData(); return esc(d.Bti_Titulo) + '<div class="small bib-codigo">' + esc(d.Bej_Codigo) + "</div>"; } },
                    { title: "Quién", field: "Lector", minWidth: 200, cssClass: "bib-celda-varias", formatter: function (c) { var d = c.getData(); return lectorHtml(d.Lector, d.LectorDetalle, d.TipoLector); } },
                    { title: "Prestado", field: "FechaPrestamo", formatter: function (c) { return fecha(c.getValue()); } },
                    { title: "Devuelto", field: "FechaDevolucion", formatter: function (c) { return fecha(c.getValue()); } },
                    { title: "Cómo volvió", field: "VueltaTexto", mutator: function (v, d) { return VUELTAS[d.EstadoDevolucion] || ""; } },
                    { title: "Atraso", field: "DiasAtraso", formatter: function (c) { return atraso(c.getValue()); } },
                    { title: "Multa", field: "Multa", hozAlign: "right", formatter: function (c) { var d = c.getData(); return d.Multa > 0 ? dinero(d.Multa) + " " + badgeMulta(d.MultaEstado) : "—"; } }
                ]
            });
        });

        /* Prestar libros de texto a una sección (Nivel → Grado → Sección) */
        var $niv = $("#bib-s-nivel"), $gra = $("#bib-s-grado"), $sec = $("#bib-s-seccion"), $tit = $("#bib-s-titulo"), $previa = $("#bib-s-previa"), $ok = $("#bib-s-confirmar");
        function opciones($s, filas, valor, texto, vacio) {
            $s.html('<option value="">' + esc(vacio) + "</option>" + filas.map(function (f) { return '<option value="' + f[valor] + '">' + esc(texto(f)) + "</option>"; }).join(""));
        }
        function previa() {
            $ok.prop("disabled", true);
            $previa.addClass("d-none");
            if (!$sec.val() || !$tit.val()) return;
            leer("SeccionPreviaAsync", { seaId: $sec.val(), btiId: $tit.val() }).done(function (p) {
                if (!p) return;
                var faltan = p.Alumnos - p.YaLoTienen;
                var alcanza = faltan > 0 && p.Disponibles >= faltan;
                $previa.removeClass("d-none alert-light-info alert-light-warning").addClass(alcanza ? "alert-light-info" : "alert-light-warning")
                    .text(p.Alumnos + " alumno(s) activo(s); " + p.YaLoTienen + " ya lo tienen. Se prestarán " + Math.max(faltan, 0) +
                          " ejemplar(es); hay " + p.Disponibles + " en el estante." + (faltan <= 0 ? " No hace falta prestar." : alcanza ? "" : " No alcanzan."));
                $ok.prop("disabled", !alcanza);
            });
        }
        $("#bib-prestar-seccion").on("click", function () {
            $gra.prop("disabled", true).html('<option value="">Elija primero el nivel</option>');
            $sec.prop("disabled", true).html('<option value="">Elija primero el grado</option>');
            $previa.addClass("d-none"); $ok.prop("disabled", true);
            leer("NivelesAsync").done(function (f) { opciones($niv, f || [], "Niv_Id", function (x) { return x.Niv_Descripcion; }, "Elija el nivel"); });
            leer("TitulosAsync").done(function (f) {
                opciones($tit, (f || []).filter(function (t) { return t.Bti_Tipo === "texto"; }), "Bti_Id",
                         function (t) { return t.Bti_Titulo + " (" + t.Disponibles + " en el estante)"; }, "Elija el libro");
            });
            $("#bib-modal-seccion").modal("show");
        });
        $niv.on("change", function () {
            $sec.prop("disabled", true).html('<option value="">Elija primero el grado</option>');
            if (!$niv.val()) { $gra.prop("disabled", true).html('<option value="">Elija primero el nivel</option>'); previa(); return; }
            leer("GradosAsync", { nivId: $niv.val() }).done(function (f) {
                opciones($gra, f || [], "Cun_Id", function (x) { return x.Cun_Descripcion; }, "Elija el grado");
                $gra.prop("disabled", false);
            });
            previa();
        });
        $gra.on("change", function () {
            if (!$gra.val()) { $sec.prop("disabled", true).html('<option value="">Elija primero el grado</option>'); previa(); return; }
            leer("SeccionesAsync", { cunId: $gra.val() }).done(function (f) {
                opciones($sec, f || [], "Sea_Id", function (x) { return x.Sea_Nombre + " (" + x.Alumnos + " alumnos)"; }, "Elija la sección");
                $sec.prop("disabled", false);
            });
            previa();
        });
        $sec.on("change", previa);
        $tit.on("change", previa);
        $("#bib-form-seccion").on("submit", function (e) {
            e.preventDefault();
            ocupado($ok, true);
            enviar("PrestarSeccionAsync", { Sea_Id: +$sec.val(), Bti_Id: +$tit.val() }).then(function (r) {
                ocupado($ok, false);
                avisar(r.Ok, r.Ok ? "Se prestaron " + r.Cantidad + " ejemplar(es) hasta el " + fecha(r.Fecha) + "." + (r.Detalle ? " " + r.Detalle : "") : r.Mensaje);
                if (r.Ok) { $("#bib-modal-seccion").modal("hide"); recargarTablas(); } else previa();
            });
        });
    }

    /* ───────────────────────────── Cola de reservas ───────────────────────────── */

    function iniciarReservas() {
        var HOY = String($app.data("hoy"));
        var titulos = [], buscador = null;

        function cargar() {
            leer("ColaAsync").done(function (filas) {
                filas = filas || [];
                var ap = filas.filter(function (r) { return r.Bre_Estado === "apartado"; });
                var es = filas.filter(function (r) { return r.Bre_Estado === "espera"; });
                $("#bib-apartados").html(ap.length ? ap.map(function (r) {
                    var hasta = (r.ApartadoHasta || "").substring(0, 10);
                    return "<tr><td>" + esc(r.Bti_Titulo) + "</td><td>" + lectorHtml(r.Lector, r.LectorDetalle, r.TipoLector) + '</td><td class="bib-codigo">' + esc(r.Bej_Codigo || "—") +
                        "</td><td>" + fecha(r.ApartadoHasta) + (hasta === HOY ? ' <span class="badge badge-warning">Vence hoy</span>' : "") +
                        '</td><td class="text-right text-nowrap"><button type="button" class="btn btn-sm btn-primary mr-1 bib-r-entregar" data-id="' + r.Bre_Id + '">Entregar</button>' +
                        '<button type="button" class="btn btn-sm btn-outline-danger bib-r-quitar" data-id="' + r.Bre_Id + '">Quitar</button></td></tr>';
                }).join("") : '<tr><td colspan="5" class="text-muted">No hay libros apartados.</td></tr>');
                $("#bib-espera").html(es.length ? es.map(function (r) {
                    return '<tr><td><span class="badge badge-primary">' + r.Posicion + "</span></td><td>" + esc(r.Bti_Titulo) + "</td><td>" + lectorHtml(r.Lector, r.LectorDetalle, r.TipoLector) +
                        "</td><td>" + fecha(r.FechaReserva) + "</td><td>" + (r.ProximaDevolucion ? fecha(r.ProximaDevolucion) : '<span class="text-muted">—</span>') +
                        '</td><td class="text-right"><button type="button" class="btn btn-sm btn-outline-danger bib-r-quitar" data-id="' + r.Bre_Id + '">Quitar</button></td></tr>';
                }).join("") : '<tr><td colspan="6" class="text-muted">Nadie está esperando un libro.</td></tr>');
                $app.data("filas", filas);
            }).fail(function () { avisar(false, "No se pudo cargar la cola."); });
        }
        function fila(id) { return ($app.data("filas") || []).filter(function (r) { return r.Bre_Id === id; })[0]; }

        $app.on("click", ".bib-r-entregar", function () {
            var r = fila(+$(this).data("id")), $b = $(this);
            ocupado($b, true);
            enviar("PrestarAsync", $.extend({ Bej_Id: r.Bej_Id }, lectorDatos(r.TipoLector, r.LectorId))).then(function (x) {
                ocupado($b, false);
                avisar(x.Ok, x.Ok ? "Se entregó «" + r.Bti_Titulo + "» a " + r.Lector + ". Devolver el " + fecha(x.Fecha) + "." : x.Mensaje);
                if (x.Ok) cargar();
            });
        });
        $app.on("click", ".bib-r-quitar", function () {
            var r = fila(+$(this).data("id"));
            confirmar("¿Quitar a " + r.Lector + " de la cola de «" + r.Bti_Titulo + "»?" + (r.Bre_Estado === "apartado" ? " El ejemplar pasa al siguiente." : ""), "Quitar").then(function (si) {
                if (!si) return;
                enviar("ReservaCancelarAsync", { Id: r.Bre_Id }).then(function (x) {
                    avisar(x.Ok, x.Ok ? "Se quitó de la cola." : x.Mensaje);
                    if (x.Ok) cargar();
                });
            });
        });

        var $tit = $("#bib-c-titulo");
        function ayuda() {
            var t = titulos.filter(function (x) { return x.Bti_Id === +$tit.val(); })[0];
            $("#bib-c-ayuda").text(t ? t.Disponibles + " en el estante · " + t.Prestados + " prestado(s) · " + t.EnEspera + " en la cola" +
                (t.Disponibles > 0 ? ". Hay ejemplares libres: se apartará de una vez." : "") : "");
        }
        $tit.on("change", ayuda);
        $("#bib-agregar-cola").on("click", function () {
            leer("TitulosAsync").done(function (f) {
                titulos = (f || []).filter(function (t) { return t.Ejemplares > 0; });
                $tit.html('<option value="">Elija el libro</option>' + titulos.map(function (t) { return '<option value="' + t.Bti_Id + '">' + esc(t.Bti_Titulo) + "</option>"; }).join(""));
                ayuda();
            });
            if (buscador) buscador.limpiar();
            buscador = buscadorLectores($("#bib-c-buscar"), $("#bib-c-lectores"), "Agregar a la cola", function (l, $b) {
                if (!$tit.val()) { avisar(false, "Elija primero el libro."); $tit.focus(); return; }
                ocupado($b, true);
                enviar("ReservarAsync", $.extend({ Bti_Id: +$tit.val() }, lectorDatos(l.Tipo, l.Id))).then(function (r) {
                    ocupado($b, false);
                    if (!r.Ok) { avisar(false, r.Mensaje); return; }
                    avisar(true, r.Estado === "apartado"
                        ? "Hay un ejemplar libre (" + r.Detalle + "): quedó apartado para " + l.Nombre + " hasta el " + fecha(r.Fecha) + "."
                        : l.Nombre + " quedó en el lugar " + r.Cantidad + " de la cola.");
                    $("#bib-modal-cola").modal("hide");
                    cargar();
                });
            });
            $("#bib-modal-cola").modal("show");
        });

        cargar();
    }

    /* ───────────────────────────── Reglas ───────────────────────────── */

    function iniciarReglas() {
        $("#bib-form-reglas").on("submit", function (e) {
            e.preventDefault();
            var $f = $(this), $b = $f.find("[type=submit]"), datos = {}, malo = null;
            $f.find("input[name]").each(function () {
                var $i = $(this), v = $.trim($i.val()), n = $i.attr("name");
                $i.removeClass("is-invalid");
                if (n === "TopeMulta" && v === "") { datos[n] = null; return; }
                var num = Number(v), min = Number($i.attr("min")), max = $i.attr("max") ? Number($i.attr("max")) : Infinity;
                if (v === "" || isNaN(num) || num < min || num > max) { $i.addClass("is-invalid"); malo = malo || $i; return; }
                datos[n] = num;
            });
            if (malo) { avisar(false, "Revise los valores marcados."); malo.focus(); return; }
            ocupado($b, true);
            enviar("ReglasGuardarAsync", datos).then(function (r) {
                ocupado($b, false);
                avisar(r.Ok, r.Ok ? "Se guardaron las reglas de préstamo." : r.Mensaje);
            });
        });
    }

    if (PAGINA === "catalogo") iniciarCatalogo();
    else if (PAGINA === "mostrador") iniciarMostrador();
    else if (PAGINA === "reservas") iniciarReservas();
    else if (PAGINA === "reglas") iniciarReglas();
})(jQuery);
