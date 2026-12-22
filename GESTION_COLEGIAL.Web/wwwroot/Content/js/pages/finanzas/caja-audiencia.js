/**
 * Selector de alumnos por Nivel → Grado → Sección (en cascada). Usado por Pagos masivos,
 * Cargos masivos y Estados de cuenta en lote.
 *   var aud = CajaAudiencia.iniciar({ nivel: "#a-nivel", grado: "#a-grado", seccion: "#a-seccion", alCambiar: fn });
 *   aud.filtro()  -> { NivelId, GradoId, SeccionId }   aud.texto() -> "Educación media · Décimo · A"
 * Cada lista arranca deshabilitada hasta que la anterior tenga valor; al cambiar una, las de abajo se limpian y se recargan.
 */
var CajaAudiencia = (function () {
    var URL = "/CajaCobros/OpcionesAsync";

    function llenar($sel, lista, todos) {
        $sel.html('<option value="">' + todos + '</option>' + (lista || []).map(function (o) {
            return '<option value="' + o.Id + '">' + Caja.esc(o.Nombre) + '</option>';
        }).join(""));
    }

    function iniciar(op) {
        var $n = $(op.nivel), $g = $(op.grado), $s = $(op.seccion);
        function avisar() { if (op.alCambiar) op.alCambiar(); }
        function pedir(datos, ok) {
            $.getJSON(URL, datos).done(function (r) { ok((r && r.data) || {}); })
             .fail(function (xhr) { Caja.avisar("error", Caja.errorDe(xhr)); });
        }
        llenar($g, [], "Todos los grados"); llenar($s, [], "Todas las secciones");
        $g.prop("disabled", true); $s.prop("disabled", true);
        pedir({}, function (d) { llenar($n, d.Niveles, "Todos los niveles"); });

        $n.on("change", function () {
            llenar($g, [], "Todos los grados"); llenar($s, [], "Todas las secciones");
            $g.prop("disabled", true); $s.prop("disabled", true);
            if (!$n.val()) { avisar(); return; }
            pedir({ nivelId: $n.val() }, function (d) { llenar($g, d.Grados, "Todos los grados"); $g.prop("disabled", false); avisar(); });
        });
        $g.on("change", function () {
            llenar($s, [], "Todas las secciones"); $s.prop("disabled", true);
            if (!$g.val()) { avisar(); return; }
            pedir({ nivelId: $n.val(), gradoId: $g.val() }, function (d) { llenar($s, d.Secciones, "Todas las secciones"); $s.prop("disabled", false); avisar(); });
        });
        $s.on("change", avisar);

        function num(v) { return v ? parseInt(v, 10) : null; }
        return {
            filtro: function () { return { NivelId: num($n.val()), GradoId: num($g.val()), SeccionId: num($s.val()) }; },
            texto: function () {
                var p = [];
                if ($n.val()) p.push($n.find("option:selected").text());
                if ($g.val()) p.push($g.find("option:selected").text());
                if ($s.val()) p.push("Sección " + $s.find("option:selected").text());
                return p.length ? p.join(" · ") : "Todo el colegio";
            }
        };
    }
    return { iniciar: iniciar };
})();
