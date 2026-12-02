using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Planes de graduación por carrera (espejo de Skuul GraduationPlan): un plan por carrera o general,
    /// con etapas y requisitos en árbol (todos / al menos uno / al menos N / al menos N créditos; negación),
    /// copiar, activar y desactivar, y tipos de horas (TES, práctica…).
    /// Permisos: "Planes de graduación" ver (admin, director, secretaria);
    ///           "Editar planes de graduación" crear, cambiar, copiar, activar y quitar (admin, director).
    /// La API recibe el permiso y el procedimiento lo vuelve a validar (nunca solo se ocultan botones).
    /// </summary>
    [SessionManager("Planes de graduación")]
    public class RequisitosGraduacionController : BaseController
    {
        public const string PantallaEditar = "Editar planes de graduación";
        private static readonly string[] Acciones =
            { "GuardarPlan", "EstadoPlan", "CopiarPlan", "EliminarPlan", "GuardarRequisito", "QuitarRequisito", "GuardarConcepto" };

        private readonly RequisitosGraduacionService _service = new RequisitosGraduacionService();

        private bool EsAdmin() => (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", StringComparison.OrdinalIgnoreCase);
        private bool PuedeEditar() => EsAdmin() || TienePantalla(PantallaEditar);
        private bool VeAvance() => EsAdmin() || TienePantalla("Avance de graduación");
        private int? UsuId() => int.TryParse(Session[SesionUsuario.UserId]?.ToString(), out int v) && v > 0 ? v : (int?)null;

        public async Task<ActionResult> Index()
        {
            var modelo = new GraduacionPlanesPaginaViewModel
            {
                Planes = await _service.PlanesAsync(),
                Conceptos = await _service.ConceptosAsync(),
                Carreras = await _service.OpcionesAsync("carreras"),
                PuedeEditar = PuedeEditar(),
                VeAvance = VeAvance()
            };
            return View(modelo);
        }

        public async Task<ActionResult> Plan(int id)
        {
            var nodos = await _service.PlanNodosAsync(id);
            var plan = nodos.FirstOrDefault(n => n.Pgr_PadreId == null);
            if (plan == null)
            {
                TempData["Aviso"] = "Ese plan de graduación no existe o fue quitado.";
                return RedirectToAction("Index");
            }
            var resumen = (await _service.PlanesAsync()).FirstOrDefault(p => p.Pgr_Id == id);
            if (resumen != null) { plan.Candidatos = resumen.Candidatos; plan.Cumplen = resumen.Cumplen; }

            var modelo = new GraduacionPlanPaginaViewModel
            {
                Plan = plan,
                Nodos = nodos,
                Requisitos = await _service.PlanRequisitosAsync(id),
                Historial = await _service.HistorialAsync(id, null),
                PuedeEditar = PuedeEditar(),
                VeAvance = VeAvance()
            };
            if (modelo.PuedeEditar)
            {
                modelo.Carreras = await _service.OpcionesAsync("carreras");
                modelo.Materias = await _service.OpcionesAsync("materias", plan.Cur_Id);
                modelo.Documentos = await _service.OpcionesAsync("documentos");
                modelo.Conceptos = await _service.OpcionesAsync("conceptos");
            }
            return View(modelo);
        }

        /// <summary>Todas las escrituras; quién escribe y el permiso salen siempre de la sesión.</summary>
        [HttpPost]
        public async Task<ActionResult> Accion(string accion, GraduacionAccionViewModel model)
        {
            if (!Acciones.Contains(accion ?? "") || model == null)
                return Json(new { success = false, message = "Acción desconocida." });
            if (!PuedeEditar())
                return Json(new { success = false, message = "No tiene permiso para cambiar los planes de graduación." });
            model.Usuario = UsuId();
            model.PuedeEditar = true;
            model.PuedeAvance = false;
            var r = await _service.PostAsync(accion + "Async", model);
            return Json(new { success = r.Ok, message = r.Mensaje, id = r.Id });
        }
    }
}
