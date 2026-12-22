/* Mensajes a encargados: lista de conversaciones, mensaje nuevo con adjuntos y respuesta dentro del hilo. */
var Mensajes = (function ($) {
    "use strict";
    function esc(t) { return $("<div>").text(t == null ? "" : t).html(); }
    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }
    function dia(v) {
        var d = new Date(v);
        return isNaN(d.getTime()) ? "" : ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear() + " " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
    }
    function postJson(url, datos) {
        return $.ajax({ url: url, type: "POST", contentType: "application/json; charset=utf-8", data: JSON.stringify(datos),
            headers: { RequestVerificationToken: token() }, dataType: "json" });
    }
    /* Sube los archivos uno por uno al mensaje; devuelve los que fallaron (texto). */
    function subir(urlSubir, msgId, archivos) {
        var fallos = [];
        // jQuery 3: encadenar con promesas simples
        var p = $.Deferred().resolve();
        $.each(archivos || [], function (_, f) {
            p = p.then(function () {
                var d = new FormData(); d.append("entidad", "Mensaje"); d.append("id", msgId); d.append("archivo", f);
                var q = $.Deferred();
                $.ajax({ url: urlSubir, type: "POST", data: d, processData: false, contentType: false, dataType: "json" })
                    .done(function () { q.resolve(); })
                    .fail(function (xhr) {
                        var m = f.name; try { m += ": " + JSON.parse(xhr.responseText).message; } catch (e) { }
                        fallos.push(m); q.resolve();
                    });
                return q;
            });
        });
        return p.then(function () { return fallos; });
    }

    function lista(cfg) {
        var t = GcTabla.crear({
            elemento: "#tabla-mensajes", nombre: "mensajes", url: cfg.urlHilos, archivo: "mensajes-a-encargados", tituloPdf: "Mensajes a encargados",
            buscarEn: ["Alumno", "Msg_Asunto", "Seccion", "Resumen"], vacio: "Todavía no hay mensajes.",
            columnas: [
                { title: "Alumno", field: "Alumno", minWidth: 190,
                  formatter: function (c) { return '<a href="' + $("#tabla-mensajes").data("url-hilo") + "/" + c.getData().Msg_Id + '">' + esc(c.getValue()) + "</a>"; } },
                { title: "Sección", field: "Seccion", width: 140 },
                { title: "Asunto", field: "Msg_Asunto", minWidth: 200 },
                { title: "Respuestas", field: "Respuestas", hozAlign: "center", width: 115, sorter: "number" },
                { title: "Última actividad", field: "UltimaFecha", width: 160, formatter: function (c) { return dia(c.getValue()); } },
                { title: "Estado", field: "SinLeer", width: 170, hozAlign: "center", headerSort: false,
                  formatter: function (c) {
                      var d = c.getData();
                      if (d.SinLeer > 0) return '<span class="shadow-none badge badge-warning">' + d.SinLeer + " respuesta(s) sin leer</span>";
                      return d.LeidoPorFamilia ? '<span class="shadow-none badge badge-success">Leído por la familia</span>' : '<span class="shadow-none badge badge-info">Sin leer</span>';
                  } }
            ]
        });
        $("#men-solo-sin-leer").on("change", function () { t.tabla.setData(cfg.urlHilos + "?soloSinLeer=" + this.checked); });
    }

    function nuevo(cfg) {
        var alumnos = [];
        function pintar(q) {
            q = (q || "").toLowerCase();
            $("#men-alumno").html(alumnos.filter(function (a) { return !q || a.texto.toLowerCase().indexOf(q) >= 0; }).slice(0, 200)
                .map(function (a) { return '<option value="' + a.id + '">' + esc(a.texto) + "</option>"; }).join(""));
        }
        $.getJSON(cfg.urlAlumnos).done(function (r) { alumnos = r.data || []; pintar(""); });
        $("#men-buscar").on("input", function () { pintar($(this).val()); });
        $("#men-nuevo").on("click", function () {
            $("#men-form")[0].reset(); $("#men-error").attr("hidden", true); $("#men-form [data-error]").text(""); pintar("");
            $("#men-modal").modal("show");
        });
        $("#men-form").on("submit", function (e) {
            e.preventDefault();
            $("#men-error").attr("hidden", true); $("#men-form [data-error]").text("");
            var $b = $("#men-enviar").prop("disabled", true), archivos = $("#men-archivos")[0].files;
            postJson($("#men-form").data("url") || cfg.urlNuevo, { AluId: parseInt($("#men-alumno").val(), 10) || 0, Asunto: $("#men-asunto").val(), Contenido: $("#men-contenido").val() })
                .done(function (r) {
                    if (!r.success) {
                        var $p = r.field ? $('#men-form [data-error="' + r.field + '"]') : $();
                        if ($p.length) $p.text(r.message); else $("#men-error").text(r.message).removeAttr("hidden");
                        $b.prop("disabled", false); return;
                    }
                    subir(cfg.urlSubir, r.msgId, archivos).then(function (fallos) {
                        if (window.toastr) { toastr.success(r.message); fallos.forEach(function (f) { toastr.warning("No se adjuntó " + f); }); }
                        window.location.href = r.redirect;
                    });
                })
                .fail(function () { $("#men-error").text("No se pudo conectar. Intente de nuevo.").removeAttr("hidden"); $b.prop("disabled", false); });
        });
    }

    function hilo() {
        var $h = $("#hilo"), raiz = parseInt($h.data("raiz"), 10);
        $(".est-adjuntos").each(function () {
            var $ul = $(this);
            $.getJSON($h.data("url-lista"), { entidad: "Mensaje", id: $ul.data("msg") }).done(function (r) {
                $ul.html((r.data || []).map(function (a) {
                    return '<li class="small"><i class="bi bi-paperclip mr-1"></i><a href="' + esc(a.Url) + '">' + esc(a.Adj_Nombre) + "</a></li>";
                }).join(""));
            });
        });
        $("#hilo-form").on("submit", function (e) {
            e.preventDefault();
            $("#hilo-error").attr("hidden", true);
            var $b = $("#hilo-enviar").prop("disabled", true), archivos = $("#hilo-archivos")[0].files;
            postJson($h.data("url-responder"), { MsgId: raiz, Contenido: $("#hilo-texto").val() })
                .done(function (r) {
                    if (!r.success) { $("#hilo-error").text(r.message).removeAttr("hidden"); $b.prop("disabled", false); return; }
                    subir($h.data("url-subir"), r.msgId, archivos).then(function (fallos) {
                        if (window.toastr) { toastr.success(r.message); fallos.forEach(function (f) { toastr.warning("No se adjuntó " + f); }); }
                        window.location.reload();
                    });
                })
                .fail(function () { $("#hilo-error").text("No se pudo conectar. Intente de nuevo.").removeAttr("hidden"); $b.prop("disabled", false); });
        });
        $("#hilo-quitar").on("click", function () {
            if (!window.confirm("¿Eliminar toda la conversación?")) return;
            postJson($h.data("url-quitar"), { MsgId: raiz }).done(function (r) {
                if (r.success) window.location.href = $h.data("url-index"); else window.toastr && toastr.error(r.message);
            });
        });
    }

    return { init: function (cfg) { $(function () { lista(cfg); nuevo(cfg); }); }, hilo: function () { $(hilo); } };
})(jQuery);
