using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Cartas a padres (espejo de RosarioSIS "Print Letters"): plantillas con campos, elegir alumnos y
    /// una carta por alumno para imprimir en lote, con registro de lo emitido. No envía correos.
    /// Permisos: "Cartas a padres" (ver y generar), "Editar cartas a padres" (plantillas) y, para el
    /// saldo pendiente, "Listado de cuentas por cobrar" (sin él, las plantillas con saldo no se generan).
    /// </summary>
    [SessionManager("Cartas a padres")]
    public class CartasPadresController : BaseController
    {
        private const string PantallaEditar = "Editar cartas a padres";
        private const string PantallaSaldo = "Listado de cuentas por cobrar";

        private readonly CartasPadresService _service = new CartasPadresService();

        private bool EsAdmin() =>
            (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", StringComparison.OrdinalIgnoreCase);

        private bool PuedeEditar() => EsAdmin() || TienePantalla(PantallaEditar);
        private bool PuedeVerSaldo() => EsAdmin() || TienePantalla(PantallaSaldo);

        private (string colegio, string direccion) Membrete()
        {
            var inst = new InstitutoConfigService().Load(RutasApp.MapPath("~/App_Data/instituto-config.json"));
            return (inst.Nombre, inst.Direccion);
        }

        private static ActionResult Falla(string mensaje, string campo = null) =>
            new JsonResult(new { success = false, field = campo, message = mensaje });

        public ActionResult Index() =>
            View(new CartasIndexViewModel { PuedeEditar = PuedeEditar(), PuedeVerSaldo = PuedeVerSaldo() });

        // ───────────────────────────── Plantillas ─────────────────────────────

        /// <summary>Lista de plantillas. El texto completo solo les llega a quienes las editan.</summary>
        [HttpGet]
        public async Task<ActionResult> PlantillasAsync()
        {
            bool editar = PuedeEditar(), saldo = PuedeVerSaldo();
            var lista = (await _service.PlantillasAsync()).Select(p => new
            {
                id = p.Cpl_Id,
                nombre = p.Cpl_Nombre,
                asunto = p.Cpl_Asunto,
                cuerpo = editar ? p.Cpl_Cuerpo : null,
                usaSaldo = p.Cpl_UsaSaldo,
                disponible = saldo || !p.Cpl_UsaSaldo,
                fecha = CatalogoDocumentos.Fecha(p.Cpl_Fecha)
            });
            return Json(new { success = true, items = lista });
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarPlantillaAsync([FromBody] CartaPlantillaGuardarViewModel model)
        {
            if (!PuedeEditar()) return Falla("No tiene permiso para editar plantillas.");
            if (model == null) return Falla("No llegaron datos.");

            model.Cpl_Nombre = (model.Cpl_Nombre ?? "").Trim();
            model.Cpl_Asunto = CartaTextos.LimpiarAsunto(model.Cpl_Asunto);
            model.Cpl_Cuerpo = CartaTextos.Limpiar(model.Cpl_Cuerpo);
            if (model.Cpl_Nombre.Length == 0) return Falla("Escriba el nombre de la plantilla.", "nombre");
            if (model.Cpl_Nombre.Length > 100) return Falla("El nombre admite hasta 100 caracteres.", "nombre");
            if (model.Cpl_Asunto.Length == 0) return Falla("Escriba el asunto de la carta.", "asunto");
            if (model.Cpl_Asunto.Length > 200) return Falla("El asunto admite hasta 200 caracteres.", "asunto");
            if (string.IsNullOrWhiteSpace(System.Text.RegularExpressions.Regex.Replace(model.Cpl_Cuerpo, "<[^>]*>|&nbsp;", " ")))
                return Falla("Escriba el texto de la carta.", "cuerpo");
            if (model.Cpl_Cuerpo.Length > 20000) return Falla("El texto es demasiado largo.", "cuerpo");

            var raros = CartaTextos.CamposDesconocidos(model.Cpl_Asunto, model.Cpl_Cuerpo);
            if (raros.Count > 0)
                return Falla("Estos campos no existen: " + string.Join(", ", raros.Select(r => "{" + r + "}")) + ". Use los botones de campos para insertarlos.", "cuerpo");

            model.Usuario = GetUsuarioId();
            int r = await _service.GuardarPlantillaAsync(model);
            return r switch
            {
                > 0 => Json(new { success = true, id = r, message = "Se guardó la plantilla." }),
                -1 => Falla("Ya hay otra plantilla con ese nombre.", "nombre"),
                -2 => Falla("La plantilla ya no existe. Actualice la página."),
                -3 => Falla("Revise el nombre, el asunto y el texto."),
                _ => Falla("El servicio no respondió. No se guardó nada; intente de nuevo.")
            };
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> EliminarPlantillaAsync([FromBody] CartaEliminarViewModel model)
        {
            if (!PuedeEditar()) return Falla("No tiene permiso para quitar plantillas.");
            if (model == null || model.Cpl_Id <= 0) return Falla("No llegaron datos.");
            model.Usuario = GetUsuarioId();
            int r = await _service.EliminarPlantillaAsync(model);
            if (r > 0) return Json(new { success = true, message = "Se quitó la plantilla. Las cartas ya emitidas se conservan." });
            return Falla(r == -2 ? "La plantilla ya no existe. Actualice la página." : "No se pudo quitar la plantilla. Intente de nuevo.");
        }

        // ───────────────────────────── Destinatarios ─────────────────────────────

        /// <summary>tipo = niveles | grados (padreId = nivel) | secciones (padreId = grado) | estados.</summary>
        [HttpGet]
        public async Task<ActionResult> OpcionesAsync(string tipo, int? padreId)
        {
            var items = await _service.OpcionesAsync(tipo, padreId);
            return Json(new { success = true, items = items.Select(o => new { id = o.Id, nombre = o.Nombre }) });
        }

        /// <summary>Alumnos que cumplen los filtros (cascada Nivel > Grado > Sección). El saldo solo se manda a quien puede verlo.</summary>
        [HttpGet]
        public async Task<ActionResult> DestinatariosAsync(int? nivId, int? cunId, int? secId, int? estId, bool soloConSaldo = false, string buscar = null)
        {
            bool saldo = PuedeVerSaldo();
            if (!saldo && soloConSaldo) return Falla("Para filtrar por saldo necesita acceso a cuentas por cobrar.");
            if (cunId.HasValue && !nivId.HasValue) cunId = null;
            if (secId.HasValue && !cunId.HasValue) secId = null;

            var todos = await _service.DestinatariosAsync(nivId, cunId, secId, estId, soloConSaldo, buscar, null, saldo);
            bool recortado = todos.Count > CartaTextos.MaxAlumnos;
            var lista = todos.Take(CartaTextos.MaxAlumnos).Select(a => new
            {
                id = a.Alu_Id,
                nombre = a.Alu_Nombre,
                identidad = a.Alu_Identidad,
                grado = a.Grado,
                seccion = a.Seccion,
                estado = a.Estado,
                encargado = a.Encargado,
                saldo = saldo ? a.Saldo : null
            });
            return Json(new { success = true, items = lista, total = todos.Count, recortado, maximo = CartaTextos.MaxAlumnos, conSaldo = saldo });
        }

        // ───────────────────────────── Vista previa y generar ─────────────────────────────

        private CartaImpresa Armar(string asunto, string cuerpo, CartaDestinatarioViewModel alumno, DateTime hoy, bool saldo)
        {
            var (colegio, direccion) = Membrete();
            string ciudad = CatalogoDocumentos.Ciudad(direccion);
            var valores = CartaTextos.Valores(alumno, colegio, ciudad, hoy, saldo);
            return new CartaImpresa
            {
                Institucion = colegio,
                Direccion = direccion,
                Ciudad = ciudad,
                Fecha = hoy,
                Alumno = alumno.Alu_Nombre,
                Asunto = CartaTextos.Sustituir(asunto, valores, false),
                Cuerpo = CartaTextos.Sustituir(CartaTextos.Limpiar(cuerpo), valores, true)
            };
        }

        /// <summary>La carta tal como saldría para un alumno (o un alumno de ejemplo desde el editor). Devuelve HTML.</summary>
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> VistaPreviaAsync([FromBody] CartaVistaPreviaRequest model)
        {
            if (model == null) return Falla("No llegaron datos.");
            bool saldo = PuedeVerSaldo();

            string asunto, cuerpo;
            if (PuedeEditar() && model.Cuerpo != null)
            {
                // Texto del editor sin guardar.
                asunto = CartaTextos.LimpiarAsunto(model.Asunto);
                cuerpo = model.Cuerpo;
            }
            else
            {
                var p = (await _service.PlantillasAsync()).FirstOrDefault(x => x.Cpl_Id == model.PlantillaId);
                if (p == null) return Falla("Elija una plantilla.");
                asunto = p.Cpl_Asunto;
                cuerpo = p.Cpl_Cuerpo;
            }
            if (CartaTextos.UsaSaldo(asunto, cuerpo) && !saldo)
                return Falla("Esta plantilla usa el saldo pendiente; solo la pueden generar quienes tienen acceso a cuentas por cobrar.");

            CartaDestinatarioViewModel alumno = CartaTextos.Ejemplo();
            if (model.AluId > 0)
            {
                alumno = (await _service.DestinatariosAsync(null, null, null, null, false, null, new[] { model.AluId }, saldo)).FirstOrDefault();
                if (alumno == null) return Falla("No se encontró el alumno.");
            }
            var carta = Armar(asunto, cuerpo, alumno, HoraHonduras.Ahora, saldo);
            carta.EsVistaPrevia = true;
            return PartialView("_Carta", carta);
        }

        /// <summary>Arma una carta por alumno, la guarda en el registro y devuelve el enlace para imprimirlas.</summary>
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GenerarAsync([FromBody] CartaGenerarRequest model)
        {
            if (model == null || model.PlantillaId <= 0) return Falla("Elija una plantilla.");
            var ids = (model.AluIds ?? new List<int>()).Where(i => i > 0).Distinct().ToList();
            if (ids.Count == 0) return Falla("Elija al menos un alumno.");
            if (ids.Count > CartaTextos.MaxAlumnos) return Falla($"Se pueden generar hasta {CartaTextos.MaxAlumnos} cartas a la vez. Use filtros para dividirlas.");

            bool saldo = PuedeVerSaldo();
            var plantilla = (await _service.PlantillasAsync()).FirstOrDefault(x => x.Cpl_Id == model.PlantillaId);
            if (plantilla == null) return Falla("La plantilla ya no existe. Actualice la página.");
            if (plantilla.Cpl_UsaSaldo && !saldo)
                return Falla("Esta plantilla usa el saldo pendiente; solo la pueden generar quienes tienen acceso a cuentas por cobrar.");

            var alumnos = await _service.DestinatariosAsync(null, null, null, null, false, null, ids, saldo);
            if (alumnos.Count == 0) return Falla("No se encontró a los alumnos elegidos.");

            var hoy = HoraHonduras.Ahora;
            var registro = new CartasRegistrarViewModel
            {
                Cae_Lote = Guid.NewGuid(),
                Cpl_Id = plantilla.Cpl_Id,
                Usuario = GetUsuarioId(),
                PuedeVerSaldo = saldo
            };
            foreach (var a in alumnos)
            {
                var carta = Armar(plantilla.Cpl_Asunto, plantilla.Cpl_Cuerpo, a, hoy, saldo);
                registro.Cartas.Add(new CartaItemViewModel { Alu_Id = a.Alu_Id, Asunto = carta.Asunto, Cuerpo = carta.Cuerpo });
            }

            int r = await _service.RegistrarAsync(registro);
            if (r > 0)
                return Json(new
                {
                    success = true,
                    cantidad = r,
                    message = r == 1 ? "Se preparó 1 carta." : $"Se prepararon {r} cartas.",
                    redirect = Url.Action("Imprimir", new { lote = registro.Cae_Lote, nueva = 1 })
                });
            return Falla(r switch
            {
                -1 => "La plantilla ya no existe. Actualice la página.",
                -2 => "Esta plantilla usa el saldo pendiente; no tiene permiso para generarla.",
                -3 => "No se pudo armar ninguna carta. Revise la plantilla y los alumnos.",
                _ => "El servicio no respondió. No se guardó nada; intente de nuevo."
            });
        }

        // ───────────────────────────── Impresión e historial ─────────────────────────────

        /// <summary>/cartaspadres/imprimir?lote=GUID (todas las del lote) o ?id=5 (una sola).</summary>
        public async Task<ActionResult> Imprimir(Guid? lote, int? id, int nueva = 0)
        {
            if (!lote.HasValue && !(id > 0)) return RedirectToAction("Index");

            var filas = await _service.LoteAsync(lote, id, PuedeVerSaldo());
            if (filas.Count == 0) return RedirectToAction("Index");

            var (colegio, direccion) = Membrete();
            string ciudad = CatalogoDocumentos.Ciudad(direccion);
            var modelo = new CartaImprimirViewModel
            {
                Total = filas.Count,
                EsUna = filas.Count == 1,
                Plantilla = filas[0].Cae_Plantilla,
                Fecha = filas[0].Cae_Fecha,
                Usuario = filas[0].Cae_UsuarioNombre,
                Nueva = nueva == 1,
                Bloqueadas = filas.Count(f => f.Cae_Bloqueada)
            };
            foreach (var f in filas.Where(f => !f.Cae_Bloqueada))
            {
                modelo.Cartas.Add(new CartaImpresa
                {
                    Institucion = colegio,
                    Direccion = direccion,
                    Ciudad = ciudad,
                    Fecha = f.Cae_Fecha,
                    Alumno = f.Alu_Nombre,
                    Asunto = f.Cae_Asunto,
                    Cuerpo = CartaTextos.Limpiar(f.Cae_Cuerpo)
                });
            }
            return View(modelo);
        }

        [HttpGet]
        public async Task<ActionResult> HistorialAsync(int? aluId)
        {
            bool saldo = PuedeVerSaldo();
            var lista = (await _service.HistorialAsync(aluId)).Select(h => new
            {
                id = h.Cae_Id,
                lote = h.Cae_Lote,
                plantilla = h.Cae_Plantilla,
                alumno = h.Alu_Nombre,
                grado = h.Grado,
                seccion = h.Seccion,
                asunto = (h.Cae_ConSaldo && !saldo) ? null : h.Cae_Asunto,
                conSaldo = h.Cae_ConSaldo,
                bloqueada = h.Cae_ConSaldo && !saldo,
                fecha = CatalogoDocumentos.FechaHora(h.Cae_Fecha),
                usuario = h.Cae_UsuarioNombre,
                totalLote = h.Cae_TotalLote
            });
            return Json(new { success = true, items = lista });
        }
    }
}
