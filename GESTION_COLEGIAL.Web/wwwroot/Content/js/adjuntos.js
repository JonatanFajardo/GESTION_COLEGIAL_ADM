/* Adjuntos genéricos: lista + botón Adjuntar + quitar. Se enlaza solo a cada <div class="gc-adjuntos"> del parcial
   Views/Shared/_Adjuntos.cshtml. Depende de jQuery y toastr (los trae el _Layout).
   API pública:
     Adjuntos.establecer(selector, id)   // cambia el registro y recarga la lista (id = 0: pide guardar primero)
     Adjuntos.recargar(selector)
*/
var Adjuntos = (function () {
    var obj = {};

    function esc(t) { return $("<div>").text(t == null ? "" : t).html(); }

    function tamano(b) {
        if (b < 1024) return b + " B";
        if (b < 1048576) return (b / 1024).toFixed(0) + " KB";
        return (b / 1048576).toFixed(1) + " MB";
    }

    function icono(nombre) {
        var e = (nombre.split(".").pop() || "").toLowerCase();
        if (e === "pdf") return "bi-file-earmark-pdf text-danger";
        if (e === "jpg" || e === "jpeg" || e === "png") return "bi-file-earmark-image text-info";
        if (e === "xlsx") return "bi-file-earmark-excel text-success";
        return "bi-file-earmark-word text-primary";
    }

    function mensajeError(xhr, defecto) {
        try { var j = JSON.parse(xhr.responseText); if (j && j.message) return j.message; } catch (e) { }
        return defecto;
    }

    function cargar($c) {
        var id = parseInt($c.attr("data-id"), 10) || 0;
        var $lista = $c.find(".gc-adj-lista");
        var $boton = $c.find(".gc-adj-boton");
        if (id <= 0) {
            $boton.addClass("d-none");
            $lista.html('<li class="text-muted small">Guarde primero el registro para poder adjuntar archivos.</li>');
            $c.find(".gc-adj-ayuda").addClass("d-none");
            return;
        }
        $c.find(".gc-adj-ayuda").removeClass("d-none");
        $.getJSON($c.attr("data-url-lista"), { entidad: $c.attr("data-entidad"), id: id })
            .done(function (r) {
                $boton.toggleClass("d-none", !r.puedeEditar);
                $c.attr("data-puede-editar", r.puedeEditar ? "1" : "0");
                if (!r.data || !r.data.length) {
                    $lista.html('<li class="text-muted small">Sin archivos adjuntos.</li>');
                    return;
                }
                $lista.html(r.data.map(function (a) {
                    var quitar = r.puedeEditar
                        ? '<button type="button" class="btn btn-sm btn-link text-danger p-0 ml-2 gc-adj-quitar" data-id="' + a.Adj_Id + '" title="Quitar"><i class="bi bi-trash"></i></button>'
                        : "";
                    return '<li class="d-flex align-items-center py-1">' +
                        '<i class="bi ' + icono(a.Adj_Nombre) + ' mr-2"></i>' +
                        '<a href="' + esc(a.Url) + '" class="text-truncate" title="Descargar">' + esc(a.Adj_Nombre) + '</a>' +
                        '<span class="text-muted small ml-2 text-nowrap">' + tamano(a.Adj_Tamano) + ' · ' + esc(a.Adj_Fecha) + '</span>' + quitar + '</li>';
                }).join(""));
            })
            .fail(function (xhr) {
                $boton.addClass("d-none");
                $lista.html('<li class="text-danger small">' + esc(mensajeError(xhr, "No se pudieron cargar los adjuntos.")) + '</li>');
            });
    }

    obj.recargar = function (selector) { $(selector).each(function () { cargar($(this)); }); };

    obj.establecer = function (selector, id) {
        $(selector).attr("data-id", id || 0);
        obj.recargar(selector);
    };

    $(document).on("change", ".gc-adjuntos .gc-adj-archivo", function () {
        var $c = $(this).closest(".gc-adjuntos");
        var archivo = this.files && this.files[0];
        var entrada = this;
        if (!archivo) return;
        if (archivo.size > 5 * 1024 * 1024) {
            toastr.error("El archivo pesa más de 5 MB.", "Adjuntos");
            entrada.value = "";
            return;
        }
        var datos = new FormData();
        datos.append("entidad", $c.attr("data-entidad"));
        datos.append("id", $c.attr("data-id"));
        datos.append("archivo", archivo);
        $.ajax({ url: $c.attr("data-url-subir"), type: "POST", data: datos, processData: false, contentType: false })
            .done(function () { toastr.success("Archivo adjuntado.", "Adjuntos"); cargar($c); })
            .fail(function (xhr) { toastr.error(mensajeError(xhr, "No se pudo subir el archivo."), "Adjuntos"); })
            .always(function () { entrada.value = ""; });
    });

    $(document).on("click", ".gc-adjuntos .gc-adj-quitar", function () {
        var $c = $(this).closest(".gc-adjuntos");
        if (!window.confirm("¿Quitar este archivo?")) return;
        $.post($c.attr("data-url-quitar"), { id: $(this).data("id") })
            .done(function () { toastr.success("Archivo quitado.", "Adjuntos"); cargar($c); })
            .fail(function (xhr) { toastr.error(mensajeError(xhr, "No se pudo quitar el archivo."), "Adjuntos"); });
    });

    $(function () { obj.recargar(".gc-adjuntos"); });

    return obj;
}());
