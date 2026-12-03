/* Elementos fijos del horario (recreo, almuerzo, formación, acto cívico).
   Vive en "Horario semanal", pestaña "Recreos y actos fijos". Ver: quien ve la pantalla;
   crear/cambiar/quitar: permiso "Editar elementos del horario" (window.ELH_PUEDE_EDITAR).
   Cascada estricta Nivel > Grado > Modalidad > Sección: cada lista pide sus opciones filtradas por el padre. */
(function () {
    "use strict";

    var URL = "/ElementosHorario/";
    var PUEDE = !!window.ELH_PUEDE_EDITAR;
    var lista = [];
    var anios = [];
    var editando = null;

    function esc(s) {
        return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }
    function avisar(tipo, texto) { if (window.toastr) window.toastr[tipo](texto); else window.alert(texto); }
    function datos(r) { return (r && r.data) ? r.data : (Array.isArray(r) ? r : []); }
    function enviar(accion, cuerpo) {
        return $.ajax({
            url: URL + accion, type: "POST", contentType: "application/json; charset=utf-8",
            data: JSON.stringify(cuerpo), headers: { RequestVerificationToken: token() }, dataType: "json"
        });
    }

    var PREDEFINIDOS = {
        recreo: ["warning", "bi-cup-hot"], almuerzo: ["success", "bi-egg-fried"], formacion: ["info", "bi-flag"],
        acto: ["primary", "bi-megaphone"], otro: ["dark", "bi-star"]
    };
    var TIPOS = { recreo: "Recreo", almuerzo: "Almuerzo", formacion: "Formación", acto: "Acto cívico", otro: "Otro" };

    /* ───────────── lista ───────────── */
    function anioElegido() { return parseInt($("#elh-anio").val(), 10) || 0; }

    function opciones(params) {
        return $.getJSON(URL + "OpcionesAsync", params).then(datos);
    }
    function llenar($sel, items, vacio) {
        var h = vacio != null ? '<option value="">' + esc(vacio) + "</option>" : "";
        items.forEach(function (o) { h += '<option value="' + o.Id + '">' + esc(o.Texto) + "</option>"; });
        $sel.html(h);
    }

    function cargarAnios() {
        return opciones({ nivel: "anio" }).then(function (items) {
            anios = items;
            llenar($("#elh-anio"), items);
            var marcado = items.filter(function (o) { return o.Marca; })[0] || items[0];
            if (marcado) $("#elh-anio").val(marcado.Id);
            llenar($("#elh-anio-modal"), items);
        });
    }

    function cargarLista() {
        var id = anioElegido();
        if (!id) { lista = []; pintar(); return; }
        $.getJSON(URL + "ListAsync", { aniId: id }).done(function (r) { lista = datos(r); pintar(); })
            .fail(function () { lista = []; pintar(); });
    }

    function pintar() {
        var $c = $("#elh-cuerpo").empty();
        $("#elh-vacio").prop("hidden", lista.length > 0);
        var cerrado = (anios.filter(function (a) { return a.Id === anioElegido(); })[0] || { Texto: "" }).Texto.indexOf("cerrado") >= 0;
        lista.forEach(function (e) {
            var acciones = "";
            if (PUEDE && !cerrado) {
                acciones = '<button type="button" class="btn btn-sm btn-outline-primary mr-1 elh-editar" data-id="' + e.Hel_Id + '" aria-label="Cambiar ' + esc(e.Hel_Nombre) + '"><i class="bi bi-pencil"></i></button>' +
                           '<button type="button" class="btn btn-sm btn-outline-danger elh-quitar" data-id="' + e.Hel_Id + '" aria-label="Quitar ' + esc(e.Hel_Nombre) + '"><i class="bi bi-trash"></i></button>';
            }
            var choque = e.ClasesEnChoque > 0
                ? '<span class="d-block small text-warning"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ' + e.ClasesEnChoque + (e.ClasesEnChoque === 1 ? " clase se cruza" : " clases se cruzan") + "</span>" : "";
            $c.append(
                "<tr>" +
                '<td><span class="badge badge-' + esc(e.Hel_Color) + ' mr-2"><i class="bi ' + esc(e.Hel_Icono) + '" aria-hidden="true"></i></span><strong>' + esc(e.Hel_Nombre) + "</strong>" +
                '<span class="d-block small text-muted">' + esc(TIPOS[e.Hel_Tipo] || e.Hel_Tipo) + "</span></td>" +
                "<td>" + esc(e.DiasTexto) + "</td>" +
                '<td class="text-nowrap">' + esc(e.Hel_HoraInicio) + " – " + esc(e.Hel_HoraFin) + "</td>" +
                "<td>" + esc(e.AlcanceTexto) + '<span class="d-block small text-muted">' + esc(e.TurnoTexto) + "</span>" + choque + "</td>" +
                "<td>" + (e.Hel_Activo ? '<span class="badge badge-success">Activo</span>' : '<span class="badge badge-secondary">Apagado</span>') + "</td>" +
                '<td class="text-right text-nowrap">' + acciones + "</td></tr>");
        });
    }

    /* ───────────── cascada ───────────── */
    function limpiar($sel, texto) { $sel.html('<option value="">' + esc(texto) + "</option>").prop("disabled", true); }

    function cargarNiveles() {
        var ani = parseInt($("#elh-anio-modal").val(), 10) || 0;
        limpiar($("#elh-grado"), "Elija el nivel"); limpiar($("#elh-modalidad"), "Elija el grado"); limpiar($("#elh-seccion"), "Elija la modalidad");
        if (!ani) { llenar($("#elh-nivel"), [], "Elija el año"); return $.Deferred().resolve().promise(); }
        return opciones({ nivel: "nivel", aniId: ani }).then(function (items) { llenar($("#elh-nivel"), items, "Elija el nivel"); });
    }
    function cargarGrados() {
        var ani = parseInt($("#elh-anio-modal").val(), 10), niv = parseInt($("#elh-nivel").val(), 10);
        limpiar($("#elh-grado"), "Elija el nivel"); limpiar($("#elh-modalidad"), "Elija el grado"); limpiar($("#elh-seccion"), "Elija la modalidad");
        if (!niv) return $.Deferred().resolve().promise();
        return opciones({ nivel: "grado", aniId: ani, nivId: niv }).then(function (items) {
            llenar($("#elh-grado"), items, "Elija el grado"); $("#elh-grado").prop("disabled", false);
        });
    }
    function cargarModalidades() {
        var ani = parseInt($("#elh-anio-modal").val(), 10), niv = parseInt($("#elh-nivel").val(), 10), cun = parseInt($("#elh-grado").val(), 10);
        limpiar($("#elh-modalidad"), "Elija el grado"); limpiar($("#elh-seccion"), "Elija la modalidad");
        if (!cun) return $.Deferred().resolve().promise();
        return opciones({ nivel: "modalidad", aniId: ani, nivId: niv, cunId: cun }).then(function (items) {
            llenar($("#elh-modalidad"), items, "Elija la modalidad"); $("#elh-modalidad").prop("disabled", false);
        });
    }
    function cargarSecciones() {
        var ani = parseInt($("#elh-anio-modal").val(), 10), niv = parseInt($("#elh-nivel").val(), 10),
            cun = parseInt($("#elh-grado").val(), 10), mda = parseInt($("#elh-modalidad").val(), 10);
        limpiar($("#elh-seccion"), "Elija la modalidad");
        if (!mda) return $.Deferred().resolve().promise();
        return opciones({ nivel: "seccion", aniId: ani, nivId: niv, cunId: cun, mdaId: mda }).then(function (items) {
            llenar($("#elh-seccion"), items, "Elija la sección"); $("#elh-seccion").prop("disabled", false);
        });
    }

    function verAlcance() {
        var a = $("#elh-alcance").val();
        $("#elh-cascada").prop("hidden", a === "colegio");
        $("#elh-g-grado, #elh-g-modalidad, #elh-g-seccion").prop("hidden", a !== "seccion");
        $("#elh-g-turno").prop("hidden", a === "seccion");
    }

    /* ───────────── formulario ───────────── */
    function error(texto) { var $p = $("#elh-error"); if (!texto) { $p.prop("hidden", true).text(""); } else { $p.text(texto).prop("hidden", false); } }

    function abrir(e) {
        editando = e || null;
        error("");
        ocultarClases();
        $("#elh-modal-titulo").text(e ? "Cambiar elemento del horario" : "Nuevo elemento del horario");
        $("#elh-nombre").val(e ? e.Hel_Nombre : "");
        $("#elh-tipo").val(e ? e.Hel_Tipo : "recreo");
        $("#elh-anio-modal").val(e ? e.Ani_Id : anioElegido()).prop("disabled", !!e);
        var dias = e ? e.Hel_Dias.split(",") : ["1", "2", "3", "4", "5"];
        $(".elh-dia").each(function () { $(this).prop("checked", dias.indexOf(this.value) >= 0); });
        $("#elh-inicio").val(e ? e.Hel_HoraInicio : "09:00");
        $("#elh-fin").val(e ? e.Hel_HoraFin : "09:40");
        var pre = PREDEFINIDOS[e ? e.Hel_Tipo : "recreo"];
        $("#elh-color").val(e ? e.Hel_Color : pre[0]);
        $("#elh-icono").val(e ? e.Hel_Icono : pre[1]);
        $("#elh-alcance").val(e ? e.Hel_Alcance : "colegio");
        $("#elh-activo").prop("checked", e ? e.Hel_Activo : true);
        verAlcance();
        $("#elh-turno").val(e && e.Mda_Id ? String(e.Mda_Id) : "");
        cargarNiveles().then(function () {
            if (!e || e.Hel_Alcance === "colegio") return;
            if (e.Hel_Alcance === "nivel") { $("#elh-nivel").val(String(e.Niv_Id)); return; }
            // Sección: se vuelve a recorrer la cascada hasta ella.
            return resolverSeccion(e);
        });
        $("#elh-modal").modal("show");
    }

    // Busca nivel, grado y modalidad de la sección guardada probando cada rama de la cascada.
    function resolverSeccion(e) {
        var d = $.Deferred();
        opciones({ nivel: "nivel", aniId: e.Ani_Id }).then(function (niveles) {
            var i = 0;
            (function probarNivel() {
                if (i >= niveles.length) { d.resolve(); return; }
                var niv = niveles[i++].Id;
                opciones({ nivel: "grado", aniId: e.Ani_Id, nivId: niv }).then(function (grados) {
                    var g = 0;
                    (function probarGrado() {
                        if (g >= grados.length) { probarNivel(); return; }
                        var cun = grados[g++].Id;
                        opciones({ nivel: "modalidad", aniId: e.Ani_Id, nivId: niv, cunId: cun }).then(function (mods) {
                            var m = 0;
                            (function probarMod() {
                                if (m >= mods.length) { probarGrado(); return; }
                                var mda = mods[m++].Id;
                                opciones({ nivel: "seccion", aniId: e.Ani_Id, nivId: niv, cunId: cun, mdaId: mda }).then(function (secs) {
                                    if (secs.some(function (s) { return s.Id === e.Sea_Id; })) {
                                        $("#elh-nivel").val(String(niv));
                                        cargarGrados().then(function () { $("#elh-grado").val(String(cun)); return cargarModalidades(); })
                                            .then(function () { $("#elh-modalidad").val(String(mda)); return cargarSecciones(); })
                                            .then(function () { $("#elh-seccion").val(String(e.Sea_Id)); d.resolve(); });
                                    } else { probarMod(); }
                                });
                            })();
                        });
                    })();
                });
            })();
        });
        return d.promise();
    }

    function guardar() {
        error("");
        var alcance = $("#elh-alcance").val();
        var dias = $(".elh-dia:checked").map(function () { return this.value; }).get().join(",");
        var cuerpo = {
            Hel_Id: editando ? editando.Hel_Id : null,
            Ani_Id: parseInt($("#elh-anio-modal").val(), 10) || 0,
            Hel_Nombre: $.trim($("#elh-nombre").val()),
            Hel_Tipo: $("#elh-tipo").val(),
            Hel_Dias: dias,
            Hel_HoraInicio: $("#elh-inicio").val(),
            Hel_HoraFin: $("#elh-fin").val(),
            Hel_Alcance: alcance,
            Niv_Id: alcance === "nivel" ? (parseInt($("#elh-nivel").val(), 10) || null) : null,
            Sea_Id: alcance === "seccion" ? (parseInt($("#elh-seccion").val(), 10) || null) : null,
            Mda_Id: alcance !== "seccion" ? (parseInt($("#elh-turno").val(), 10) || null) : null,
            Hel_Color: $("#elh-color").val(),
            Hel_Icono: $("#elh-icono").val(),
            Hel_Activo: $("#elh-activo").is(":checked")
        };
        if (!cuerpo.Hel_Nombre) { error("Escriba el nombre (por ejemplo: Recreo)."); return; }
        if (!dias) { error("Elija al menos un día de la semana."); return; }
        if (!cuerpo.Hel_HoraInicio || !cuerpo.Hel_HoraFin) { error("Indique la hora de inicio y la de fin."); return; }
        if (cuerpo.Hel_HoraFin <= cuerpo.Hel_HoraInicio) { error("La hora de fin debe ser después de la de inicio."); return; }
        if (alcance === "nivel" && !cuerpo.Niv_Id) { error("Elija el nivel."); return; }
        if (alcance === "seccion" && !cuerpo.Sea_Id) { error("Elija nivel, grado, modalidad y sección."); return; }

        // Primera pulsación: se revisan las clases que quedarían encima. Si hay, se muestran y el botón pasa a
        // «Guardar igual» (confirmación explícita). Un cambio en el formulario vuelve a pedir la revisión.
        var $b = $("#elh-guardar").prop("disabled", true);
        if (confirmado || !cuerpo.Hel_Activo) { enviarGuardado(cuerpo, $b, confirmado); return; }
        enviar("AfectadasAsync", cuerpo).done(function (r) {
            var filas = datos(r);
            if (r && r.success === false) { error(r.message || "No se pudo revisar el horario."); $b.prop("disabled", false); return; }
            if (!filas.length) { enviarGuardado(cuerpo, $b, false); return; }
            mostrarClases(filas);
            $b.prop("disabled", false);
        }).fail(function () { error("No se pudo conectar con el servidor. Intente de nuevo."); $b.prop("disabled", false); });
    }

    var confirmado = false;
    function ocultarClases() {
        confirmado = false;
        $("#elh-clases").prop("hidden", true);
        $("#elh-guardar").text("Guardar");
    }
    function mostrarClases(filas) {
        var total = filas[0].Total || filas.length;
        $("#elh-clases-titulo").text(total === 1 ? "Queda 1 clase encima de este elemento." : "Quedan " + total + " clases encima de este elemento.");
        $("#elh-clases-cuerpo").html(filas.map(function (c) {
            return "<tr><td>" + esc(c.Dia) + " " + esc(c.HoraInicio) + "–" + esc(c.HoraFin) + "</td><td>" + esc(c.Grado) + " " + esc(c.Seccion) +
                "</td><td>" + esc(c.Materia) + "</td><td>" + esc(c.Docente) + "</td></tr>";
        }).join(""));
        $("#elh-clases-mas").prop("hidden", total <= filas.length).text("Se muestran las primeras " + filas.length + " de " + total + ".");
        $("#elh-clases").prop("hidden", false);
        $("#elh-guardar").text("Guardar igual");
        confirmado = true;
    }

    function enviarGuardado(cuerpo, $b, confirmar) {
        cuerpo.ConfirmarClases = !!confirmar;
        enviar("GuardarAsync", cuerpo).done(function (r) {
            if (!r || !r.success) { error((r && r.message) || "No se pudo guardar."); return; }
            $("#elh-modal").modal("hide");
            avisar("success", r.message);
            if (r.choques > 0) avisar("warning", r.choques + (r.choques === 1 ? " clase ya existente se cruza" : " clases ya existentes se cruzan") + " con este elemento. Muévalas a otra hora.");
            $("#elh-anio").val(cuerpo.Ani_Id);
            cargarLista();
        }).fail(function () { error("No se pudo conectar con el servidor. Intente de nuevo."); })
          .always(function () { $b.prop("disabled", false); });
    }

    function buscar(id) { return lista.filter(function (e) { return e.Hel_Id === id; })[0]; }

    $(function () {
        if (!$("#elh-cuerpo").length) return;
        cargarAnios().then(cargarLista);
        $("#elh-anio").on("change", cargarLista);
        if (!PUEDE) return;

        opciones({ nivel: "turno" }).then(function (items) { llenar($("#elh-turno"), items, "Todos los turnos"); });

        $("#elh-modal").on("input change", "input, select", function () { if (confirmado) ocultarClases(); });
        $("#elh-nuevo").on("click", function () { abrir(null); });
        $("#elh-cuerpo").on("click", ".elh-editar", function () { var e = buscar($(this).data("id")); if (e) abrir(e); });
        $("#elh-cuerpo").on("click", ".elh-quitar", function () {
            var e = buscar($(this).data("id")); if (!e) return;
            $("#elh-borrar-nombre").text(e.Hel_Nombre); $("#elh-borrar-ok").data("id", e.Hel_Id); $("#elh-borrar").modal("show");
        });
        $("#elh-borrar-ok").on("click", function () {
            var $b = $(this).prop("disabled", true);
            enviar("EliminarAsync", { Hel_Id: $b.data("id") }).done(function (r) {
                $("#elh-borrar").modal("hide");
                if (r && r.success) { avisar("success", r.message); cargarLista(); } else avisar("error", (r && r.message) || "No se pudo quitar.");
            }).fail(function () { avisar("error", "No se pudo conectar con el servidor."); }).always(function () { $b.prop("disabled", false); });
        });

        $("#elh-tipo").on("change", function () {
            var p = PREDEFINIDOS[this.value]; if (!p || editando) return;
            $("#elh-color").val(p[0]); $("#elh-icono").val(p[1]);
        });
        $("#elh-alcance").on("change", verAlcance);
        $("#elh-anio-modal").on("change", cargarNiveles);
        $("#elh-nivel").on("change", cargarGrados);
        $("#elh-grado").on("change", cargarModalidades);
        $("#elh-modalidad").on("change", cargarSecciones);
        $("#elh-guardar").on("click", guardar);
    });
})();
