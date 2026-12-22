var Notificaciones = (function () {
    var obj = {};
    var urlList;
    var urlMarcar;
    var urlTodas;

    var tipoClases = {
        "I": { clase: "badge-info", label: "Info" },
        "A": { clase: "badge-warning", label: "Alerta" },
        "E": { clase: "badge-danger", label: "Error" },
        "S": { clase: "badge-success", label: "Éxito" }
    };

    obj.init = function (urlListado, urlMarcarLeida, urlMarcarTodas) {
        urlTodas  = urlMarcarTodas;
        urlList   = urlListado;
        urlMarcar = urlMarcarLeida;

        _cargarNotificaciones();

        $("#flt-leidas, #chk-silenciadas").on("change", function () {
            _cargarNotificaciones();
        });

        $("#btn-marcar-todas").on("click", function () {
            var $b = $(this).prop("disabled", true);
            $.post(urlTodas)
                .done(function (r) {
                    if (r.success) { toastr.success("Todas quedaron como leídas.", "Notificaciones"); _cargarNotificaciones(); }
                    else toastr.error("No se pudieron marcar.", "Notificaciones");
                })
                .fail(function () { toastr.error("Error al comunicarse con el servidor.", "Notificaciones"); })
                .always(function () { $b.prop("disabled", false); });
        });
    };

    function _cargarNotificaciones() {
        var filtro = $("#flt-leidas").val();
        var soloNoLeidas = filtro === "no";
        var tbody = $("#notificaciones-tbody");
        tbody.html('<tr><td colspan="6" class="text-center"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Cargando...</td></tr>');

        $.ajax({
            url: urlList,
            type: "GET",
            data: { soloNoLeidas: soloNoLeidas, incluirSilenciados: $("#chk-silenciadas").is(":checked") },
            success: function (resp) {
                var items = resp.data || [];
                if (filtro === "si") items = items.filter(function (i) { return i.Not_EsLeida; });
                _renderNotificaciones(items);
            },
            error: function () {
                tbody.html('<tr><td colspan="6" class="text-center text-danger"><i class="fa-solid fa-circle-exclamation mr-2"></i>Error al cargar las notificaciones.</td></tr>');
                toastr.error("No se pudo conectar con el servidor.", "Notificaciones");
            }
        });
    }

    function _renderNotificaciones(items) {
        var tbody = $("#notificaciones-tbody");

        if (!items || items.length === 0) {
            tbody.html('<tr><td colspan="6" class="text-center text-muted"><i class="fa-solid fa-bell-slash mr-2"></i>No hay notificaciones. Si apagó algún tipo de aviso, use «Ver también las silenciadas».</td></tr>');
            return;
        }

        var html = "";
        $.each(items, function (i, item) {
            var tipoInfo = tipoClases[item.Not_Tipo] || { clase: "badge-secondary", label: item.Not_Tipo };
            var rowClass = item.Not_EsLeida ? "text-muted" : "font-weight-bold";
            var fecha    = _formatFecha(item.Not_FechaEnvio);
            var estadoBadge = item.Not_EsLeida
                ? '<span class="badge badge-secondary">Leída</span>'
                : '<span class="badge badge-primary">Nueva</span>';
            var btnMarcar = !item.Not_EsLeida
                ? '<button class="btn btn-sm btn-outline-success btn-marcar" data-id="' + item.Not_Id + '" title="Marcar como leída"><i class="fa-solid fa-check"></i></button>'
                : '<span class="text-muted">—</span>';

            html += '<tr class="' + rowClass + '">';
            html += '<td><span class="badge ' + tipoInfo.clase + '">' + _escapeHtml(tipoInfo.label) + '</span></td>';
            var silenciada = item.Silenciada ? ' <span class="badge badge-secondary">Silenciada</span>' : '';
            var categoria = item.CategoriaNombre ? ' <span class="badge outline-badge-primary">' + _escapeHtml(item.CategoriaNombre) + '</span>' : '';
            html += '<td style="white-space:normal;min-width:180px">' + _escapeHtml(item.Not_Titulo) + categoria + silenciada + '</td>';
            html += '<td style="white-space:normal;min-width:220px">' + _escapeHtml(item.Not_Mensaje || "—") + '</td>';
            html += '<td>' + fecha + '</td>';
            html += '<td>' + estadoBadge + '</td>';
            html += '<td>' + btnMarcar + '</td>';
            html += '</tr>';
        });

        tbody.html(html);

        // Evento marcar como leída
        $(".btn-marcar").off("click").on("click", function () {
            var notId = $(this).data("id");
            _marcarLeida(notId, $(this));
        });
    }

    function _marcarLeida(notId, btn) {
        btn.prop("disabled", true).html('<i class="fa-solid fa-spinner fa-spin"></i>');

        $.ajax({
            url: urlMarcar,
            type: "POST",
            data: { notId: notId },
            success: function (resp) {
                if (resp.success === false) {
                    toastr.error("No se pudo marcar la notificación.", "Error");
                    btn.prop("disabled", false).html('<i class="fa-solid fa-check"></i>');
                } else {
                    toastr.success("Notificación marcada como leída.", "Listo");
                    _cargarNotificaciones();
                }
            },
            error: function () {
                toastr.error("Error al comunicarse con el servidor.", "Error");
                btn.prop("disabled", false).html('<i class="fa-solid fa-check"></i>');
            }
        });
    }

    function _formatFecha(fechaStr) {
        if (!fechaStr) return "—";
        try {
            var d = new Date(fechaStr);
            var dd = String(d.getDate()).padStart(2, "0");
            var mm = String(d.getMonth() + 1).padStart(2, "0");
            var yyyy = d.getFullYear();
            var hh = String(d.getHours()).padStart(2, "0");
            var min = String(d.getMinutes()).padStart(2, "0");
            return dd + "/" + mm + "/" + yyyy + " " + hh + ":" + min;
        } catch (e) {
            return fechaStr;
        }
    }

    function _escapeHtml(str) {
        if (str == null) return "";
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    return obj;
}());
