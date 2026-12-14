using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Filters;
using Microsoft.AspNetCore.Mvc;
using Newtonsoft.Json.Linq;
using System;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Encuestas para las familias (espejo de PortalPolls de RosarioSIS): la secretaría o la dirección
    /// crea una encuesta con preguntas de opción única o múltiple para todas las familias o un nivel,
    /// grado o sección, y ve los resultados en vivo y quién falta por responder.
    /// Permiso "Encuestas" (admin, director, secretaria) para ver, crear, editar, cerrar y ver resultados;
    /// la API y los procedimientos lo vuelven a exigir. Las familias responden desde el portal de padres.
    /// </summary>
    [SessionManager("Encuestas")]
    public class EncuestasController : BaseController
    {
        private readonly EncuestasService _service = new EncuestasService();

        /// <summary>Reenvía la escritura a la API con el usuario de la sesión.</summary>
        private async Task<JsonResult> Escribir(string accion, JObject model, string general)
        {
            if (model == null) return Json(new { Ok = false, Mensaje = "No llegaron datos." });
            model["Usuario"] = GetUsuarioId();
            return Json(await _service.PostAsync(accion, model, general));
        }

        // ───────────────────────────── Páginas ─────────────────────────────

        /// <summary>/encuestas — todas las encuestas y su avance.</summary>
        public ActionResult Index() => View();

        /// <summary>/encuestas/editar/{id} — encuesta nueva (sin id) o edición (solo sin respuestas).</summary>
        public ActionResult Editar(int? id) => View(id ?? 0);

        /// <summary>/encuestas/resultados/{id} — conteo, porcentajes y seguimiento de quién falta.</summary>
        public ActionResult Resultados(int id) => View(id);

        // ───────────────────────────── Lecturas ─────────────────────────────

        public async Task<JsonResult> ListaAsync() => Json(await _service.ListaAsync("ListaAsync"));
        public async Task<JsonResult> FindAsync(int id) => Json(await _service.UnoAsync("FindAsync?id=" + id));
        public async Task<JsonResult> PreguntasAsync(int id) => Json(await _service.ListaAsync("PreguntasAsync?id=" + id));
        public async Task<JsonResult> ResultadosAsync(int id) => Json(await _service.ListaAsync("ResultadosAsync?id=" + id));
        public async Task<JsonResult> SeguimientoAsync(int id) => Json(await _service.ListaAsync("SeguimientoAsync?id=" + id));

        public async Task<JsonResult> OpcionesAsync(string tipo, int? padre) =>
            Json(await _service.ListaAsync("OpcionesAsync?tipo=" + Uri.EscapeDataString(tipo ?? "") + (padre.HasValue ? "&padre=" + padre : "")));

        // ───────────────────────────── Escrituras ─────────────────────────────

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> GuardarAsync([FromBody] JObject model)
        {
            if (string.IsNullOrWhiteSpace(model?.Value<string>("Titulo")))
                return Json(new { Ok = false, Campo = "Titulo", Mensaje = "Escriba el título de la encuesta." });
            return await Escribir("GuardarAsync", model, "No se pudo guardar la encuesta.");
        }

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> CerrarAsync([FromBody] JObject model) => await Escribir("CerrarAsync", model, "No se pudo cerrar la encuesta.");

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> ReabrirAsync([FromBody] JObject model) => await Escribir("ReabrirAsync", model, "No se pudo volver a abrir la encuesta.");

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<JsonResult> EliminarAsync([FromBody] JObject model) => await Escribir("EliminarAsync", model, "No se pudo eliminar la encuesta.");
    }
}
