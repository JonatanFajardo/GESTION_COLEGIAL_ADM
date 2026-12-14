/* Carnets y etiquetas: elegir alumnos (nivel > grado > sección), elegir qué imprimir y armar las hojas
   en la misma página. Solo imprime: no guarda nada. */
(function ($) {
    "use strict";

    var $app = $("#cn-app");
    if (!$app.length) return;

    var COLEGIO = String($app.data("colegio") || "").trim() || "Colegio";
    var DIRECCION = String($app.data("direccion") || "").trim();
    var POR_HOJA = { carnet: 8, etiqueta: 30 };

    var $nivel = $("#cn-nivel"), $grado = $("#cn-grado"), $seccion = $("#cn-seccion"), $buscar = $("#cn-buscar");
    var filas = [];        // todos los alumnos matriculados del año activo
    var visibles = [];     // los que pasan los filtros
    var elegidos = {};     // Alu_Id -> true

    function esc(s) {
        return String(s === null || s === undefined ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function num(v) { var n = parseInt(v, 10); return isNaN(n) ? null : n; }
    function limpio(v) { return String(v === null || v === undefined ? "" : v).trim(); }
    function sinTildes(s) { return limpio(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }

    /* 0516194743168 -> 0516-1947-43168 (si no son 13 dígitos se deja tal cual). */
    function identidad(v) {
        var d = limpio(v).replace(/\D/g, "");
        return d.length === 13 ? d.slice(0, 4) + "-" + d.slice(4, 8) + "-" + d.slice(8) : limpio(v);
    }
    function telefono(v) {
        var d = limpio(v).replace(/\D/g, "");
        return d.length === 8 ? d.slice(0, 4) + "-" + d.slice(4) : limpio(v);
    }
    function dia(v) {
        var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
        return m ? m[3] + "/" + m[2] + "/" + m[1] : "";
    }
    function iniciales(f) {
        var a = limpio(f.Nombres).charAt(0), b = limpio(f.Apellidos).charAt(0);
        return (a + b).toUpperCase() || "?";
    }
    function gradoSeccion(f) {
        var g = limpio(f.Grado);
        if (!g) return "Sin grado";
        return g + (limpio(f.Seccion) ? " · Sección " + limpio(f.Seccion) : "");
    }

    /* ── Recordar solo el teléfono del colegio (comodidad; la página sirve sin esto) ── */
    var CLAVE = "gc-carnets-telefono";
    try { $("#cn-tel").val(window.localStorage.getItem(CLAVE) || ""); } catch (e) { /* sin almacenamiento */ }
    $("#cn-tel").on("change", function () {
        try { window.localStorage.setItem(CLAVE, $(this).val().trim()); } catch (e) { /* sin almacenamiento */ }
    });

    /* ═══════════════ Filtros en cascada: Nivel > Grado > Sección ═══════════════ */
    function llenar($select, items, conPadre, vacioConPadre, vacioSinPadre) {
        $select.empty().append($("<option>", { value: "", text: conPadre ? vacioConPadre : vacioSinPadre }));
        if (conPadre) {
            var vistos = {};
            items.forEach(function (it) {
                if (it.v === null || it.v === undefined || vistos[it.v]) return;
                vistos[it.v] = true;
                $select.append($("<option>", { value: it.v, text: it.t || "—" }));
            });
        }
        $select.prop("disabled", !conPadre);
    }
    function llenarNiveles() {
        var items = filas.slice().sort(function (a, b) { return (a.Niv_Id || 0) - (b.Niv_Id || 0); })
            .map(function (f) { return { v: f.Niv_Id, t: f.Nivel }; });
        llenar($nivel, items, items.length > 0, "Todos los niveles", "Todos los niveles");
    }
    function llenarGrados() {
        var niv = num($nivel.val());
        var items = filas.filter(function (f) { return f.Niv_Id === niv; })
            .sort(function (a, b) { return (a.Cun_Id || 0) - (b.Cun_Id || 0); })
            .map(function (f) { return { v: f.Cun_Id, t: f.Grado }; });
        llenar($grado, items, niv !== null, "Todos los grados", "Elija un nivel primero");
    }
    function llenarSecciones() {
        var niv = num($nivel.val()), cun = num($grado.val());
        var items = filas.filter(function (f) { return f.Niv_Id === niv && f.Cun_Id === cun; })
            .sort(function (a, b) { return limpio(a.Seccion).localeCompare(limpio(b.Seccion), "es"); })
            .map(function (f) { return { v: f.Sec_Id, t: f.Seccion }; });
        llenar($seccion, items, cun !== null, "Todas las secciones", "Elija un grado primero");
    }

    $nivel.on("change", function () { llenarGrados(); llenarSecciones(); filtrar(); });
    $grado.on("change", function () { llenarSecciones(); filtrar(); });
    $seccion.on("change", filtrar);
    $buscar.on("input", filtrar);

    /* ═══════════════ Lista con casillas ═══════════════ */
    function filtrar() {
        var niv = num($nivel.val()), cun = num($grado.val()), sec = num($seccion.val());
        var q = sinTildes($buscar.val()), qDig = q.replace(/\D/g, "");
        visibles = filas.filter(function (f) {
            if (niv !== null && f.Niv_Id !== niv) return false;
            if (cun !== null && f.Cun_Id !== cun) return false;
            if (sec !== null && f.Sec_Id !== sec) return false;
            if (!q) return true;
            return sinTildes(f.Alumno).indexOf(q) >= 0 || (qDig && limpio(f.Identidad).replace(/\D/g, "").indexOf(qDig) >= 0);
        });
        pintarLista();
    }

    function pintarLista() {
        var html = visibles.map(function (f) {
            var marcado = elegidos[f.Alu_Id] ? " checked" : "";
            return '<tr data-id="' + f.Alu_Id + '"><td class="cn-col-marca"><div class="custom-control custom-checkbox">'
                + '<input type="checkbox" class="custom-control-input cn-marca" id="cn-a' + f.Alu_Id + '" value="' + f.Alu_Id + '"' + marcado + ' />'
                + '<label class="custom-control-label" for="cn-a' + f.Alu_Id + '"><span class="sr-only">Elegir a ' + esc(f.Alumno) + '</span></label></div></td>'
                + "<td>" + esc(f.Alumno) + "</td><td>" + esc(gradoSeccion(f)) + "</td><td>" + esc(identidad(f.Identidad) || "—") + "</td></tr>";
        }).join("");
        $("#cn-filas").html(html || '<tr><td colspan="4" class="text-center text-muted py-4">Ningún alumno coincide con los filtros.</td></tr>');
        actualizar();
    }

    function totalElegidos() { return Object.keys(elegidos).length; }

    function actualizar() {
        var n = totalElegidos();
        var enVista = visibles.filter(function (f) { return elegidos[f.Alu_Id]; }).length;
        $("#cn-contador").text(filas.length
            ? n + " elegido" + (n === 1 ? "" : "s") + " · " + visibles.length + " a la vista de " + filas.length
            : "No hay alumnos matriculados en el año activo.");
        $("#cn-limpiar").prop("hidden", n === 0);
        var todos = $("#cn-todos");
        todos.prop("checked", visibles.length > 0 && enVista === visibles.length);
        todos.prop("indeterminate", enVista > 0 && enVista < visibles.length);
        $("#cn-armar").prop("disabled", n === 0);
        $("#cn-imprimir").prop("disabled", n === 0);
        avisos();
    }

    $("#cn-filas").on("change", ".cn-marca", function () {
        var id = num(this.value);
        if (this.checked) elegidos[id] = true; else delete elegidos[id];
        actualizar();
    });
    $("#cn-filas").on("click", "tr[data-id]", function (e) {
        if ($(e.target).closest(".custom-control").length) return;
        $(this).find(".cn-marca").trigger("click");
    });
    $("#cn-todos").on("change", function () {
        var marcar = this.checked;
        visibles.forEach(function (f) { if (marcar) elegidos[f.Alu_Id] = true; else delete elegidos[f.Alu_Id]; });
        pintarLista();
    });
    $("#cn-limpiar").on("click", function () { elegidos = {}; pintarLista(); });

    /* ═══════════════ Qué imprimir ═══════════════ */
    function tipo() { return $("input[name=cn-tipo]:checked").val(); }

    var NOTAS = {
        carnet: "Tarjeta tamaño CR80 (8,6 × 5,4 cm), 8 por hoja carta. El reverso lleva el contacto de emergencia (de la ficha de salud o, si no hay, el encargado principal) y un código QR con la identidad. Para imprimir a doble cara, elija «voltear por el borde largo».",
        cuaderno: "Etiquetas de 6,7 × 2,5 cm (formato Avery 5160, 30 por hoja) con el nombre, el grado, la sección y una línea para escribir la materia.",
        correo: "Etiquetas de 6,7 × 2,5 cm (formato Avery 5160, 30 por hoja) para el sobre: el nombre y la dirección del encargado principal del alumno."
    };

    function avisos() {
        var t = tipo();
        var sel = filas.filter(function (f) { return elegidos[f.Alu_Id]; });
        var msg = "";
        if (t === "correo") {
            var sinEnc = sel.filter(function (f) { return !limpio(f.Encargado); }).length;
            var sinDir = sel.filter(function (f) { return !limpio(f.EncargadoDireccion) && !limpio(f.Direccion); }).length;
            if (sinEnc) msg += sinEnc + " alumno" + (sinEnc === 1 ? " no tiene" : "s no tienen") + " encargado registrado (la etiqueta saldrá «A la familia de…»). ";
            if (sinDir) msg += sinDir + " sin dirección (quedará una línea para escribirla).";
        } else if (t === "carnet" && $("#cn-reverso").prop("checked")) {
            var sinCon = sel.filter(function (f) { return !limpio(f.ContactoTelefono) && !limpio(f.EncargadoTelefono); }).length;
            if (sinCon) msg = sinCon + " alumno" + (sinCon === 1 ? " no tiene" : "s no tienen") + " teléfono de emergencia (el reverso dejará la línea en blanco).";
        }
        $("#cn-aviso").text(msg).prop("hidden", !msg);
    }

    function cambiarTipo() {
        var t = tipo();
        $("#cn-opc-carnet").prop("hidden", t !== "carnet");
        $("#cn-opc-etiquetas").prop("hidden", t === "carnet");
        $("#cn-nota").text(NOTAS[t]);
        avisos();
    }
    $("input[name=cn-tipo]").on("change", cambiarTipo);
    $("#cn-reverso").on("change", avisos);

    /* ═══════════════ Hojas ═══════════════ */
    function fotoOIniciales(f, conFoto) {
        if (conFoto && limpio(f.Foto)) {
            return '<img class="cn-foto" src="' + esc(f.Foto.replace("~/", "/")) + '" alt="" data-ini="' + esc(iniciales(f)) + '" />';
        }
        return '<div class="cn-foto cn-iniciales">' + esc(iniciales(f)) + "</div>";
    }

    function carnetFrente(f, conFoto) {
        var vigencia = dia(f.AnioFin);
        return '<div class="cn-carnet">'
            + '<div class="cn-banda"><i class="bi bi-mortarboard-fill cn-escudo" aria-hidden="true"></i>'
            + '<div class="cn-banda-texto"><div class="cn-colegio">' + esc(COLEGIO) + '</div><div class="cn-titulo">Carnet estudiantil</div></div></div>'
            + '<div class="cn-cuerpo"><div class="cn-foto-caja">' + fotoOIniciales(f, conFoto) + "</div>"
            + '<div class="cn-datos"><div class="cn-nombre">' + esc(limpio(f.Apellidos)) + "<br />" + esc(limpio(f.Nombres)) + "</div>"
            + '<div class="cn-linea"><span>Identidad</span> ' + esc(identidad(f.Identidad) || "—") + "</div>"
            + '<div class="cn-linea"><span>Grado</span> ' + esc(gradoSeccion(f)) + "</div>"
            + '<div class="cn-linea"><span>Nivel</span> ' + esc(limpio(f.Nivel) || "—") + "</div></div></div>"
            + '<div class="cn-pie"><span>Año lectivo ' + esc(f.Anio || "") + "</span>" + (vigencia ? "<span>Válido hasta " + esc(vigencia) + "</span>" : "") + "</div></div>";
    }

    function carnetReverso(f, telColegio) {
        var nombre = limpio(f.ContactoNombre) || limpio(f.Encargado);
        var parentesco = limpio(f.ContactoNombre) ? limpio(f.ContactoParentesco) : limpio(f.EncargadoParentesco);
        var tel = telefono(limpio(f.ContactoTelefono) || limpio(f.EncargadoTelefono));
        var codigo = limpio(f.Identidad) ? limpio(f.Identidad).replace(/\D/g, "") || limpio(f.Identidad) : "ALU" + ("0000" + f.Alu_Id).slice(-4);
        return '<div class="cn-carnet cn-rev">'
            + '<div class="cn-banda cn-banda-fina">En caso de emergencia llamar a</div>'
            + '<div class="cn-cuerpo cn-cuerpo-rev"><div class="cn-datos">'
            + '<div class="cn-contacto">' + (nombre ? esc(nombre) + (parentesco ? ' <span class="cn-parentesco">(' + esc(parentesco) + ")</span>" : "") : '<span class="cn-vacio">Nombre: ____________________</span>') + "</div>"
            + '<div class="cn-contacto-tel">' + (tel ? esc(tel) : '<span class="cn-vacio">Tel.: ______________</span>') + "</div>"
            + '<div class="cn-linea cn-colegio-rev"><strong>' + esc(COLEGIO) + "</strong>"
            + (telColegio ? "<br />Tel. " + esc(telColegio) : "") + (DIRECCION ? "<br />" + esc(DIRECCION) : "") + "</div></div>"
            + '<div class="cn-qr-caja"><div class="cn-qr" data-qr="' + esc(codigo) + '"></div><div class="cn-qr-texto">' + esc(identidad(f.Identidad) || codigo) + "</div></div></div>"
            + '<div class="cn-pie cn-pie-centro">Si encuentra este carnet, devuélvalo al colegio.</div></div>';
    }

    function etiquetaCuaderno(f) {
        return '<div class="cn-etq"><div class="cn-etq-colegio">' + esc(COLEGIO) + "</div>"
            + '<div class="cn-etq-nombre">' + esc(limpio(f.Nombres) + " " + limpio(f.Apellidos)) + "</div>"
            + '<div class="cn-etq-linea">' + esc(gradoSeccion(f)) + " · " + esc(f.Anio || "") + "</div>"
            + '<div class="cn-etq-linea cn-etq-materia">Materia: ______________________</div></div>';
    }

    function etiquetaCorreo(f) {
        var dir = limpio(f.EncargadoDireccion) || limpio(f.Direccion);
        var para = limpio(f.Encargado) ? esc(f.Encargado) : "A la familia de " + esc(limpio(f.Apellidos));
        return '<div class="cn-etq"><div class="cn-etq-nombre">' + para + "</div>"
            + '<div class="cn-etq-linea">Alumno: ' + esc(limpio(f.Nombres)) + " · " + esc((limpio(f.Grado) + " " + limpio(f.Seccion)).trim()) + "</div>"
            + '<div class="cn-etq-linea cn-etq-dir">' + (dir ? esc(dir) : "Dirección: _____________________________") + "</div></div>";
    }

    /* Reparte las celdas en hojas de n. Con "espejo" cada fila se invierte (reverso para doble cara). */
    function hojas(celdas, n, clase, espejo) {
        var out = [];
        for (var i = 0; i < celdas.length; i += n) {
            out.push('<div class="cn-hoja"><div class="cn-grid ' + clase + (espejo ? " cn-espejo" : "") + '">' + celdas.slice(i, i + n).join("") + "</div></div>");
        }
        return out;
    }

    function armar() {
        var t = tipo();
        var sel = filas.filter(function (f) { return elegidos[f.Alu_Id]; });
        if (!sel.length) return;
        var html = [], resumen;

        if (t === "carnet") {
            var conFoto = $("#cn-foto").prop("checked"), conReverso = $("#cn-reverso").prop("checked");
            var tel = $("#cn-tel").val().trim();
            for (var i = 0; i < sel.length; i += POR_HOJA.carnet) {
                var tanda = sel.slice(i, i + POR_HOJA.carnet);
                html = html.concat(hojas(tanda.map(function (f) { return carnetFrente(f, conFoto); }), POR_HOJA.carnet, "cn-grid-carnets", false));
                if (conReverso) html = html.concat(hojas(tanda.map(function (f) { return carnetReverso(f, tel); }), POR_HOJA.carnet, "cn-grid-carnets", true));
            }
            resumen = sel.length + " carnet" + (sel.length === 1 ? "" : "s") + " · " + html.length + " hoja" + (html.length === 1 ? "" : "s") + (conReverso ? " (frente y reverso)" : "");
        } else {
            var saltar = Math.max(0, Math.min(29, parseInt($("#cn-saltar").val(), 10) || 0));
            var celdas = [];
            for (var k = 0; k < saltar; k++) celdas.push('<div class="cn-etq cn-etq-vacia"></div>');
            sel.forEach(function (f) { celdas.push(t === "cuaderno" ? etiquetaCuaderno(f) : etiquetaCorreo(f)); });
            html = hojas(celdas, POR_HOJA.etiqueta, "cn-grid-etiquetas", false);
            resumen = sel.length + " etiqueta" + (sel.length === 1 ? "" : "s") + " · " + html.length + " hoja" + (html.length === 1 ? "" : "s");
        }

        var $hojas = $("#cn-hojas").html(html.join(""));
        $("#cn-vista-resumen").text(resumen);
        $("#cn-vista").prop("hidden", false);

        // Foto que no carga: se cambia por las iniciales.
        $hojas.find("img.cn-foto").on("error", function () {
            $(this).replaceWith('<div class="cn-foto cn-iniciales">' + esc($(this).data("ini")) + "</div>");
        });
        // Código QR en el navegador (qrcodejs, cdnjs). Si no cargó, queda el número de identidad debajo.
        $hojas.find(".cn-qr").each(function () {
            if (typeof window.QRCode === "undefined") { $(this).addClass("cn-sin-qr").text("QR"); return; }
            new window.QRCode(this, { text: String($(this).data("qr")), width: 160, height: 160, correctLevel: window.QRCode.CorrectLevel.M });
        });
        return true;
    }

    $("#cn-armar").on("click", function () {
        armar();
        var el = document.getElementById("cn-vista");
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#cn-imprimir").on("click", function () {
        armar();
        // Deja que las imágenes y los códigos terminen de pintarse antes de abrir la impresión.
        window.setTimeout(function () { window.print(); }, 500);
    });

    /* ═══════════════ Carga ═══════════════ */
    cambiarTipo();
    $.getJSON($app.data("url")).done(function (r) {
        filas = (r && r.data) || [];
        llenarNiveles();
        filtrar();
    }).fail(function () {
        $("#cn-contador").text("No se pudo cargar la lista de alumnos. Recargue la página.");
    });
})(jQuery);
