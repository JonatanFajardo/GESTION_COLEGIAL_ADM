/** Presupuesto del año: montos por categoría de gasto y por concepto de pago, al lado de lo real. */
$(function () {
    var $app = $("#pre-app");
    var PUEDE = String($app.attr("data-puede-editar")) === "1";
    var esc = Caja.esc, dinero = Caja.dinero;
    var estado = { filas: [], categorias: [], conceptos: [] };

    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }
    function enviar(url, datos) {
        return $.ajax({
            url: url, type: "POST", contentType: "application/json; charset=utf-8",
            data: JSON.stringify(datos), headers: { RequestVerificationToken: token() }, dataType: "json"
        });
    }
    function error($p, texto) { if (!texto) $p.attr("hidden", true).text(""); else $p.text(texto).removeAttr("hidden"); }
    function anio() { return +$("#pre-anio").val(); }
    function trim() { return +$("#pre-trim").val() || 0; }
    var TXT_TRIM = { 1: "1.er trimestre", 2: "2.º trimestre", 3: "3.er trimestre", 4: "4.º trimestre" };
    function vacio(texto) { return '<tr><td colspan="7" class="text-center text-muted py-4">' + esc(texto) + "</td></tr>"; }
    function pct(v) { return v === null || v === undefined ? "—" : (+v).toLocaleString("es-HN", { maximumFractionDigits: 1 }) + " %"; }

    var TXT_ESTADO = { "excedido": "Excedido", "alerta": "Cerca del límite", "ok": "Dentro del plan", "cumplido": "Meta cumplida", "en-curso": "En curso", "anual": "Presupuesto del año", "sin-presupuesto": "Sin presupuesto" };
    // Excel / PDF de lo que se está viendo: presupuestado, real, diferencia y % por categoría y concepto.
    function opcionesExportar() {
        var periodo = trim() ? TXT_TRIM[trim()] + " de " + anio() : "Año " + anio();
        var filas = estado.filas.map(function (f) {
            var gasto = f.Pre_Tipo === "G";
            return [gasto ? "Gasto" : "Ingreso", f.Nombre, f.TienePresupuesto ? +f.Presupuestado : "", +f.RealMonto,
                    f.TienePresupuesto ? (gasto ? +f.Presupuestado - +f.RealMonto : +f.RealMonto - +f.Presupuestado) : "",
                    f.PorcentajeUsado === null || f.PorcentajeUsado === undefined ? "" : (+f.PorcentajeUsado).toFixed(1) + " %", TXT_ESTADO[f.Estado] || ""];
        });
        return { archivo: "presupuesto-" + anio() + (trim() ? "-t" + trim() : ""), titulo: "Presupuesto contra lo real", subtitulo: periodo,
                 columnas: [{ t: "Tipo" }, { t: "Categoría o concepto" }, { t: "Presupuestado", dinero: true }, { t: "Real (gastado o cobrado)", dinero: true },
                            { t: "Disponible (gasto) / sobre la meta (ingreso)", dinero: true }, { t: "% usado o cobrado", num: true }, { t: "Estado" }],
                 filas: filas };
    }
    if (window.GcExportar) GcExportar.barra("#pre-exportar", opcionesExportar);

    var ESTADOS = {
        "excedido": '<span class="badge badge-danger">Excedido</span>',
        "alerta": '<span class="badge badge-warning">Cerca del límite</span>',
        "ok": '<span class="badge badge-success">Dentro del plan</span>',
        "cumplido": '<span class="badge badge-success">Meta cumplida</span>',
        "en-curso": '<span class="badge badge-info">En curso</span>',
        "anual": '<span class="badge badge-secondary" title="Este monto se definió para todo el año: se compara en «Todo el año»">Presupuesto del año</span>',
        "sin-presupuesto": '<span class="badge badge-secondary">Sin presupuesto</span>'
    };
    function barra(f) {
        if (!f.TienePresupuesto || f.PorcentajeUsado === null) return '<span class="text-muted small">—</span>';
        var p = Math.min(+f.PorcentajeUsado, 100);
        var color = f.Pre_Tipo === "G"
            ? (f.Estado === "excedido" ? "bg-danger" : f.Estado === "alerta" ? "bg-warning" : "bg-success")
            : (f.Estado === "cumplido" ? "bg-success" : "bg-info");
        return '<div class="progress"><div class="progress-bar ' + color + '" role="progressbar" style="width:' + p.toFixed(1) + '%"></div></div>' +
            '<div class="small text-muted">' + pct(f.PorcentajeUsado) + (f.Pre_Tipo === "G" ? " usado" : " cobrado") + "</div>";
    }
    function acciones(f, i) {
        var b = "";
        if (f.Pre_Id) b += '<button type="button" class="btn btn-sm btn-outline-primary mr-1 pre-historial" data-i="' + i + '" title="Historial" aria-label="Historial"><i class="bi bi-clock-history"></i></button>';
        if (PUEDE) {
            b += '<button type="button" class="btn btn-sm btn-outline-primary mr-1 pre-editar" data-i="' + i + '" title="' + (f.Pre_Id ? "Cambiar monto" : "Poner monto") + '" aria-label="Cambiar monto"><i class="bi bi-pencil"></i></button>';
            if (f.Pre_Id) b += '<button type="button" class="btn btn-sm btn-outline-danger pre-quitar" data-i="' + i + '" title="Quitar del presupuesto" aria-label="Quitar del presupuesto"><i class="bi bi-trash"></i></button>';
        }
        return '<div class="d-flex justify-content-center">' + (b || '<span class="text-muted small">—</span>') + "</div>";
    }

    // En el año completo, lo que se definió por trimestres lo dice; en un trimestre, lo definido por año también.
    function etiquetaPeriodo(f) {
        if (!trim() && f.TipoPresupuesto === "trimestres") return ' <span class="badge badge-light-info ml-1">por trimestre</span>';
        return "";
    }

    function pintar() {
        var g = [], ing = [];
        estado.filas.forEach(function (f, i) { (f.Pre_Tipo === "G" ? g : ing).push(i); });

        var html = g.map(function (i) {
            var f = estado.filas[i], disp = f.Presupuestado - f.RealMonto;
            return "<tr><td><div class=\"font-weight-bold\">" + esc(f.Nombre) + etiquetaPeriodo(f) + "</div>" + (f.Pre_Nota ? '<div class="small text-muted">' + esc(f.Pre_Nota) + "</div>" : "") + "</td>" +
                '<td class="egr-num">' + (f.TienePresupuesto ? dinero(f.Presupuestado) : "—") + "</td>" +
                '<td class="egr-num">' + dinero(f.RealMonto) + "</td>" +
                '<td class="egr-num ' + (f.TienePresupuesto && disp < 0 ? "text-danger font-weight-bold" : "") + '">' +
                    (f.TienePresupuesto ? (disp < 0 ? "Excede " + dinero(-disp) : dinero(disp)) : "—") + "</td>" +
                '<td class="egr-barra">' + barra(f) + "</td><td>" + (ESTADOS[f.Estado] || "") + "</td><td>" + acciones(f, i) + "</td></tr>";
        }).join("");
        $("#pre-gastos").html(html || vacio(PUEDE ? "Todavía no hay presupuesto de gastos ni gastos en este año. Use «Agregar o cambiar monto»." : "Todavía no hay presupuesto de gastos ni gastos en este año."));

        html = ing.map(function (i) {
            var f = estado.filas[i], falta = f.Presupuestado - f.RealMonto;
            return "<tr><td><div class=\"font-weight-bold\">" + esc(f.Nombre) + etiquetaPeriodo(f) + "</div>" + (f.Pre_Nota ? '<div class="small text-muted">' + esc(f.Pre_Nota) + "</div>" : "") + "</td>" +
                '<td class="egr-num">' + (f.TienePresupuesto ? dinero(f.Presupuestado) : "—") + "</td>" +
                '<td class="egr-num">' + dinero(f.RealMonto) + "</td>" +
                '<td class="egr-num">' + (f.TienePresupuesto ? (falta > 0 ? dinero(falta) : "Cumplido") : "—") + "</td>" +
                '<td class="egr-barra">' + barra(f) + "</td><td>" + (ESTADOS[f.Estado] || "") + "</td><td>" + acciones(f, i) + "</td></tr>";
        }).join("");
        $("#pre-ingresos").html(html || vacio("Todavía no hay presupuesto de ingresos ni cobros en este año."));

        // Indicadores
        var plan = 0, gastado = 0, gastadoConPlan = 0, planIng = 0, cobrado = 0, cobradoConPlan = 0, alerta = 0, excedido = 0, sinPlan = 0;
        estado.filas.forEach(function (f) {
            if (f.Pre_Tipo === "G") {
                gastado += +f.RealMonto;
                if (f.TienePresupuesto) { plan += +f.Presupuestado; gastadoConPlan += +f.RealMonto; } else if (f.Estado !== "anual") sinPlan++;
                if (f.Estado === "alerta") alerta++;
                if (f.Estado === "excedido") excedido++;
            } else { cobrado += +f.RealMonto; if (f.TienePresupuesto) { planIng += +f.Presupuestado; cobradoConPlan += +f.RealMonto; } }
        });
        $("#k-plan").text(dinero(plan));
        $("#k-plan-nota").text(sinPlan ? (sinPlan === 1 ? "1 categoría gastó sin presupuesto" : sinPlan + " categorías gastaron sin presupuesto") : "Todas las categorías con gasto tienen presupuesto");
        $("#k-gastado").text(dinero(gastado));
        var p = plan > 0 ? gastadoConPlan * 100 / plan : null;
        $("#k-gastado-barra").css("width", (p === null ? 0 : Math.min(p, 100)).toFixed(1) + "%");
        $("#k-gastado-nota").text(p === null ? "Sin presupuesto de gastos" : pct(p) + " del presupuesto (en categorías con monto)");
        $("#k-cobrado").text(dinero(cobrado));
        $("#k-cobrado-nota").text(planIng > 0 ? pct(cobradoConPlan * 100 / planIng) + " de " + dinero(planIng) + " presupuestados (en conceptos con monto)" : "Sin presupuesto de ingresos");
        $("#k-alerta").text(alerta + excedido);
        $("#k-alerta-nota").text(excedido + (excedido === 1 ? " excedida" : " excedidas") + " · " + alerta + " cerca del límite (90 %)");
    }

    function cargar() {
        var a = anio();
        if (!(a >= 2000 && a <= 2100)) return;
        try { history.replaceState(null, "", location.pathname + "?anio=" + a); } catch (e) { /* sin historial */ }
        $("#pre-gastos, #pre-ingresos").html(vacio("Cargando…"));
        $.getJSON("/Presupuesto/EjecucionAsync", { anio: a, trimestre: trim() || "" }).done(function (r) {
            estado.filas = Caja.filas(r).map(function (f) {
                f.Presupuestado = +f.Presupuestado; f.RealMonto = +f.RealMonto; return f;
            });
            pintar();
        }).fail(function () { $("#pre-gastos, #pre-ingresos").html(vacio("No se pudo cargar el presupuesto.")); });
    }
    $("#pre-anio, #pre-trim").on("change", cargar);
    cargar();

    /* ───────────── escribir o revisar ───────────── */

    function cargarCatalogos() {
        if (estado.categorias.length || estado.conceptos.length) return $.Deferred().resolve().promise();
        return $.when(
            $.getJSON("/Presupuesto/CategoriasAsync", { anio: anio() }).done(function (r) { estado.categorias = Caja.filas(r); }),
            $.getJSON("/Presupuesto/ConceptosAsync").done(function (r) { estado.conceptos = Caja.filas(r).filter(function (c) { return !c.EsEliminado; }); })
        );
    }
    function tipo() { return $("input[name=pre-tipo]:checked").val(); }
    function pintarOpciones(refId) {
        var g = tipo() === "G";
        $("#pre-ref-label").html((g ? "Categoría de gasto" : "Concepto de pago") + ' <span class="text-danger">*</span>');
        var ops = g
            ? estado.categorias.filter(function (c) { return c.Cga_EsActiva || c.Cga_Id === refId; })
                .map(function (c) { return '<option value="' + c.Cga_Id + '">' + esc((c.Cga_Codigo ? c.Cga_Codigo + " · " : "") + c.Cga_Nombre) + "</option>"; })
            : estado.conceptos.map(function (c) { return '<option value="' + c.ConceptoPagoId + '">' + esc(c.Descripcion) + "</option>"; });
        $("#pre-ref").html('<option value="">Elija…</option>' + ops.join("")).val(refId || "");
        pintarActual();
    }
    function periodo() { return +$("#pre-periodo").val() || 0; }
    function pintarActual() {
        $("#pre-monto-label").html((periodo() ? "Monto del " + TXT_TRIM[periodo()] : "Monto para todo el año") + ' (L) <span class="text-danger">*</span>');
        var f = periodo() === trim()
            ? estado.filas.filter(function (x) { return x.Pre_Tipo === tipo() && String(x.RefId) === $("#pre-ref").val(); })[0] : null;
        $("#pre-actual").text(f && f.TienePresupuesto ? "Monto actual: " + dinero(f.Presupuestado) + (tipo() === "G" ? " · gastado " : " · cobrado ") + dinero(f.RealMonto)
            : (f ? (tipo() === "G" ? "Sin monto todavía · gastado " : "Sin monto todavía · cobrado ") + dinero(f.RealMonto) : ""));
    }
    function abrir(f) {
        cargarCatalogos().always(function () {
            $("#pre-modal-titulo").text("Presupuesto " + anio());
            $(f && f.Pre_Tipo === "I" ? "#pre-tipo-i" : "#pre-tipo-g").prop("checked", true);
            pintarOpciones(f ? f.RefId : 0);
            $("#pre-periodo").val(f ? (f.TipoPresupuesto === "anual" ? "" : (trim() || (f.TipoPresupuesto === "trimestres" ? "1" : ""))) : (trim() || ""));
            pintarActual();
            $("#pre-monto").val(f && f.TienePresupuesto && (trim() || f.TipoPresupuesto !== "trimestres") ? f.Presupuestado.toFixed(2) : "");
            $("#pre-nota").val(f ? f.Pre_Nota || "" : "");
            error($("#pre-error"), "");
            $("#pre-modal").modal("show");
        });
    }
    $("#pre-nuevo").on("click", function () { abrir(null); });
    $("input[name=pre-tipo]").on("change", function () { pintarOpciones(0); });
    $("#pre-ref, #pre-periodo").on("change", pintarActual);
    $("#pre-gastos, #pre-ingresos").on("click", ".pre-editar", function () { abrir(estado.filas[$(this).data("i")]); });

    $("#pre-guardar").on("click", function () {
        var $b = $(this), $e = $("#pre-error"), montoTxt = $("#pre-monto").val();
        var datos = { Anio: anio(), Tipo: tipo(), RefId: +$("#pre-ref").val() || 0, Monto: parseFloat(montoTxt), Nota: $.trim($("#pre-nota").val()), Trimestre: periodo() || null };
        if (!datos.RefId) { error($e, datos.Tipo === "G" ? "Elija la categoría de gasto." : "Elija el concepto de pago."); return; }
        if (montoTxt === "" || isNaN(datos.Monto) || datos.Monto < 0) { error($e, "Escriba el monto (cero o más)."); return; }
        $b.prop("disabled", true);
        enviar("/Presupuesto/GuardarAsync", datos).done(function (r) {
            if (r && r.success) { $("#pre-modal").modal("hide"); Caja.avisar("success", r.message); cargar(); return; }
            error($e, (r && r.message) || "No se pudo guardar el presupuesto.");
        }).fail(function (x) { error($e, Caja.errorDe(x)); }).always(function () { $b.prop("disabled", false); });
    });

    /* ───────────── quitar / historial ───────────── */

    $("#pre-gastos, #pre-ingresos").on("click", ".pre-quitar", function () {
        var f = estado.filas[$(this).data("i")];
        var pregunta = "¿Quitar el presupuesto de «" + f.Nombre + "» (" + dinero(f.Presupuestado) + ")? Lo " + (f.Pre_Tipo === "G" ? "gastado" : "cobrado") + " se queda registrado.";
        var seguir = function () {
            enviar("/Presupuesto/QuitarAsync", { Pre_Id: f.Pre_Id }).done(function (r) {
                Caja.avisar(r && r.success ? "success" : "error", (r && r.message) || "No se pudo quitar.");
                cargar();
            }).fail(function (x) { Caja.avisar("error", Caja.errorDe(x)); });
        };
        if (window.Swal) Swal.fire({ icon: "warning", title: "Quitar del presupuesto", text: pregunta, showCancelButton: true, confirmButtonText: "Quitar", cancelButtonText: "Cancelar" })
            .then(function (x) { if (x.isConfirmed || x.value) seguir(); });
        else if (window.confirm(pregunta)) seguir();
    });

    var ACCIONES = { creado: "Se puso el monto", revisado: "Se cambió", quitado: "Se quitó" };
    $("#pre-gastos, #pre-ingresos").on("click", ".pre-historial", function () {
        var f = estado.filas[$(this).data("i")];
        $("#pre-historial-titulo").text("Historial · " + f.Nombre);
        var $h = $("#pre-historial").html('<li class="text-muted">Cargando…</li>');
        $.getJSON("/Presupuesto/HistorialAsync", { id: f.Pre_Id }).done(function (r) {
            var filas = Caja.filas(r);
            $h.html(filas.length ? filas.map(function (x) {
                return "<li><div><strong>" + esc(ACCIONES[x.Ehi_Accion] || x.Ehi_Accion) + '</strong> · <span class="text-muted small">' +
                    esc(Caja.fechaHora(x.Ehi_Fecha)) + " · " + esc(x.Usuario || "—") + "</span></div>" +
                    (x.Ehi_Detalle ? '<div class="small">' + esc(x.Ehi_Detalle) + "</div>" : "") + "</li>";
            }).join("") : '<li class="text-muted">Sin cambios registrados.</li>');
        }).fail(function () { $h.html('<li class="text-danger">No se pudo cargar el historial.</li>'); });
        $("#pre-modal-historial").modal("show");
    });

});
