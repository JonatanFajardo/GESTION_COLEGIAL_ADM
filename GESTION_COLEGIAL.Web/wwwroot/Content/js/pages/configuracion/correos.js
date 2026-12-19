/* Bandeja de correos (Configuración › Seguridad). Tabla con GcTabla; ver el correo y reintentar su envío. */
(function () {
    var $tabla = $("#tabla-correos");
    var urlDetalle = $tabla.data("url-detalle");
    var urlReintentar = $tabla.data("url-reintentar");
    var actual = null;

    function esc(t) { return $("<div>").text(t == null ? "" : t).html(); }
    function fecha(v) {
        if (!v) return "—";
        var d = new Date(v);
        return d.toLocaleDateString("es-HN") + " " + d.toLocaleTimeString("es-HN", { hour: "2-digit", minute: "2-digit" });
    }
    function insignia(estado) {
        var clase = estado === "Enviado" ? "badge-success" : estado === "Error" ? "badge-danger" : "badge-warning";
        return '<span class="badge ' + clase + '">' + esc(estado === "Error" ? "Con error" : estado) + "</span>";
    }
    function url(base, estado) { return base + (estado ? "?estado=" + encodeURIComponent(estado) : ""); }

    var t = GcTabla.crear({
        elemento: "#tabla-correos", nombre: "correos", url: url($tabla.data("url"), ""),
        archivo: "bandeja-de-correos", tituloPdf: "Bandeja de correos",
        buscarEn: ["Cor_Para", "Cor_Asunto", "Cor_Origen", "Usu_Origen", "Cor_Estado"],
        vacio: "No hay correos con este filtro.",
        columnas: [
            { title: "Fecha", field: "Cor_Fecha", width: 150, formatter: function (c) { return fecha(c.getValue()); },
              mutator: function (v) { return fecha(v); } },
            { title: "Para", field: "Cor_Para", minWidth: 190 },
            { title: "Asunto", field: "Cor_Asunto", minWidth: 220 },
            { title: "Origen", field: "Cor_Origen", minWidth: 150, formatter: function (c) { return esc(c.getValue() || "—"); } },
            { title: "Pedido por", field: "Usu_Origen", width: 120, formatter: function (c) { return esc(c.getValue() || "—"); } },
            { title: "Estado", field: "Cor_Estado", width: 110, formatter: function (c) { return insignia(c.getValue()); } },
            { title: "Acciones", field: "Acciones", width: 90, headerSort: false, download: false,
              formatter: function (c) {
                  return '<button type="button" class="btn btn-sm btn-outline-primary cor-ver" data-id="' + c.getData().Cor_Id + '" title="Ver el correo"><i class="bi bi-eye"></i></button>';
              } }
        ]
    });

    $("#cor-estado").on("change", function () { t.tabla.setData(url($tabla.data("url"), $(this).val())); });

    $tabla.on("click", ".cor-ver", function () {
        $.getJSON(urlDetalle, { id: $(this).data("id") }).done(function (r) {
            actual = r.data;
            $("#modal-correo-titulo").text("Correo n.º " + actual.Cor_Id);
            $("#cor-para").text(actual.Cor_Para);
            $("#cor-asunto").text(actual.Cor_Asunto);
            $("#cor-estado-txt").html(insignia(actual.Cor_Estado) + ' <span class="text-muted small ml-2">' + actual.Cor_Intentos + (actual.Cor_Intentos === 1 ? " intento" : " intentos") + "</span>");
            $("#cor-error").toggleClass("d-none", !actual.Cor_Error).text(actual.Cor_Error || "");
            $("#cor-vista").attr("srcdoc", actual.Cor_Cuerpo || "<p style='font-family:sans-serif'>(sin contenido)</p>");
            $("#cor-reintentar").toggleClass("d-none", actual.Cor_Estado === "Enviado");
            $("#modal-correo").modal("show");
        }).fail(function () { toastr.error("No se pudo abrir el correo.", "Bandeja"); });
    });

    $("#cor-reintentar").on("click", function () {
        if (!actual) return;
        var $b = $(this).prop("disabled", true);
        $.post(urlReintentar, { id: actual.Cor_Id }).done(function (r) {
            (r.estado === "Enviado" ? toastr.success : toastr.warning)(r.message, "Bandeja");
            $("#modal-correo").modal("hide");
            t.recargar();
        }).fail(function () { toastr.error("No se pudo reintentar.", "Bandeja"); })
          .always(function () { $b.prop("disabled", false); });
    });
})();
