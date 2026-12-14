using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Filters;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Elementos fijos del horario (espejo de Skuul "custom timetable items"): recreos, almuerzo,
    /// formación y actos cívicos por año lectivo. Se administran dentro de "Horario semanal".
    /// Ver: quien ve "Horario semanal" (lista, desplegables y lo que se pinta en "Consultar horarios").
    /// Crear, cambiar y quitar: permiso "Editar elementos del horario" (validado aquí y en la API).
    /// </summary>
    [SessionManager("Horario semanal")]
    public class ElementosHorarioController : BaseController
    {
        private const string PantallaEditar = "Editar elementos del horario";

        private static readonly string[] Tipos = { "recreo", "almuerzo", "formacion", "acto", "otro" };
        private static readonly string[] Alcances = { "colegio", "nivel", "seccion" };

        private readonly HorarioElementosService _service = new HorarioElementosService();

        private bool PuedeEditar() =>
            (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", StringComparison.OrdinalIgnoreCase)
            || TienePantalla(PantallaEditar);

        private int? UsuId() => int.TryParse(Session[SesionUsuario.UserId]?.ToString(), out int v) && v > 0 ? v : (int?)null;

        private static object Error(string mensaje) => new { success = false, message = mensaje };

        // ───────────────────────────── Lecturas ─────────────────────────────

        public async Task<IActionResult> ListAsync(int aniId) =>
            aniId <= 0 ? AjaxResult(new object[0]) : AjaxResult(await _service.ListAsync(aniId));

        public async Task<IActionResult> FindAsync(int id) =>
            AjaxResult(id <= 0 ? null : await _service.FindAsync(id));

        /// <summary>Elementos activos del año y secciones, para pintarlos en "Consultar horarios".</summary>
        public async Task<IActionResult> VisorAsync(int anio) =>
            anio < 2000 || anio > 2100 ? AjaxResult(new HorarioElementosVisorViewModel()) : AjaxResult(await _service.VisorAsync(anio));

        /// <summary>Opciones de los desplegables en cascada Nivel > Grado > Modalidad > Sección (y años, turnos).</summary>
        public async Task<IActionResult> OpcionesAsync(string nivel, int? aniId, int? nivId, int? cunId, int? mdaId) =>
            AjaxResult(await _service.OpcionesAsync(nivel ?? "", aniId, nivId, cunId, mdaId));

        // ───────────────────────────── Escrituras ─────────────────────────────

        private IActionResult Respuesta(HorarioElementoResultadoViewModel r, string general, string aviso) =>
            r == null || !r.Ok
                ? Json(Error(r?.Mensaje ?? general))
                : Json(new { success = true, id = r.Id, choques = r.ClasesEnChoque, message = aviso });

        /// <summary>Clases que quedarían encima del elemento, para mostrarlas antes de guardar.</summary>
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> AfectadasAsync([FromBody] HorarioElementoGuardarViewModel model)
        {
            if (!PuedeEditar()) return Json(Error("No tiene permiso para editar los elementos del horario."));
            if (model == null || model.Ani_Id <= 0) return Json(Error("Elija el año lectivo."));
            return AjaxResult(await _service.AfectadasAsync(model));
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> GuardarAsync([FromBody] HorarioElementoGuardarViewModel model)
        {
            if (!PuedeEditar()) return Json(Error("No tiene permiso para editar los elementos del horario."));
            if (model == null || model.Ani_Id <= 0) return Json(Error("Elija el año lectivo."));
            if (string.IsNullOrWhiteSpace(model.Hel_Nombre)) return Json(Error("Escriba el nombre (por ejemplo: Recreo)."));
            if (model.Hel_Nombre.Trim().Length > 80) return Json(Error("El nombre admite hasta 80 caracteres."));
            if (!Tipos.Contains(model.Hel_Tipo ?? "")) return Json(Error("Elija el tipo."));
            if (string.IsNullOrWhiteSpace(model.Hel_Dias)) return Json(Error("Elija al menos un día de la semana."));
            if (string.IsNullOrWhiteSpace(model.Hel_HoraInicio) || string.IsNullOrWhiteSpace(model.Hel_HoraFin))
                return Json(Error("Indique la hora de inicio y la de fin."));
            if (string.CompareOrdinal(model.Hel_HoraFin, model.Hel_HoraInicio) <= 0)
                return Json(Error("La hora de fin debe ser después de la de inicio."));
            if (!Alcances.Contains(model.Hel_Alcance ?? "")) return Json(Error("Elija a quién aplica."));
            if (model.Hel_Alcance == "nivel" && !(model.Niv_Id > 0)) return Json(Error("Elija el nivel."));
            if (model.Hel_Alcance == "seccion" && !(model.Sea_Id > 0)) return Json(Error("Elija la sección."));

            model.Usuario = UsuId();
            var r = await _service.GuardarAsync(model);
            return Respuesta(r, "No se pudo guardar el elemento del horario.",
                model.Hel_Id.HasValue ? "El elemento del horario quedó actualizado." : "El elemento quedó en el horario.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> EliminarAsync([FromBody] HorarioElementoEliminarViewModel model)
        {
            if (!PuedeEditar()) return Json(Error("No tiene permiso para quitar elementos del horario."));
            if (model == null || model.Hel_Id <= 0) return Json(Error("No llegó el elemento."));
            model.Usuario = UsuId();
            return Respuesta(await _service.EliminarAsync(model), "No se pudo quitar el elemento del horario.", "El elemento se quitó del horario.");
        }
    }
}
