var SesionesActivas = (function () {
    var obj = {};
    var table;
    var _url;
    var _timer;
    var INTERVALO_MS = 30000;

    obj.init = function (url, opciones) {
        _url = url;
        opciones = opciones || {};

        table = $("#datatable-sesionesactivas").DataTable({
            ajax: {
                url: _url,
                dataSrc: "data"
            },
            columns: [
                { data: "Usu_Name", title: "Usuario" },
                { data: "Rol_Descripcion", title: "Rol" },
                {
                    data: "Ses_FechaInicio", title: "Inicio de sesión",
                    render: function (data) {
                        if (!data) return "-";
                        return new Date(data).toLocaleString("es-HN");
                    }
                },
                {
                    data: "Ses_UltimaActividad", title: "Última actividad",
                    render: function (data) {
                        if (!data) return "-";
                        return new Date(data).toLocaleString("es-HN");
                    }
                },
                {
                    data: "MinutosInactivo", title: "Inactividad (min)",
                    className: "text-center",
                    render: function (data) {
                        var min = parseInt(data) || 0;
                        var cls = min < 5 ? "success" : min < 15 ? "warning" : "danger";
                        return '<span class="badge badge-' + cls + '">' + min + " min</span>";
                    }
                },
                { data: "Ses_IP", title: "IP" },
                {
                    data: "MinutosInactivo", title: "Estado", responsivePriority: 2,
                    className: "text-center",
                    render: function (data) {
                        var min = parseInt(data) || 0;
                        if (min < 15) {
                            return '<span class="badge badge-success"><i class="fa-solid fa-circle-dot"></i> Activo</span>';
                        } else {
                            return '<span class="badge badge-secondary"><i class="fa-solid fa-moon"></i> Inactivo</span>';
                        }
                    }
                },
                {
                    data: "Ses_Id", title: "Acciones", className: "text-center", orderable: false, responsivePriority: 1,
                    render: function (id) {
                        if (id === opciones.miSesion) return '<span class="badge badge-primary">Su sesión</span>';
                        if (!opciones.puedeCerrar) return "—";
                        return '<button type="button" class="btn btn-sm btn-outline-danger btn-cerrar-sesion" style="white-space:nowrap" data-id="' + id + '" title="Cerrar esta sesión"><i class="bi bi-box-arrow-right mr-1"></i>Cerrar</button>';
                    }
                }
            ],
            language: { url: "https://cdn.datatables.net/plug-ins/1.13.6/i18n/es-ES.json" },
            order: [[2, "desc"]],
            pageLength: 25,
            responsive: true,
            drawCallback: function () {
                _actualizarKPIs();
            }
        });

        $("#datatable-sesionesactivas").on("click", ".btn-cerrar-sesion", function () {
            if (!window.confirm("¿Cerrar esta sesión? La persona saldrá al inicio de sesión en su siguiente acción.")) return;
            var $b = $(this).prop("disabled", true);
            $.post(opciones.urlCerrar, { id: $b.data("id") })
                .done(function (r) { (r.success ? toastr.success : toastr.error)(r.message, "Sesiones"); _recargar(); })
                .fail(function () { toastr.error("No se pudo cerrar la sesión.", "Sesiones"); $b.prop("disabled", false); });
        });

        $("#btn-refresh").on("click", function () {
            _recargar();
        });

        _iniciarTimer();
    };

    function _actualizarKPIs() {
        var data = table.rows().data().toArray();

        var total   = data.length;
        var activos = 0;
        var ipsSet  = {};

        data.forEach(function (row) {
            var min = parseInt(row.MinutosInactivo) || 0;
            if (min < 15) activos++;
            if (row.Ses_IP) ipsSet[row.Ses_IP] = true;
        });

        $("#kpi-total-sesiones").text(total);
        $("#kpi-activos").text(activos);
        $("#kpi-inactivos").text(total - activos);
        $("#kpi-ips").text(Object.keys(ipsSet).length);
    }

    function _recargar() {
        table.ajax.reload(null, false);
        _actualizarFecha();
        clearInterval(_timer);
        _iniciarTimer();
    }

    function _iniciarTimer() {
        _timer = setInterval(function () {
            table.ajax.reload(null, false);
            _actualizarFecha();
        }, INTERVALO_MS);
    }

    function _actualizarFecha() {
        var ahora = new Date().toLocaleString("es-HN");
        $("#lbl-ultima-act").text("Actualizado: " + ahora);
    }

    return obj;
}());
