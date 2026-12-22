var Ficha360EmpleadoAdm = (function () {
    var obj = {};

    function kv(label, val) {
        return '<div class="mb-2"><small class="text-muted">' + label + '</small><div class="font-weight-bold">' + (val || '—') + '</div></div>';
    }

    obj.init = function (urlGet, urlDropdown) {
        $.getJSON(urlDropdown, function (data) {
            var sel = $("#f-emp");
            $.each(data, function (_, e) {
                sel.append('<option value="' + e.id + '">' + e.texto + '</option>');
            });
        });

        $("#btn-ver").on("click", function () {
            var id = $("#f-emp").val();
            if (!id) { alert("Seleccione un empleado."); return; }

            $.getJSON(urlGet, { Emp_Id: id }, function (res) {
                var f = (res && res.item) || {}, d = f.Datos || {};
                function fecha(v) { return v ? v.substring(8, 10) + "/" + v.substring(5, 7) + "/" + v.substring(0, 4) : ""; }
                function esc(t) { return $("<div>").text(t == null ? "" : String(t)).html(); }
                var nombre = [d.Per_PrimerNombre, d.Per_SegundoNombre, d.Per_ApellidoPaterno, d.Per_ApellidoMaterno].filter(Boolean).join(" ");
                $("#datos-personales").html(
                    kv("Nombre completo", esc(nombre)) +
                    kv("Código", esc(d.Emp_Codigo)) +
                    kv("Identidad", esc(d.Per_Identidad)) +
                    kv("Fecha nacimiento", fecha(d.Per_FechaNacimiento)) +
                    kv("Sexo", d.Per_Sexo === "M" ? "Masculino" : d.Per_Sexo === "F" ? "Femenino" : "") +
                    kv("Teléfono", esc(d.Per_Telefono)) +
                    kv("Correo", esc(d.Per_CorreoElectronico)) +
                    kv("Dirección", esc(d.Per_Direccion))
                );
                $("#datos-laborales").html(
                    kv("Cargo", esc(f.Cargo)) +
                    kv("Título", esc(f.Titulo)) +
                    kv("Estado", esc(f.Estado)) +
                    '<small class="text-muted">La fecha de ingreso, el contrato y el contacto de emergencia están en la tarjeta «Datos laborales» de abajo.</small>'
                );
                var vac = f.Vacaciones || [], clases = f.Clases || [];
                var TIPO = { V: "Vacaciones", P: "Permiso", I: "Incapacidad" }, EST = { P: "Pendiente", A: "Aprobado", R: "Rechazado" };
                $("#datos-historial").html(
                    kv("Clases asignadas este año", clases.length ? clases.length + " bloque(s)" : "Ninguna") +
                    (vac.length ? vac.slice(0, 6).map(function (v) {
                        return kv((TIPO[v.Vac_Tipo] || v.Vac_Tipo) + " · " + (EST[v.Vac_Estado] || v.Vac_Estado), fecha(v.Vac_FechaInicio) + " al " + fecha(v.Vac_FechaFin));
                    }).join("") : kv("Vacaciones y permisos", "Sin solicitudes"))
                );
                $("#panel-ficha").show();
                Laboral.cargar(parseInt(id, 10));
            });
        });
    };

    return obj;
}());
