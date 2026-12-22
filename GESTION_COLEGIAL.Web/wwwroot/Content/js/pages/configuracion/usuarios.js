var Usuarios = (function () {
    var obj = {};

    obj.datatableCatalogs = function (Direction) {
        $(function () {
            var header = new Array();
            //Nombre | Tamaño/AutoWidth | Visibilidad
            header = [
                {
                    FieldName: "Usu_Id",
                    Size: 80
                },
                {
                    FieldName: "Usu_Name",
                    Size: 150
                },
                {
                    FieldName: "Rol_Descripcion",
                    Size: 150
                },
                {
                    FieldName: "Usu_EsActivo",
                    Size: 100,
                    Render: function (activo, tipo, fila) {
                        if (fila.Usu_Bloqueado) return '<span class="badge badge-danger">Bloqueado</span>';
                        return activo ? '<span class="badge badge-success">Activo</span>' : '<span class="badge badge-secondary">Inactivo</span>';
                    }
                },
                {
                    FieldName: "Emp_Nombre",
                    Size: 160,
                    Render: function (n) { return n ? $("<div>").text(n).html() : '<span class="text-muted">—</span>'; }
                },
                {
                    FieldName: "Usu_UltimoAcceso",
                    Size: 150,
                    Render: function (f, tipo) {
                        if (!f) return tipo === "display" ? '<span class="text-muted">Nunca</span>' : "";
                        var d = new Date(f);
                        return d.toLocaleDateString("es-HN") + " " + d.toLocaleTimeString("es-HN", { hour: "2-digit", minute: "2-digit" });
                    }
                },
                {
                    FieldName: "Usu_Id",
                    Size: 110,
                    Render: function (id, tipo, fila) {
                        if (tipo !== "display") return "";
                        var propio = id === Direction.miId;
                        return '<div class="usu-cuenta d-flex justify-content-center" style="white-space:nowrap;">' +
                            '<button type="button" class="btn btn-sm btn-outline-primary mr-1 usu-reset" data-id="' + id + '" title="Restablecer contraseña"><i class="bi bi-key"></i></button>' +
                            (propio ? "" : '<button type="button" class="btn btn-sm ' + (fila.Usu_Bloqueado ? "btn-outline-success" : "btn-outline-danger") + ' usu-bloquear" data-id="' + id + '" data-bloqueado="' + (fila.Usu_Bloqueado ? 1 : 0) + '" title="' + (fila.Usu_Bloqueado ? "Desbloquear" : "Bloquear") + '"><i class="bi ' + (fila.Usu_Bloqueado ? "bi-unlock" : "bi-lock") + '"></i></button>') +
                            '</div>';
                    }
                }
            ]
            datatableCatalogs.init(Direction, header);

            // La columna de Id queda oculta por la regla del proyecto: no se quita, solo no estorba.
            var tabla = $("#datatable");

            tabla.on("click", ".usu-bloquear", function () {
                var $b = $(this), bloquear = $b.data("bloqueado") != 1;
                if (!window.confirm(bloquear ? "¿Bloquear este usuario? No podrá entrar y se cerrarán sus sesiones." : "¿Desbloquear este usuario?")) return;
                $.post(Direction.urlBloquear, { id: $b.data("id"), bloquear: bloquear })
                    .done(function (r) { (r.success ? toastr.success : toastr.error)(r.message, "Usuarios"); if (r.success) $("#datatable").DataTable().ajax.reload(null, false); })
                    .fail(function () { toastr.error("No se pudo completar la acción.", "Usuarios"); });
            });

            tabla.on("click", ".usu-reset", function () {
                if (!window.confirm("¿Restablecer la contraseña de este usuario? Se le manda un enlace por correo para elegir una nueva y se cierran sus sesiones al usarlo.")) return;
                var $b = $(this).prop("disabled", true);
                $.post(Direction.urlRestablecer, { id: $b.data("id") })
                    .done(function (r) {
                        if (r.enlace) {
                            $("#enlace-msg").text(r.message);
                            $("#enlace-url").val(r.enlace);
                            $("#enlace-modal").modal("show");
                        } else (r.success ? toastr.success : toastr.error)(r.message, "Usuarios");
                    })
                    .fail(function () { toastr.error("No se pudo completar la acción.", "Usuarios"); })
                    .always(function () { $b.prop("disabled", false); });
            });

            $("#enlace-copiar").on("click", function () {
                var $i = $("#enlace-url");
                $i.trigger("select");
                try { document.execCommand("copy"); toastr.success("Enlace copiado.", "Usuarios"); } catch (e) { }
            });

            // Buscador de empleado (formulario y invitación).
            function buscador($entrada, $lista, alElegir) {
                var espera;
                $entrada.on("input", function () {
                    clearTimeout(espera);
                    var q = $entrada.val();
                    espera = setTimeout(function () {
                        if (q.trim().length < 2) { $lista.addClass("d-none").empty(); return; }
                        $.getJSON(Direction.urlEmpleados, { q: q }).done(function (r) {
                            var filas = r.data || [];
                            $lista.empty().removeClass("d-none");
                            if (!filas.length) { $lista.append('<div class="emp-vacio">Sin resultados</div>'); return; }
                            filas.forEach(function (e) {
                                $('<div class="emp-op" role="option" tabindex="0"></div>')
                                    .text(e.Nombre).append($("<small></small>").text((e.Codigo || "") + (e.Correo ? " · " + e.Correo : "")))
                                    .on("click keydown", function (ev) { if (ev.type === "keydown" && ev.key !== "Enter") return; alElegir(e); $lista.addClass("d-none"); })
                                    .appendTo($lista);
                            });
                        });
                    }, 250);
                });
                $(document).on("click", function (ev) { if (!$(ev.target).closest($entrada.parent()).length) $lista.addClass("d-none"); });
            }

            buscador($("#emp-buscar"), $("#emp-resultados"), function (e) {
                $("#Emp_Id").val(e.Emp_Id);
                $("#emp-buscar").val(e.Nombre).prop("readonly", true);
                $("#emp-quitar").removeClass("d-none");
            });
            $("#emp-quitar").on("click", function () {
                $("#Emp_Id").val(0);
                $("#emp-buscar").val("").prop("readonly", false);
                $(this).addClass("d-none");
            });
            function mostrarEmpleado() {
                var id = parseInt($("#Emp_Id").val(), 10) || 0;
                $("#emp-buscar").val("").prop("readonly", false);
                $("#emp-quitar").addClass("d-none");
                if (id > 0) $.getJSON(Direction.urlEmpleado, { id: id }).done(function (r) {
                    if (r.data) { $("#emp-buscar").val(r.data.Nombre).prop("readonly", true); $("#emp-quitar").removeClass("d-none"); }
                });
            }
            $("#edit-modal").on("shown.bs.modal", function () { setTimeout(mostrarEmpleado, 150); });

            buscador($("#inv-buscar"), $("#inv-resultados"), function (e) {
                $("#inv-emp").val(e.Emp_Id);
                $("#inv-buscar").val(e.Nombre + (e.Correo ? " · " + e.Correo : " · sin correo"));
            });
            $("#invitar-modal").on("show.bs.modal", function () {
                $("#inv-emp").val(""); $("#inv-buscar").val("");
                var $rol = $("#inv-rol");
                if ($rol.find("option").length <= 1) $("#Rol_Id option:not(:first)").each(function () { $rol.append($(this).clone()); });
            });
            $("#inv-enviar").on("click", function () {
                var $b = $(this).prop("disabled", true);
                $.post(Direction.urlInvitar, { empId: $("#inv-emp").val() || 0, rolId: $("#inv-rol").val() || 0 })
                    .done(function (r) { (r.success ? toastr.success : toastr.error)(r.message, "Usuarios"); if (r.success) $("#invitar-modal").modal("hide"); })
                    .fail(function () { toastr.error("No se pudo enviar la invitación.", "Usuarios"); })
                    .always(function () { $b.prop("disabled", false); });
            });

            // Contraseña: siempre vacía al abrir; obligatoria solo al crear (al editar, vacía = no cambia).
            $("#edit-modal").on("show.bs.modal", function () {
                var nuevo = !($("#item-id").val() > 0);
                $("#Usu_Contrasena").val("");
                $("#contrasena-obligatoria").toggle(nuevo);
                $("#contrasena-ayuda").text(nuevo
                    ? "Contraseña inicial: al menos 8 caracteres. Désela a la persona y pídale que la cambie en Mi Perfil."
                    : "Escriba una nueva solo si quiere restablecerla; déjela vacía para no cambiarla.");
            });
        })
    }
    return obj;
}());
