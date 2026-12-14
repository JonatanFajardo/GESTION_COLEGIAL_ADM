using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;
using Microsoft.AspNetCore.Mvc;
using Newtonsoft.Json.Linq;
using System;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Biblioteca (espejo de la biblioteca de Skuul), en 4 pantallas: Catálogo (/biblioteca),
    /// Mostrador (/biblioteca/mostrador: prestar, devolver, renovar, prestar a una sección, multas),
    /// Cola de reservas (/biblioteca/reservas) y Reglas de préstamo (/biblioteca/reglas).
    /// Permisos: "Catálogo de biblioteca" (ver), "Administrar biblioteca" (títulos, ejemplares, reglas)
    /// y "Mostrador de biblioteca" (préstamos, reservas y multas). No hay rol de bibliotecario: la
    /// atiende Secretaría. Todo se valida otra vez en la API y en los procedimientos.
    /// </summary>
    [SessionManager("Catálogo de biblioteca|Administrar biblioteca|Mostrador de biblioteca")]
    public class BibliotecaController : BaseController
    {
        private const string PantallaCatalogo = "Catálogo de biblioteca";
        private const string PantallaAdministrar = "Administrar biblioteca";
        private const string PantallaMostrador = "Mostrador de biblioteca";
        private static readonly string[] EstadosEjemplar = { "disponible", "danado", "perdido", "baja" };

        private readonly BibliotecaService _service = new BibliotecaService();

        private bool EsAdmin() =>
            (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", StringComparison.OrdinalIgnoreCase);

        private bool Puede(string pantalla) => EsAdmin() || TienePantalla(pantalla);

        private async Task<BibliotecaPaginaViewModel> Pagina(string seccion) => new BibliotecaPaginaViewModel
        {
            Seccion = seccion,
            PuedeVerCatalogo = true,
            PuedeAdministrar = Puede(PantallaAdministrar),
            PuedeMostrador = Puede(PantallaMostrador),
            Resumen = await _service.ResumenAsync(),
            Reglas = await _service.ReglasAsync(),
            Hoy = HoraHonduras.Ahora.ToString("yyyy-MM-dd")
        };

        private JsonResult SinPermiso() => Json(new { Ok = false, Mensaje = "No tiene permiso para hacer esto en la biblioteca." });

        /// <summary>Reenvía la escritura a la API con el usuario de la sesión.</summary>
        private async Task<JsonResult> Escribir(string accion, JObject model, string general)
        {
            if (model == null) return Json(new { Ok = false, Mensaje = "No llegaron datos." });
            model["Usuario"] = GetUsuarioId();
            return Json(await _service.PostAsync(accion, model, general));
        }

        // ───────────────────────────── Páginas ─────────────────────────────

        /// <summary>/biblioteca — catálogo de títulos y ejemplares.</summary>
        public async Task<ActionResult> Index() => View(await Pagina("catalogo"));

        [SessionManager(PantallaMostrador)]
        public async Task<ActionResult> Mostrador() => View(await Pagina("mostrador"));

        [SessionManager(PantallaMostrador)]
        public async Task<ActionResult> Reservas() => View(await Pagina("reservas"));

        [SessionManager(PantallaAdministrar)]
        public async Task<ActionResult> Reglas() => View(await Pagina("reglas"));

        /// <summary>Pestaña «Biblioteca» de la ficha del alumno.</summary>
        public async Task<ActionResult> TabAlumnoAsync(int id) => PartialView("_TabAlumno", new BibliotecaAlumnoViewModel
        {
            Alu_Id = id,
            PuedeMostrador = Puede(PantallaMostrador),
            Movimientos = await _service.AlumnoAsync(id)
        });

        // ───────────────────────────── Lecturas (catálogo) ─────────────────────────────

        public async Task<JsonResult> ResumenAsync() => Json(await _service.ResumenAsync());
        public async Task<JsonResult> TitulosAsync() => Json(await _service.ListaAsync("TitulosAsync"));
        public async Task<JsonResult> EjemplaresAsync(int? btiId) =>
            Json(await _service.ListaAsync("EjemplaresAsync" + (btiId is > 0 ? "?btiId=" + btiId : "")));
        public async Task<JsonResult> MateriasAsync() => Json(await _service.ListaAsync("MateriasAsync"));

        // ───────────────────────────── Lecturas (mostrador) ─────────────────────────────

        [SessionManager(PantallaMostrador)]
        public async Task<JsonResult> EjemplarAsync(string codigo) =>
            Json(string.IsNullOrWhiteSpace(codigo) ? null : await _service.UnoAsync("EjemplarPorCodigoAsync?codigo=" + Uri.EscapeDataString(codigo.Trim())));

        [SessionManager(PantallaMostrador)]
        public async Task<JsonResult> LectoresAsync(string buscar) =>
            Json((buscar ?? "").Trim().Length < 2 ? new System.Collections.Generic.List<JObject>()
                 : await _service.ListaAsync("LectoresAsync?buscar=" + Uri.EscapeDataString(buscar.Trim())));

        [SessionManager(PantallaMostrador)]
        public async Task<JsonResult> PrestamosAsync(string estado = "abiertos", int dias = 30) =>
            Json(await _service.ListaAsync($"PrestamosAsync?estado={Uri.EscapeDataString(estado ?? "abiertos")}&dias={dias}"));

        [SessionManager(PantallaMostrador)]
        public async Task<JsonResult> MultasAsync(string estado) =>
            Json(await _service.ListaAsync("MultasAsync" + (string.IsNullOrWhiteSpace(estado) ? "" : "?estado=" + Uri.EscapeDataString(estado))));

        [SessionManager(PantallaMostrador)]
        public async Task<JsonResult> ColaAsync() => Json(await _service.ListaAsync("ReservasAsync"));

        [SessionManager(PantallaMostrador)]
        public async Task<JsonResult> NivelesAsync() => Json(await _service.ListaAsync("NivelesAsync"));

        [SessionManager(PantallaMostrador)]
        public async Task<JsonResult> GradosAsync(int nivId) => Json(await _service.ListaAsync($"GradosAsync?nivId={nivId}"));

        [SessionManager(PantallaMostrador)]
        public async Task<JsonResult> SeccionesAsync(int cunId) => Json(await _service.ListaAsync($"SeccionesAsync?cunId={cunId}"));

        [SessionManager(PantallaMostrador)]
        public async Task<JsonResult> SeccionPreviaAsync(int seaId, int btiId) =>
            Json(await _service.UnoAsync($"SeccionPreviaAsync?seaId={seaId}&btiId={btiId}"));

        // ───────────────────────────── Escrituras (catálogo y reglas) ─────────────────────────────

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> TituloGuardarAsync([FromBody] JObject model)
        {
            if (!Puede(PantallaAdministrar)) return SinPermiso();
            if (string.IsNullOrWhiteSpace(model?.Value<string>("Titulo")))
                return Json(new { Ok = false, Campo = "Titulo", Mensaje = "Escriba el título del libro." });
            return await Escribir("TituloGuardarAsync", model, "No se pudo guardar el título.");
        }

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> TituloEliminarAsync([FromBody] JObject model) =>
            !Puede(PantallaAdministrar) ? SinPermiso() : await Escribir("TituloEliminarAsync", model, "No se pudo quitar el título.");

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> EjemplaresAgregarAsync([FromBody] JObject model)
        {
            if (!Puede(PantallaAdministrar)) return SinPermiso();
            int cantidad = model?.Value<int?>("Cantidad") ?? 0;
            if (cantidad < 1 || cantidad > 50) return Json(new { Ok = false, Campo = "Cantidad", Mensaje = "Se agregan de 1 a 50 ejemplares a la vez." });
            return await Escribir("EjemplaresAgregarAsync", model, "No se pudieron agregar los ejemplares.");
        }

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> EjemplarEditarAsync([FromBody] JObject model)
        {
            if (!Puede(PantallaAdministrar)) return SinPermiso();
            if (Array.IndexOf(EstadosEjemplar, model?.Value<string>("Estado") ?? "") < 0)
                return Json(new { Ok = false, Campo = "Estado", Mensaje = "Elija el estado del ejemplar." });
            return await Escribir("EjemplarEditarAsync", model, "No se pudo guardar el ejemplar.");
        }

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> ReglasGuardarAsync([FromBody] JObject model) =>
            !Puede(PantallaAdministrar) ? SinPermiso() : await Escribir("ReglasGuardarAsync", model, "No se pudieron guardar las reglas.");

        // ───────────────────────────── Escrituras (mostrador) ─────────────────────────────

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> PrestarAsync([FromBody] JObject model) =>
            !Puede(PantallaMostrador) ? SinPermiso() : await Escribir("PrestarAsync", model, "No se pudo registrar el préstamo.");

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> DevolverAsync([FromBody] JObject model) =>
            !Puede(PantallaMostrador) ? SinPermiso() : await Escribir("DevolverAsync", model, "No se pudo registrar la devolución.");

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> RenovarAsync([FromBody] JObject model) =>
            !Puede(PantallaMostrador) ? SinPermiso() : await Escribir("RenovarAsync", model, "No se pudo renovar el préstamo.");

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> PrestarSeccionAsync([FromBody] JObject model) =>
            !Puede(PantallaMostrador) ? SinPermiso() : await Escribir("PrestarSeccionAsync", model, "No se pudo prestar el libro a la sección.");

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> ReservarAsync([FromBody] JObject model) =>
            !Puede(PantallaMostrador) ? SinPermiso() : await Escribir("ReservarAsync", model, "No se pudo poner en la cola.");

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> ReservaCancelarAsync([FromBody] JObject model) =>
            !Puede(PantallaMostrador) ? SinPermiso() : await Escribir("ReservaCancelarAsync", model, "No se pudo quitar de la cola.");

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> MultaCargarAsync([FromBody] JObject model) =>
            !Puede(PantallaMostrador) ? SinPermiso() : await Escribir("MultaCargarAsync", model, "No se pudo cargar la multa.");

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> MultaCondonarAsync([FromBody] JObject model)
        {
            if (!Puede(PantallaMostrador)) return SinPermiso();
            if (string.IsNullOrWhiteSpace(model?.Value<string>("Motivo")))
                return Json(new { Ok = false, Campo = "Motivo", Mensaje = "Escriba el motivo por el que se condona la multa." });
            return await Escribir("MultaCondonarAsync", model, "No se pudo condonar la multa.");
        }
    }
}
