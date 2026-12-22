/* Ficha de salud: vacunas, visitas a enfermería y medicación (script 126). Tablas simples + una ventana para agregar o cambiar. */
(function ($) {
    "use strict";
    var $raiz = $("#sal-registros");
    if (!$raiz.length) return;

    var aluId = parseInt($raiz.data("alumno"), 10);
    var puedeEditar = $raiz.data("puede-editar") === true || $raiz.data("puede-editar") === "true";
    var datos = { vacunas: [], enfermeria: [], medicacion: [] };
    var tipoActual = null;

    function esc(t) { return $("<div>").text(t == null ? "" : t).html(); }
    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }

    function dia(v) {
        if (!v) return "";
        var d = new Date(v);
        return isNaN(d.getTime()) ? "" : ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear();
    }
    function diaHora(v) {
        if (!v) return "";
        var d = new Date(v);
        if (isNaN(d.getTime())) return "";
        var h = d.getHours(), ap = h >= 12 ? "p. m." : "a. m.";
        return dia(v) + " " + ((h % 12) || 12) + ":" + ("0" + d.getMinutes()).slice(-2) + " " + ap;
    }
    function soloFecha(v) { return v ? String(v).substring(0, 10) : ""; }
    function soloFechaHora(v) { return v ? String(v).substring(0, 16) : ""; }

    var CFG = {
        vacunas: { id: "Svc_Id", titulo: "vacuna",
            filas: function (d) {
                return "<td>" + esc(d.Svc_Vacuna) + "</td><td>" + esc(d.Svc_Dosis) + "</td><td>" + dia(d.Svc_Fecha) + "</td><td>" + esc(d.Svc_Lote) + "</td><td>" + esc(d.Svc_Notas) + "</td>";
            } },
        enfermeria: { id: "Sen_Id", titulo: "visita",
            filas: function (d) {
                var aviso = d.Sen_AvisoEncargado ? '<span class="badge badge-success">Sí</span>' + (d.Sen_AvisoDetalle ? '<div class="small text-muted">' + esc(d.Sen_AvisoDetalle) + "</div>" : "") : '<span class="badge badge-secondary">No</span>';
                return "<td>" + diaHora(d.Sen_FechaHora) + "</td><td>" + esc(d.Sen_Motivo) + "</td><td>" + esc(d.Sen_Atencion) + "</td><td>" + aviso + "</td><td>" + esc(d.Sen_Atendio) + "</td>";
            } },
        medicacion: { id: "Smd_Id", titulo: "medicación",
            filas: function (d) {
                var vig = d.Vigente ? ' <span class="badge badge-success">Vigente</span>' : "";
                return "<td>" + esc(d.Smd_Medicamento) + vig + "</td><td>" + esc(d.Smd_Dosis) + "</td><td>" + esc(d.Smd_Horario) + "</td><td>" + dia(d.Smd_Desde) + "</td><td>" + (d.Smd_Hasta ? dia(d.Smd_Hasta) : "Sin fecha de fin") + "</td><td>" + esc(d.Smd_AutorizadoPor) + "</td>";
            } }
    };

    function pintar(tipo) {
        var c = CFG[tipo], lista = datos[tipo], cols = $("#sal-tabla-" + tipo + " thead th").length;
        $("#sal-n-" + tipo).text(lista.length);
        var html = lista.map(function (d, i) {
            var acc = puedeEditar
                ? '<button type="button" class="btn btn-sm btn-outline-primary mr-1" data-sal-editar="' + tipo + '" data-i="' + i + '" aria-label="Cambiar"><i class="bi bi-pencil" aria-hidden="true"></i></button>' +
                  '<button type="button" class="btn btn-sm btn-outline-danger" data-sal-quitar="' + tipo + '" data-i="' + i + '" aria-label="Quitar"><i class="bi bi-trash" aria-hidden="true"></i></button>'
                : "";
            return "<tr>" + c.filas(d) + '<td class="text-right text-nowrap">' + acc + "</td></tr>";
        }).join("");
        if (!html) html = '<tr><td colspan="' + cols + '" class="text-muted">Sin registros todavía.</td></tr>';
        $("#sal-tabla-" + tipo + " tbody").html(html);
    }

    function cargar(tipo) {
        return $.getJSON($raiz.data("url-lista"), { id: aluId, tipo: tipo }).done(function (r) {
            datos[tipo] = r.data || [];
            pintar(tipo);
        });
    }

    function limpiarModal() {
        $("#sal-error").attr("hidden", true).text("");
        $("#sal-form [data-error]").text("");
        $("#sal-form .is-invalid").removeClass("is-invalid");
    }

    function abrir(tipo, d) {
        tipoActual = tipo; limpiarModal();
        $("#sal-form [data-sal-grupo]").attr("hidden", true);
        $('#sal-form [data-sal-grupo="' + tipo + '"]').removeAttr("hidden");
        $("#sal-id").val(d ? d[CFG[tipo].id] : "");
        $("#sal-modal-titulo").text((d ? "Cambiar " : "Agregar ") + CFG[tipo].titulo);
        if (tipo === "vacunas") {
            $("#v-vacuna").val(d ? d.Svc_Vacuna : ""); $("#v-dosis").val(d ? d.Svc_Dosis : "");
            $("#v-fecha").val(d ? soloFecha(d.Svc_Fecha) : ""); $("#v-lote").val(d ? d.Svc_Lote : ""); $("#v-notas").val(d ? d.Svc_Notas : "");
        } else if (tipo === "enfermeria") {
            $("#e-fecha").val(d ? soloFechaHora(d.Sen_FechaHora) : $raiz.data("ahora")); $("#e-motivo").val(d ? d.Sen_Motivo : "");
            $("#e-atencion").val(d ? d.Sen_Atencion : ""); $("#e-atendio").val(d ? d.Sen_Atendio : $raiz.data("atendio"));
            $("#e-aviso").prop("checked", !!(d && d.Sen_AvisoEncargado)).trigger("change");
            $("#e-aviso-detalle").val(d ? d.Sen_AvisoDetalle : "");
        } else {
            $("#m-medicamento").val(d ? d.Smd_Medicamento : ""); $("#m-dosis").val(d ? d.Smd_Dosis : ""); $("#m-horario").val(d ? d.Smd_Horario : "");
            $("#m-desde").val(d ? soloFecha(d.Smd_Desde) : $raiz.data("hoy")); $("#m-hasta").val(d ? soloFecha(d.Smd_Hasta) : "");
            $("#m-autoriza").val(d ? d.Smd_AutorizadoPor : ""); $("#m-notas").val(d ? d.Smd_Notas : "");
        }
        $("#sal-modal").modal("show");
    }

    function armar() {
        var id = $("#sal-id").val();
        if (tipoActual === "vacunas") return { Svc_Id: id || null, Svc_Vacuna: $("#v-vacuna").val(), Svc_Dosis: $("#v-dosis").val(), Svc_Fecha: $("#v-fecha").val() || null, Svc_Lote: $("#v-lote").val(), Svc_Notas: $("#v-notas").val() };
        if (tipoActual === "enfermeria") return { Sen_Id: id || null, Sen_FechaHora: $("#e-fecha").val() || null, Sen_Motivo: $("#e-motivo").val(), Sen_Atencion: $("#e-atencion").val(),
            Sen_AvisoEncargado: $("#e-aviso").prop("checked"), Sen_AvisoDetalle: $("#e-aviso-detalle").val(), Sen_Atendio: $("#e-atendio").val() };
        return { Smd_Id: id || null, Smd_Medicamento: $("#m-medicamento").val(), Smd_Dosis: $("#m-dosis").val(), Smd_Horario: $("#m-horario").val(),
            Smd_Desde: $("#m-desde").val() || null, Smd_Hasta: $("#m-hasta").val() || null, Smd_AutorizadoPor: $("#m-autoriza").val(), Smd_Notas: $("#m-notas").val() };
    }

    function postJson(url, cuerpo) {
        return $.ajax({ url: url, type: "POST", contentType: "application/json; charset=utf-8", data: JSON.stringify(cuerpo),
            headers: { RequestVerificationToken: token() }, dataType: "json" });
    }

    $raiz.on("click", "[data-sal-nuevo]", function () { abrir($(this).data("sal-nuevo"), null); });
    $raiz.on("click", "[data-sal-editar]", function () { var t = $(this).data("sal-editar"); abrir(t, datos[t][$(this).data("i")]); });
    $raiz.on("click", "[data-sal-quitar]", function () {
        var t = $(this).data("sal-quitar"), d = datos[t][$(this).data("i")];
        if (!window.confirm("¿Quitar este registro de la ficha?")) return;
        postJson($raiz.data("url-quitar"), { tipo: t, id: d[CFG[t].id], aluId: aluId })
            .done(function (r) {
                if (!r.success) { window.toastr && toastr.error(r.message); return; }
                window.toastr && toastr.success(r.message); cargar(t);
            }).fail(function () { window.toastr && toastr.error("No se pudo quitar el registro."); });
    });

    $(document).on("change", "#e-aviso", function () { $("#e-aviso-detalle").prop("hidden", !this.checked); });

    $(document).on("submit", "#sal-form", function (e) {
        e.preventDefault(); limpiarModal();
        var tipo = tipoActual, $b = $("#sal-guardar").prop("disabled", true);
        postJson($raiz.data("url-guardar"), { tipo: tipo, aluId: aluId, datos: armar() })
            .done(function (r) {
                if (r.success) {
                    $("#sal-modal").modal("hide"); window.toastr && toastr.success(r.message); cargar(tipo);
                } else {
                    $("#sal-error").text(r.message || "No se pudo guardar.").removeAttr("hidden");
                }
            })
            .fail(function () { $("#sal-error").text("No se pudo conectar. Intente de nuevo.").removeAttr("hidden"); })
            .always(function () { $b.prop("disabled", false); });
    });

    ["vacunas", "enfermeria", "medicacion"].forEach(cargar);
})(jQuery);
