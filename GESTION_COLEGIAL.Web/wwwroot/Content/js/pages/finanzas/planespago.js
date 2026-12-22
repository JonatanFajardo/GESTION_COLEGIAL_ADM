/** Planes de pago en cuotas y promesas de pago. El estado (cumplida, atrasado…) lo calcula el servidor con los pagos. */
var PlanesPago = (function () {
    var cfg = {}, planes = [], promesas = [], tPlanes, tProm, alumnos = [], cancelando = null;
    var HOY = new Date(); HOY.setHours(0, 0, 0, 0);
    var COLOR = { "Al día": "success", "Atrasado": "danger", "Completado": "primary", "Cancelado": "secondary",
                  "Pendiente": "warning", "Cumplida": "success", "Incumplida": "danger", "Cancelada": "secondary",
                  "Pagada": "success", "Vencida": "danger", "Parcial": "info" };
    var token = function () { return $('input[name="__RequestVerificationToken"]').first().val(); };
    function badge(t) { return '<span class="badge badge-' + (COLOR[t] || "secondary") + '">' + Caja.esc(t) + '</span>'; }
    function fechaIso(v) { return v ? new Date(String(v).substring(0, 10) + "T00:00:00") : null; }
    function ubic(d) { return [d.Nivel, d.Grado, d.Seccion ? "Sec. " + d.Seccion : ""].filter(Boolean).join(" · "); }
    function celdaAlumno(c) {
        var d = c.getData();
        return '<div class="text-truncate"><div class="font-weight-bold text-truncate">' + Caja.esc(c.getValue()) + '</div><div class="small text-muted text-truncate">' + Caja.esc(ubic(d)) + '</div></div>';
    }
    function sumar(l, f) { return l.reduce(function (s, x) { return s + (parseFloat(f(x)) || 0); }, 0); }

    function kpis() {
        var vig = planes.filter(function (p) { return p.Estado === "Al día" || p.Estado === "Atrasado"; });
        var atr = vig.filter(function (p) { return p.Estado === "Atrasado"; });
        $("#k-atrasado").text(Caja.dinero(sumar(atr, function (p) { return p.MontoVencido; })));
        $("#k-atrasado-n").text(atr.length + (atr.length === 1 ? " plan atrasado" : " planes atrasados") + " de " + vig.length + " vigentes");
        var lim = new Date(HOY); lim.setDate(lim.getDate() + 7);
        var cuotas = [];
        vig.forEach(function (p) { (p.Cuotas || []).forEach(function (c) {
            var f = fechaIso(c.Fecha);
            if ((c.Estado === "Pendiente" || c.Estado === "Parcial") && f >= HOY && f <= lim) cuotas.push(c);
        }); });
        $("#k-porvencer").text(Caja.dinero(sumar(cuotas, function (c) { return c.Monto - c.Abonado; })));
        $("#k-porvencer-n").text(cuotas.length + (cuotas.length === 1 ? " cuota" : " cuotas"));
        var pv = promesas.filter(function (p) { return p.Estado === "Pendiente" && p.DiasParaVencer <= 7; });
        $("#k-prom-vencer").text(pv.length);
        $("#k-prom-vencer-n").text(Caja.dinero(sumar(pv, function (p) { return p.Monto - p.Pagado; })) + " por cobrar");
        var inc = promesas.filter(function (p) { return p.Estado === "Incumplida"; });
        $("#k-prom-inc").text(inc.length);
        $("#k-prom-inc-n").text(Caja.dinero(sumar(inc, function (p) { return p.Monto - p.Pagado; })) + " sin cumplir");
    }

    function tablas() {
        tPlanes = GcTabla.crear({
            elemento: "#tabla-planes", nombre: "planes-pago", url: "/PlanesPago/PlanesAsync", archivo: "planes-de-pago", tituloPdf: "Planes de pago",
            vacio: "No hay planes con este filtro.", ocultas: ["MontoTotal"], buscarEn: ["Alumno", "Identidad", "Nivel", "Grado", "Notas"],
            filtroExtra: function (p) {
                var e = $("#f-estado-plan").val();
                return !e || (e === "vigentes" ? (p.Estado === "Al día" || p.Estado === "Atrasado") : p.Estado === e);
            },
            alCargar: function (f) { planes = f; $("#n-planes").text(f.length); kpis(); tPlanes && tPlanes.filtrar(); },
            columnas: [
                { title: "Alumno", field: "Alumno", minWidth: 140, formatter: celdaAlumno },
                { title: "Plan", field: "PlanId", width: 100, formatter: function (c) {
                    var d = c.getData(); return '<div>#' + d.PlanId + '<div class="small text-muted">' + d.CuotasPagadas + ' de ' + d.NumCuotas + ' cuotas pagadas</div></div>'; },
                  accessorDownload: function (v, d) { return "#" + v + " (" + d.CuotasPagadas + "/" + d.NumCuotas + ")"; } },
                { title: "Total", field: "MontoTotal", gcDinero: true, width: 105, hozAlign: "right", sorter: "number", formatter: function (c) { return Caja.dinero(c.getValue()); } },
                { title: "Pagado", field: "Pagado", gcDinero: true, width: 105, hozAlign: "right", sorter: "number", formatter: function (c) { return '<span class="text-success">' + Caja.dinero(c.getValue()) + '</span>'; } },
                { title: "Falta", field: "Falta", gcDinero: true, width: 105, hozAlign: "right", sorter: "number", formatter: function (c) { return '<strong>' + Caja.dinero(c.getValue()) + '</strong>'; } },
                { title: "Vencido", field: "MontoVencido", gcDinero: true, width: 110, hozAlign: "right", sorter: "number", formatter: function (c) { var v = parseFloat(c.getValue()) || 0; return v > 0 ? '<span class="text-danger">' + Caja.dinero(v) + '</span>' : '<span class="text-muted">—</span>'; } },
                { title: "Próxima cuota", field: "ProximaFecha", width: 130, formatter: function (c) { return c.getValue() ? Caja.fecha(c.getValue()) : '<span class="text-muted">—</span>'; }, accessorDownload: function (v) { return v ? Caja.fecha(v) : ""; } },
                { title: "Estado", field: "Estado", width: 105, formatter: function (c) { return badge(c.getValue()); } },
                { title: "Acciones", field: "Acciones", headerSort: false, download: false, hozAlign: "center", width: 105, formatter: function (c) {
                    var d = c.getData(), vig = d.Estado === "Al día" || d.Estado === "Atrasado";
                    return '<button type="button" class="btn btn-sm btn-outline-primary mr-1 ver-plan" title="Ver cuotas" aria-label="Ver cuotas" data-id="' + d.PlanId + '"><i class="bi bi-list-ol"></i></button>' +
                        (vig ? '<a class="btn btn-sm btn-primary mr-1" title="Cobrar" aria-label="Cobrar" href="/Pagos/NuevoPago?alumnoId=' + d.AlumnoId + '"><i class="bi bi-cash-coin"></i></a>' : '') +
                        (vig && cfg.puedeEditar ? '<button type="button" class="btn btn-sm btn-outline-danger cancelar-plan" title="Cancelar plan" aria-label="Cancelar plan" data-id="' + d.PlanId + '"><i class="bi bi-x-circle"></i></button>' : '');
                } }
            ]
        });
        tProm = GcTabla.crear({
            elemento: "#tabla-promesas", nombre: "promesas-pago", url: "/PlanesPago/PromesasAsync", archivo: "promesas-de-pago", tituloPdf: "Promesas de pago",
            vacio: "No hay promesas con este filtro.", buscarEn: ["Alumno", "Identidad", "Nivel", "Grado", "Nota"],
            filtroExtra: function (p) {
                var e = $("#f-estado-prom").val();
                return !e || (e === "porvencer" ? (p.Estado === "Pendiente" && p.DiasParaVencer <= 7) : p.Estado === e);
            },
            alCargar: function (f) { promesas = f; $("#n-promesas").text(f.length); kpis(); tProm && tProm.filtrar(); },
            columnas: [
                { title: "Alumno", field: "Alumno", minWidth: 130, formatter: celdaAlumno },
                { title: "Prometida", field: "FechaPrometida", width: 124, formatter: function (c) {
                    var d = c.getData(), t = Caja.fecha(c.getValue());
                    if (d.Estado === "Pendiente") t += '<div class="small ' + (d.DiasParaVencer <= 7 ? 'text-warning' : 'text-muted') + '">' + (d.DiasParaVencer === 0 ? 'es hoy' : 'en ' + d.DiasParaVencer + (d.DiasParaVencer === 1 ? ' día' : ' días')) + '</div>';
                    return '<div>' + t + '</div>'; }, accessorDownload: function (v) { return Caja.fecha(v); } },
                { title: "Monto", field: "Monto", gcDinero: true, width: 105, hozAlign: "right", sorter: "number", formatter: function (c) { return Caja.dinero(c.getValue()); } },
                { title: "Pagado", field: "Pagado", gcDinero: true, width: 105, hozAlign: "right", sorter: "number", formatter: function (c) { return '<span class="text-success">' + Caja.dinero(c.getValue()) + '</span>'; } },
                { title: "Estado", field: "Estado", width: 110, formatter: function (c) { return badge(c.getValue()); } },
                { title: "Nota", field: "Nota", minWidth: 100, formatter: function (c) { var d = c.getData(); return Caja.esc(d.Estado === "Cancelada" && d.MotivoCancelacion ? "Cancelada: " + d.MotivoCancelacion : (c.getValue() || "")); } },
                { title: "Registró", field: "Usuario", width: 117 },
                { title: "Acciones", field: "Acciones", headerSort: false, download: false, hozAlign: "center", width: 130, formatter: function (c) {
                    var d = c.getData(), abierta = d.Estado === "Pendiente";
                    return (abierta || d.Estado === "Incumplida" ? '<a class="btn btn-sm btn-primary mr-1" title="Cobrar" aria-label="Cobrar" href="/Pagos/NuevoPago?alumnoId=' + d.AlumnoId + '"><i class="bi bi-cash-coin"></i></a>' : '') +
                        (abierta && cfg.puedeEditar ? '<button type="button" class="btn btn-sm btn-outline-danger cancelar-prom" title="Cancelar promesa" aria-label="Cancelar promesa" data-id="' + d.PromesaId + '"><i class="bi bi-x-circle"></i></button>' : '');
                } }
            ]
        });
        $("#f-estado-plan").on("change", function () { tPlanes.filtrar(); });
        $("#f-estado-prom").on("change", function () { tProm.filtrar(); });
        $('a[data-toggle="tab"]').on("shown.bs.tab", function () { tPlanes.tabla.redraw(true); tProm.tabla.redraw(true); });
    }

    // ── Cuotas de un plan ──
    function verPlan(id) {
        var p = planes.filter(function (x) { return x.PlanId === id; })[0]; if (!p) return;
        $("#cuotas-titulo").text("Plan #" + p.PlanId + " · " + p.Alumno);
        $("#cuotas-info").html(Caja.dinero(p.MontoTotal) + " en " + p.NumCuotas + " cuotas · pagado " + Caja.dinero(p.Pagado) + " · " + badge(p.Estado) +
            (p.Notas ? '<br>' + Caja.esc(p.Notas) : '') + (p.MotivoCancelacion ? '<br>Cancelado: ' + Caja.esc(p.MotivoCancelacion) : "") +
            '<br><span class="small">Los pagos del alumno hechos desde ' + Caja.fecha(p.Creado) + ' se reparten en las cuotas, de la primera a la última.</span>');
        $("#cuotas-tbody").html((p.Cuotas || []).map(function (c) {
            return '<tr><td>' + c.Numero + '</td><td>' + Caja.fecha(c.Fecha) + '</td><td class="text-right">' + Caja.dinero(c.Monto) + '</td><td class="text-right">' + Caja.dinero(c.Abonado) + '</td><td>' + badge(c.Estado) + '</td></tr>';
        }).join(""));
        $("#modal-cuotas").modal("show");
    }

    // ── Alumnos ──
    function cargarAlumnos() {
        $.getJSON("/CuentasCobrar/AlumnosBuscarAsync").done(function (r) {
            alumnos = Caja.filas(r);
            $("#lista-alumnos").html(alumnos.map(function (a) {
                return '<option data-id="' + a.Alu_Id + '" value="' + Caja.esc(a.Alu_Nombre + " · " + (a.Per_Identidad || "")) + '"></option>';
            }).join(""));
            if (cfg.alumnoId > 0) { abrirPlan(cfg.alumnoId); }
        });
    }
    function idDe(txt) {
        txt = $.trim(txt || "");
        var op = $("#lista-alumnos option").filter(function () { return this.value === txt; })[0];
        return op ? parseInt($(op).data("id"), 10) : 0;
    }
    function deudaDe(id, $info, alCargar) {
        $info.text("Buscando la deuda…");
        $.getJSON("/CuentasCobrar/ListByAlumnoAsync", { alumnoId: id }).done(function (r) {
            var d = Caja.filas(r).reduce(function (s, c) { return s + (parseFloat(c.MontoPendiente) || 0); }, 0);
            $info.html(d > 0 ? 'Deuda pendiente: <strong>' + Caja.dinero(d) + '</strong>' : '<span class="text-danger">Este alumno no tiene deuda pendiente.</span>');
            if (alCargar) alCargar(d);
        });
    }
    function abrirPlan(alumnoId) {
        var a = alumnos.filter(function (x) { return x.Alu_Id === alumnoId; })[0];
        $("#plan-alumno").val(a ? a.Alu_Nombre + " · " + (a.Per_Identidad || "") : "");
        $("#plan-alumno").trigger("change");
        $("#modal-plan").modal("show");
    }

    // ── Plan nuevo ──
    var deudaPlan = 0;
    function totalPlan() {
        var t = 0; $("#plan-cuotas .c-monto").each(function () { t += parseFloat($(this).val()) || 0; });
        $("#plan-total").text(Caja.dinero(t)).toggleClass("text-danger", deudaPlan > 0 && t > deudaPlan + 0.001);
        return t;
    }
    function generarCuotas() {
        var monto = parseFloat($("#plan-monto").val()), n = parseInt($("#plan-n").val(), 10), prim = $("#plan-primera").val(), paso = parseInt($("#plan-frec").val(), 10);
        if (!monto || monto <= 0) { Caja.avisar("warning", "Escriba el monto a financiar."); return; }
        if (!n || n < 1 || n > 36) { Caja.avisar("warning", "El plan debe tener entre 1 y 36 cuotas."); return; }
        if (!prim) { Caja.avisar("warning", "Elija la fecha de la primera cuota."); return; }
        var base = Math.floor(monto / n * 100) / 100, filas = "", acum = 0;
        for (var i = 0; i < n; i++) {
            var f = new Date(prim + "T00:00:00");
            if (paso === 30) f.setMonth(f.getMonth() + i); else f.setDate(f.getDate() + paso * i);
            var m = i === n - 1 ? Math.round((monto - acum) * 100) / 100 : base;   // la última cuota absorbe los centavos
            acum += m;
            filas += '<tr><td>' + (i + 1) + '</td><td><input type="date" class="form-control form-control-sm c-fecha" value="' + Caja.iso(f) + '" /></td>' +
                '<td><input type="number" step="0.01" min="0.01" class="form-control form-control-sm text-right c-monto" value="' + m.toFixed(2) + '" /></td></tr>';
        }
        $("#plan-cuotas").html(filas); totalPlan();
    }
    function guardarPlan() {
        var id = idDe($("#plan-alumno").val());
        if (!id) { Caja.avisar("warning", "Elija un alumno de la lista."); return; }
        var cuotas = $("#plan-cuotas tr").map(function () {
            var f = $(this).find(".c-fecha").val(), m = parseFloat($(this).find(".c-monto").val());
            return f ? { Fecha: f, Monto: m } : null;
        }).get();
        if (!cuotas.length) { Caja.avisar("warning", "Genere las cuotas del plan."); return; }
        enviar("/PlanesPago/CrearPlanAsync", { AlumnoId: id, Cuotas: cuotas, Notas: $.trim($("#plan-notas").val()) }, "#plan-guardar", "#modal-plan", "Plan de pago creado.");
    }
    function enviar(url, datos, btn, modal, exito) {
        var $b = $(btn).prop("disabled", true);
        $.ajax({ url: url, type: "POST", contentType: "application/json", data: JSON.stringify(datos), headers: { RequestVerificationToken: token() } })
            .done(function () { $(modal).modal("hide"); Caja.avisar("success", exito); tPlanes.recargar && tPlanes.recargar(); tProm.recargar && tProm.recargar(); })
            .fail(function (xhr) { Caja.avisar("error", Caja.errorDe(xhr)); })
            .always(function () { $b.prop("disabled", false); });
    }

    function eventos() {
        $("#btn-nuevo-plan").on("click", function () {
            $("#plan-alumno, #plan-monto, #plan-notas").val(""); $("#plan-n").val(3); $("#plan-deuda").text("Elija un alumno de la lista.");
            var m = new Date(); m.setDate(m.getDate() + 7); $("#plan-primera").val(Caja.iso(m));
            $("#plan-cuotas").html('<tr><td colspan="3" class="text-center text-muted">Genere las cuotas; luego puede cambiar cada fecha y monto.</td></tr>'); totalPlan();
            $("#modal-plan").modal("show");
        });
        $("#plan-alumno").on("change", function () {
            var id = idDe($(this).val()); deudaPlan = 0;
            if (id) deudaDe(id, $("#plan-deuda"), function (d) { deudaPlan = d; if (!$("#plan-monto").val()) $("#plan-monto").val(d.toFixed(2)); });
        });
        $("#plan-generar").on("click", generarCuotas);
        $("#plan-cuotas").on("input", ".c-monto", totalPlan);
        $("#plan-guardar").on("click", guardarPlan);

        $("#btn-nueva-promesa").on("click", function () {
            $("#prom-alumno, #prom-monto, #prom-nota").val(""); $("#prom-deuda").text("Elija un alumno de la lista.");
            var m = new Date(); m.setDate(m.getDate() + 7); $("#prom-fecha").val(Caja.iso(m));
            $("#modal-promesa").modal("show");
        });
        $("#prom-alumno").on("change", function () {
            var id = idDe($(this).val());
            if (id) deudaDe(id, $("#prom-deuda"), function (d) { if (!$("#prom-monto").val() && d > 0) $("#prom-monto").val(d.toFixed(2)); });
        });
        $("#prom-guardar").on("click", function () {
            var id = idDe($("#prom-alumno").val());
            if (!id) { Caja.avisar("warning", "Elija un alumno de la lista."); return; }
            enviar("/PlanesPago/CrearPromesaAsync", { AlumnoId: id, Fecha: $("#prom-fecha").val(), Monto: parseFloat($("#prom-monto").val()) || 0, Nota: $.trim($("#prom-nota").val()) },
                "#prom-guardar", "#modal-promesa", "Promesa registrada.");
        });

        $("#tabla-planes").on("click", ".ver-plan", function () { verPlan($(this).data("id")); });
        $("#tabla-planes").on("click", ".cancelar-plan", function () { cancelando = { tipo: "plan", id: $(this).data("id") }; $("#cancelar-titulo").text("Cancelar plan #" + cancelando.id); $("#cancelar-motivo").val(""); $("#modal-cancelar").modal("show"); });
        $("#tabla-promesas").on("click", ".cancelar-prom", function () { cancelando = { tipo: "prom", id: $(this).data("id") }; $("#cancelar-titulo").text("Cancelar promesa"); $("#cancelar-motivo").val(""); $("#modal-cancelar").modal("show"); });
        $("#cancelar-ok").on("click", function () {
            var motivo = $.trim($("#cancelar-motivo").val());
            if (!motivo) { Caja.avisar("warning", "Escriba el motivo."); return; }
            if (cancelando.tipo === "plan") enviar("/PlanesPago/CancelarPlanAsync", { PlanId: cancelando.id, Motivo: motivo }, "#cancelar-ok", "#modal-cancelar", "Plan cancelado.");
            else enviar("/PlanesPago/CancelarPromesaAsync", { PromesaId: cancelando.id, Motivo: motivo }, "#cancelar-ok", "#modal-cancelar", "Promesa cancelada.");
        });
    }

    return {
        init: function (c) {
            cfg = c || {};
            $(function () { tablas(); if (cfg.puedeEditar) { eventos(); cargarAlumnos(); } else { eventos(); } });
        }
    };
})();
