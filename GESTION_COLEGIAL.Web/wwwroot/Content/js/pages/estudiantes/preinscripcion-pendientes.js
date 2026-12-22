/* Lista de espera: solicitudes en línea por revisar + copiar el enlace del formulario público. */
(function ($) {
    "use strict";
    var $s = $("#lde-enlinea");
    if (!$s.length) return;
    function esc(t) { return $("<div>").text(t == null ? "" : t).html(); }
    function dia(v) { var d = new Date(v); return isNaN(d.getTime()) ? "" : ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear(); }
    var puede = $s.data("puede") === true || $s.data("puede") === "true";

    function cargar() {
        $.getJSON($s.data("url")).done(function (r) {
            var f = r.data || [];
            $("#lde-enlinea-n").text(f.length);
            if (!f.length) { $("#lde-enlinea-tabla tbody").html('<tr><td colspan="6" class="text-muted">No hay solicitudes en línea pendientes.</td></tr>'); return; }
            $("#lde-enlinea-tabla tbody").html(f.map(function (d) {
                return "<tr><td><a href=\"" + $s.data("url-aspirante") + "/" + d.Asp_Id + "\">" + esc(d.Asp_Nombres + " " + d.Asp_Apellidos) + '</a><div class="small text-muted">Año ' + d.Ani_Anio + "</div></td>" +
                    "<td>" + esc(d.Cun_Descripcion) + "</td><td>" + esc(d.Asp_EncargadoNombre) + "</td>" +
                    "<td>" + esc(d.Asp_EncargadoTelefono) + '<div class="small text-muted">' + esc(d.Asp_EncargadoCorreo) + "</div></td>" +
                    "<td>" + dia(d.Asp_FechaRegistra) + '</td><td class="text-right text-nowrap">' +
                    (puede ? '<button type="button" class="btn btn-sm btn-outline-success" data-revisar="' + d.Asp_Id + '"><i class="bi bi-check2 mr-1"></i>Marcar revisada</button>' : "") + "</td></tr>";
            }).join(""));
        });
    }

    $s.on("click", "[data-revisar]", function () {
        var id = $(this).data("revisar");
        $.ajax({ url: $s.data("url-revisar") + "?aspId=" + id, type: "POST", dataType: "json",
            headers: { RequestVerificationToken: $s.find('input[name="__RequestVerificationToken"]').val() } })
            .done(function (r) { window.toastr && (r.success ? toastr.success(r.message) : toastr.error(r.message)); cargar(); });
    });
    $("#lde-copiar").on("click", function () {
        var el = document.getElementById("lde-enlace"); el.select();
        try { (navigator.clipboard ? navigator.clipboard.writeText(el.value) : Promise.resolve(document.execCommand("copy"))).then(function () { window.toastr && toastr.success("Enlace copiado."); }); }
        catch (e) { document.execCommand("copy"); window.toastr && toastr.success("Enlace copiado."); }
    });
    cargar();
})(jQuery);
