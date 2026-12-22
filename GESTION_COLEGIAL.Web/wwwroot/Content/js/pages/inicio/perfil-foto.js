/* Mi perfil: subir o cambiar la foto propia. */
(function () {
    $("#foto-archivo").on("change", function () {
        var archivo = this.files && this.files[0];
        var entrada = this;
        if (!archivo) return;
        if (archivo.size > 2 * 1024 * 1024) { toastr.error("La imagen pesa más de 2 MB.", "Mi perfil"); entrada.value = ""; return; }
        var datos = new FormData();
        datos.append("foto", archivo);
        $.ajax({ url: $(entrada).data("url"), type: "POST", data: datos, processData: false, contentType: false })
            .done(function (r) {
                toastr.success(r.message || "Foto actualizada.", "Mi perfil");
                var $av = $(".avatar.avatar-xl").first();
                $av.html('<img src="' + r.url + '" alt="Foto de perfil" class="rounded-circle" />');
            })
            .fail(function (xhr) {
                var m = "No se pudo subir la foto.";
                try { m = JSON.parse(xhr.responseText).message || m; } catch (e) { }
                toastr.error(m, "Mi perfil");
            })
            .always(function () { entrada.value = ""; });
    });
})();
