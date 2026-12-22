/* Plan de clases por grupo: crear/editar semanas, copiar a otra sección o año (con vista previa) e imprimir. */
(function ($) {
    "use strict";
    var $app = $("#pl-app");
    if (!$app.length) return;
    var U = { grupos: $app.data("url-grupos"), grupo: $app.data("url-grupo"), guardar: $app.data("url-guardar"), quitar: $app.data("url-quitar"),
              destinos: $app.data("url-destinos"), copiar: $app.data("url-copiar"), imprimir: $app.data("url-imprimir"), temas: $app.data("url-temas") };
    var VER_TODOS = String($app.data("ver-todos")) === "1";
    var grupos = [], anio = null, grupo = null, planes = [], horId = 0;

    function esc(t) { return $("<div>").text(t == null ? "" : String(t)).html(); }
    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }
    function enviar(url, datos) {
        return $.ajax({ url: url, type: "POST", contentType: "application/json; charset=utf-8", data: JSON.stringify(datos),
                        headers: { RequestVerificationToken: token() }, dataType: "json" });
    }
    function avisar(t, x) { if (window.toastr) window.toastr[t](x); else window.alert(x); }
    function err(xhr) { try { var j = JSON.parse(xhr.responseText); if (j && j.message) return j.message; } catch (e) { } return "No se pudo completar la acción. Intente de nuevo."; }
    function mostrar($p, t) { if (!t) $p.attr("hidden", true).text(""); else $p.text(t).removeAttr("hidden"); }
    function textoGrupo(g) { return g.Materia + " · " + g.Grado + " " + g.Seccion + (VER_TODOS && g.Docente ? " — " + g.Docente : ""); }

    function cargarGrupos(a) {
        return $.getJSON(U.grupos + (a ? "?anio=" + a : "")).done(function (r) {
            r = r || {}; anio = r.Anio || a; grupos = r.Grupos || [];
            var anios = (r.Anios || []).map(function (x) { return x.Anio; });
            if (anios.indexOf(anio) < 0) anios.unshift(anio);
            $("#pl-anio").html(anios.map(function (x) { return '<option value="' + x + '"' + (x === anio ? " selected" : "") + ">" + x + "</option>"; }).join(""));
            $("#pl-grupo").html('<option value="">-- Elija el grupo --</option>' + grupos.map(function (g) {
                return '<option value="' + g.Hor_Id + '">' + esc(textoGrupo(g)) + "</option>"; }).join(""));
        });
    }

    function pintar() {
        var $c = $("#pl-cuerpo");
        $("#pl-total").text(planes.length);
        if (!horId) { $c.html('<tr><td colspan="6" class="text-center text-muted py-4">Elija un grupo para ver su plan.</td></tr>'); return; }
        if (!planes.length) { $c.html('<tr><td colspan="6" class="text-center text-muted py-4">Este grupo todavía no tiene plan. Use «Nuevo tema» o «Copiar plan» desde otra sección.</td></tr>'); return; }
        $c.html(planes.map(function (p) {
            return '<tr data-id="' + p.Pla_Id + '"><td>' + p.Pla_Semana + "</td><td>" + esc(p.Pla_Tema) + "</td>" +
                '<td class="text-truncate" style="max-width:220px" title="' + esc(p.Pla_Objetivos || "") + '">' + esc(p.Pla_Objetivos || "—") + "</td>" +
                "<td>" + esc(p.Pla_Recursos || "—") + "</td>" +
                "<td>" + (p.Pla_Estado === "Impartido" ? '<span class="badge badge-success">Impartido</span>' : '<span class="badge badge-warning">Pendiente</span>') + "</td>" +
                '<td><button class="btn btn-sm btn-outline-primary mr-1" data-editar="' + p.Pla_Id + '"><i class="bi bi-pencil"></i></button>' +
                '<button class="btn btn-sm btn-outline-danger" data-quitar="' + p.Pla_Id + '"><i class="bi bi-trash"></i></button></td></tr>';
        }).join(""));
    }

    function cargarPlan() {
        horId = parseInt($("#pl-grupo").val(), 10) || 0;
        $("#pl-nuevo, #pl-copiar, #pl-imprimir").prop("disabled", !horId);
        if (!horId) { planes = []; pintar(); return; }
        $.getJSON(U.grupo, { horId: horId }).done(function (r) {
            if (!r.success) { avisar("error", r.message); return; }
            grupo = r.grupo; planes = r.planes || []; pintar();
        }).fail(function (x) { avisar("error", err(x)); });
    }
    $("#pl-anio").on("change", function () { cargarGrupos(parseInt(this.value, 10)).done(function () { cargarPlan(); }); });
    $("#pl-grupo").on("change", cargarPlan);
    $("#pl-imprimir").on("click", function () { window.open(U.imprimir + "?horId=" + horId, "_blank"); });

    // ── Crear / editar ──
    function abrir(p) {
        $("#pl-form")[0].reset(); mostrar($("#pl-error"), null);
        $("#pl-id").val(p ? p.Pla_Id : 0);
        $("#pl-modal-titulo").text(p ? "Editar tema" : "Nuevo tema");
        $("#pl-estado-caja").prop("hidden", !p);
        if (p) { $("#pl-semana").val(p.Pla_Semana); $("#pl-tema").val(p.Pla_Tema); $("#pl-objetivos").val(p.Pla_Objetivos || ""); $("#pl-recursos").val(p.Pla_Recursos || ""); $("#pl-estado").val(p.Pla_Estado); }
        else { var max = planes.reduce(function (m, x) { return Math.max(m, x.Pla_Semana); }, 0); $("#pl-semana").val(Math.min(max + 1, 60)); }
        $("#pl-sug-caja").prop("hidden", true);
        $("#pl-modal").modal("show"); sugerencias();
    }
    var sugs = [];
    function sugerencias() {
        var s = parseInt($("#pl-semana").val(), 10);
        if (!horId || !(s >= 1 && s <= 30)) { $("#pl-sug-caja").prop("hidden", true); return; }
        $.getJSON(U.temas, { horId: horId, semana: s }).done(function (r) {
            sugs = (r && r.data) || [];
            $("#pl-sug").html('<option value="">-- Usar un tema del temario --</option>' + sugs.map(function (t, i) { return '<option value="' + i + '">' + esc(t.Tet_Titulo) + "</option>"; }).join(""));
            $("#pl-sug-caja").prop("hidden", sugs.length === 0);
        });
    }
    $("#pl-semana").on("change", sugerencias);
    $("#pl-sug").on("change", function () {
        var t = sugs[parseInt(this.value, 10)]; if (!t) return;
        $("#pl-tema").val(t.Tet_Titulo || ""); $("#pl-objetivos").val(t.Tet_Objetivos || ""); $("#pl-recursos").val(t.Tet_Recursos || "");
    });
    $("#pl-nuevo").on("click", function () { abrir(null); });
    $("#pl-cuerpo").on("click", "[data-editar]", function () {
        var id = +$(this).data("editar"); abrir(planes.filter(function (p) { return p.Pla_Id === id; })[0]);
    });
    $("#pl-cuerpo").on("click", "[data-quitar]", function () {
        if (!window.confirm("¿Quitar este tema del plan?")) return;
        enviar(U.quitar, { Pla_Id: +$(this).data("quitar") }).done(function (r) { avisar(r.success ? "success" : "error", r.message); if (r.success) cargarPlan(); })
            .fail(function (x) { avisar("error", err(x)); });
    });
    $("#pl-form").on("submit", function (e) {
        e.preventDefault(); mostrar($("#pl-error"), null);
        var d = { Pla_Id: parseInt($("#pl-id").val(), 10) || 0, Hor_Id: horId, Pla_Semana: parseInt($("#pl-semana").val(), 10), Pla_Tema: $.trim($("#pl-tema").val()),
                  Pla_Objetivos: $.trim($("#pl-objetivos").val()), Pla_Recursos: $.trim($("#pl-recursos").val()), Pla_Estado: $("#pl-estado").val() || "Pendiente" };
        if (!(d.Pla_Semana >= 1 && d.Pla_Semana <= 60)) return mostrar($("#pl-error"), "La semana debe ir de 1 a 60.");
        if (!d.Pla_Tema) return mostrar($("#pl-error"), "Escriba el tema de la semana.");
        enviar(U.guardar, d).done(function (r) {
            if (!r.success) return mostrar($("#pl-error"), r.message);
            $("#pl-modal").modal("hide"); avisar("success", r.message); cargarPlan();
        }).fail(function (x) { mostrar($("#pl-error"), err(x)); });
    });

    // ── Copiar ──
    var destinos = [];
    $("#pl-copiar").on("click", function () {
        mostrar($("#cp-error"), null); $("#cp-paso1").prop("hidden", false); $("#cp-paso2").prop("hidden", true);
        $("#cp-atras, #cp-confirmar").prop("hidden", true); $("#cp-previa").prop("hidden", false);
        $("#cp-reemplazar").prop("checked", false);
        $("#cp-semanas").html(planes.length ? planes.map(function (p) {
            return '<div class="custom-control custom-checkbox custom-control-inline"><input type="checkbox" class="custom-control-input cp-sem" id="cs-' + p.Pla_Semana + '-' + p.Pla_Id + '" value="' + p.Pla_Semana + '" checked>' +
                '<label class="custom-control-label" for="cs-' + p.Pla_Semana + '-' + p.Pla_Id + '">Sem. ' + p.Pla_Semana + "</label></div>"; }).join("")
            : '<span class="text-muted small">Este plan no tiene semanas para copiar.</span>');
        $("#cp-destinos").html('<div class="p-3 text-muted small">Buscando grupos…</div>');
        $("#cp-modal").modal("show");
        $.getJSON(U.destinos, { horId: horId }).done(function (r) {
            destinos = Array.isArray(r) ? r : [];
            if (!destinos.length) { $("#cp-destinos").html('<div class="p-3 text-muted small">No hay otros grupos de esta materia' + (VER_TODOS ? "" : " entre sus clases") + '. Cuando el horario del año siguiente exista, podrá copiar el plan aquí.</div>'); return; }
            $("#cp-destinos").html(destinos.map(function (d) {
                return '<div class="custom-control custom-checkbox pl-5 pr-4 py-2 border-bottom"><input type="checkbox" class="custom-control-input cp-dest" id="cd-' + d.Hor_Id + '" value="' + d.Hor_Id + '">' +
                    '<label class="custom-control-label w-100" for="cd-' + d.Hor_Id + '">' + esc(d.Grado + " " + d.Seccion) + " · " + d.Anio +
                    (d.AnioSiguiente ? ' <span class="badge badge-info">Año siguiente</span>' : "") + (d.MismoGrado ? ' <span class="badge outline-badge-primary">Mismo grado</span>' : "") +
                    (d.PlanesActuales > 0 ? ' <span class="badge badge-warning">ya tiene ' + d.PlanesActuales + " semanas</span>" : "") +
                    (VER_TODOS && d.Docente ? ' <span class="text-muted small">— ' + esc(d.Docente) + "</span>" : "") + "</label></div>"; }).join(""));
        });
    });
    function cuerpoCopia(confirmar) {
        return { Hor_Id: horId, Destinos: $(".cp-dest:checked").map(function () { return +this.value; }).get(),
                 Semanas: $(".cp-sem:checked").map(function () { return +this.value; }).get(), Reemplazar: $("#cp-reemplazar").is(":checked"), Confirmar: confirmar };
    }
    $("#cp-previa").on("click", function () {
        mostrar($("#cp-error"), null); var c = cuerpoCopia(false);
        if (!c.Destinos.length) return mostrar($("#cp-error"), "Elija a dónde copiar el plan.");
        if (!c.Semanas.length) return mostrar($("#cp-error"), "Elija al menos una semana.");
        enviar(U.copiar, c).done(function (r) {
            var v = r.vista;
            if (!r.success || !Array.isArray(v)) return mostrar($("#cp-error"), (v && v.Mensaje) || r.message || "No se pudo preparar la vista previa.");
            $("#cp-vista").html(v.map(function (d) {
                var reemp = c.Reemplazar;
                return '<div class="border rounded p-3 mb-2"><strong>' + esc(d.Grado + " " + d.Seccion) + "</strong> · " + d.Anio +
                    '<div class="small mt-1">Se copiarán <strong>' + (reemp ? d.Semanas : d.Semanas - d.Chocan) + "</strong> semana(s)" +
                    (d.Chocan ? "; " + d.Chocan + (reemp ? " se reemplazarán" : " ya tienen plan y se omitirán") : "") + ".</div>" +
                    '<div class="mt-1">' + (d.Detalle || []).map(function (s) {
                        return '<span class="badge ' + (s.Choca ? (reemp ? "badge-warning" : "badge-secondary") : "badge-success") + ' mr-1" title="' + esc(s.Tema) + '">Sem. ' + s.Semana + "</span>"; }).join("") + "</div></div>";
            }).join(""));
            $("#cp-paso1").prop("hidden", true); $("#cp-paso2").prop("hidden", false);
            $("#cp-previa").prop("hidden", true); $("#cp-atras, #cp-confirmar").prop("hidden", false);
        }).fail(function (x) { mostrar($("#cp-error"), err(x)); });
    });
    $("#cp-atras").on("click", function () { $("#cp-paso1").prop("hidden", false); $("#cp-paso2").prop("hidden", true); $("#cp-previa").prop("hidden", false); $("#cp-atras, #cp-confirmar").prop("hidden", true); });
    $("#cp-confirmar").on("click", function () {
        var $b = $(this).prop("disabled", true);
        enviar(U.copiar, cuerpoCopia(true)).done(function (r) {
            if (!r.success) { mostrar($("#cp-error"), r.message); return; }
            $("#cp-modal").modal("hide"); avisar("success", r.message);
        }).fail(function (x) { mostrar($("#cp-error"), err(x)); }).always(function () { $b.prop("disabled", false); });
    });

    cargarGrupos().always(function () { pintar(); });
})(jQuery);
