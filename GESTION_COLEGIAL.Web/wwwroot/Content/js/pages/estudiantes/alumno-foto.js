/* Foto del alumno: al elegir un archivo se sube de inmediato y la imagen de la ficha se cambia. */
(function ($) {
    "use strict";
    $(document).on("change", "#af-foto-archivo", function () {
        var $in = $(this), archivo = this.files && this.files[0];
        if (!archivo) return;
        if (archivo.size > 2 * 1024 * 1024) { window.toastr && toastr.error("La imagen pesa más de 2 MB."); $in.val(""); return; }
        var datos = new FormData();
        datos.append("aluId", $in.data("alumno"));
        datos.append("foto", archivo);
        $.ajax({ url: $in.data("url"), type: "POST", data: datos, processData: false, contentType: false, dataType: "json" })
            .done(function (r) {
                if (!r.success) { window.toastr && toastr.error(r.message); return; }
                var $img = $("#af-foto-img");
                if ($img.length) $img.attr("src", r.url);
                else $("#af-foto-vacia").replaceWith('<img src="' + r.url + '" alt="Foto del alumno" class="af-avatar rounded-circle" id="af-foto-img">');
                window.toastr && toastr.success(r.message);
            })
            .fail(function () { window.toastr && toastr.error("No se pudo subir la foto. Intente de nuevo."); })
            .always(function () { $in.val(""); });
    });
})(jQuery);
