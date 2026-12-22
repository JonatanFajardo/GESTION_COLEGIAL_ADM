/* Bitácora de actividad y accesos, con filtros y exportación (GcTabla). */
(function () {
    function esc(t) { return $("<div>").text(t == null ? "" : t).html(); }
    function fecha(v) {
        if (!v) return "—";
        var d = new Date(v);
        return d.toLocaleDateString("es-HN") + " " + d.toLocaleTimeString("es-HN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    }
    function qs(o) {
        return Object.keys(o).filter(function (k) { return o[k]; }).map(function (k) { return k + "=" + encodeURIComponent(o[k]); }).join("&");
    }

    // ───── Actividad ─────
    var $act = $("#tabla-bitacora");
    function urlAct() {
        return $act.data("url") + "?" + qs({ desde: $("#act-desde").val(), hasta: $("#act-hasta").val(), usuId: $("#act-usuario").val(), accion: $("#act-accion").val() });
    }
    var tAct = GcTabla.crear({
        elemento: "#tabla-bitacora", nombre: "bitacora", url: urlAct(),
        archivo: "bitacora", tituloPdf: "Bitácora de actividad",
        buscarEn: ["Usu_Name", "Bit_Accion", "Bit_Tabla", "Bit_Descripcion", "Bit_Ip"],
        vacio: "No hay actividad con estos filtros.",
        columnas: [
            { title: "Fecha", field: "Bit_Fecha", width: 160, formatter: function (c) { return fecha(c.getValue()); }, accessorDownload: function (v) { return fecha(v); } },
            { title: "Usuario", field: "Usu_Name", width: 130 },
            { title: "Acción", field: "Bit_Accion", minWidth: 190 },
            { title: "Tabla", field: "Bit_Tabla", minWidth: 150, formatter: function (c) { return esc(c.getValue() || "—"); } },
            { title: "Detalle", field: "Bit_Descripcion", minWidth: 170, formatter: function (c) { return esc(c.getValue() || "—"); } },
            { title: "IP", field: "Bit_Ip", width: 120, formatter: function (c) { return esc(c.getValue() || "—"); } }
        ]
    });
    $("#act-filtrar").on("click", function () { tAct.tabla.setData(urlAct()); });

    $.getJSON($act.data("url-filtros")).done(function (r) {
        (r.acciones || []).forEach(function (a) { $("#act-accion").append($("<option>").val(a.Bit_Accion).text(a.Bit_Accion + " (" + a.Total + ")")); });
        (r.usuarios || []).forEach(function (u) { $("#act-usuario").append($("<option>").val(u.Usu_Id).text(u.Usu_Name)); });
    });

    // ───── Accesos (se arma al abrir la pestaña) ─────
    var tAcc = null;
    var $acc = $("#tabla-accesos");
    function urlAcc() {
        return $acc.data("url") + "?" + qs({ desde: $("#acc-desde").val(), hasta: $("#acc-hasta").val(), usuario: $("#acc-usuario").val(), resultado: $("#acc-resultado").val() });
    }
    function insignia(r) {
        var clase = r === "Exitoso" ? "badge-success" : r === "Bloqueado" ? "badge-warning" : "badge-danger";
        return '<span class="badge ' + clase + '">' + esc(r) + "</span>";
    }
    function crearAccesos() {
        if (tAcc) return;
        tAcc = GcTabla.crear({
            elemento: "#tabla-accesos", nombre: "accesos", url: urlAcc(),
            archivo: "accesos", tituloPdf: "Accesos al sistema",
            buscarEn: ["Acc_Usuario", "Acc_Ip", "Acc_Motivo", "Acc_Resultado"],
            vacio: "No hay accesos con estos filtros.",
            columnas: [
                { title: "Fecha", field: "Acc_Fecha", width: 160, formatter: function (c) { return fecha(c.getValue()); }, accessorDownload: function (v) { return fecha(v); } },
                { title: "Usuario", field: "Acc_Usuario", width: 130 },
                { title: "Resultado", field: "Acc_Resultado", width: 110, formatter: function (c) { return insignia(c.getValue()); } },
                { title: "Motivo", field: "Acc_Motivo", minWidth: 150, formatter: function (c) { return esc(c.getValue() || "—"); } },
                { title: "IP", field: "Acc_Ip", width: 120, formatter: function (c) { return esc(c.getValue() || "—"); } },
                { title: "Navegador", field: "Acc_Agente", minWidth: 180, formatter: function (c) { return '<span class="small" title="' + esc(c.getValue()) + '">' + esc((c.getValue() || "—").substring(0, 60)) + "</span>"; } }
            ]
        });
    }
    $("#tab-acc").on("shown.bs.tab", crearAccesos);
    $("#acc-filtrar").on("click", function () { crearAccesos(); tAcc.tabla.setData(urlAcc()); });
})();
