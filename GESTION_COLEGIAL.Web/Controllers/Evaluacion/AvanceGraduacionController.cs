using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Models;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Avance de graduación (espejo de Skuul GraduationProgress): a quién le falta qué por carrera, grado
    /// y sección; el avance de un alumno; registrar horas (TES, práctica), marcar requisitos manuales y
    /// eximir con motivo.
    /// Permisos: "Avance de graduación" ver, registrar horas y marcar (admin, director, secretaria);
    ///           "Graduación de Alumnos" solo ver el avance (desde Graduación y la ficha);
    ///           "Editar planes de graduación" eximir o retirar una exención (admin, director; en Skuul
    ///           eximir pide administrar el plan).
    /// </summary>
    [SessionManager("Avance de graduación|Graduación de Alumnos")]
    public class AvanceGraduacionController : BaseController
    {
        private readonly RequisitosGraduacionService _service = new RequisitosGraduacionService();

        private bool EsAdmin() => (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", StringComparison.OrdinalIgnoreCase);
        private bool PuedeAvance() => EsAdmin() || TienePantalla("Avance de graduación");
        private bool PuedeEximir() => EsAdmin() || TienePantalla(RequisitosGraduacionController.PantallaEditar);
        private int? UsuId() => int.TryParse(Session[SesionUsuario.UserId]?.ToString(), out int v) && v > 0 ? v : (int?)null;

        /// <summary>/avancegraduacion?curId=4&amp;cunId=6&amp;secId=1&amp;todos=true (cascada Carrera → Grado → Sección).</summary>
        public async Task<ActionResult> Index(int? curId, int? cunId, int? secId, bool todos = false)
        {
            var modelo = new GraduacionAvancePaginaViewModel
            {
                Carreras = await _service.OpcionesAsync("carreras"),
                SoloCandidatos = !todos,
                VePlanes = EsAdmin() || TienePantalla("Planes de graduación")
            };
            if (curId.HasValue && modelo.Carreras.Any(c => c.Id == curId.Value))
            {
                modelo.Cur_Id = curId;
                modelo.Grados = await _service.OpcionesAsync("grados", curId);
                if (cunId.HasValue && modelo.Grados.Any(g => g.Id == cunId.Value))
                {
                    modelo.Cun_Id = cunId;
                    modelo.Secciones = await _service.OpcionesAsync("secciones", curId, cunId);
                    if (secId.HasValue && modelo.Secciones.Any(s => s.Id == secId.Value))
                        modelo.Sec_Id = secId;
                }
            }
            modelo.Alumnos = await _service.AvanceAsync(modelo.Cur_Id, modelo.Cun_Id, modelo.Sec_Id, modelo.SoloCandidatos);
            return View(modelo);
        }

        private async Task<GraduacionAlumnoPaginaViewModel> Cargar(int id, bool enFicha)
        {
            var alumno = await _service.AlumnoAsync(id);
            if (alumno == null) return null;
            var modelo = new GraduacionAlumnoPaginaViewModel
            {
                Alumno = alumno,
                Lineas = alumno.CarreraGradua ? await _service.AvanceAlumnoAsync(id) : new(),
                Horas = alumno.CarreraGradua ? await _service.HorasAsync(id) : new(),
                PuedeAvance = PuedeAvance() && alumno.Est_Id == 1,
                PuedeEximir = PuedeEximir() && alumno.Est_Id == 1,
                EnFicha = enFicha
            };
            if (!enFicha)
            {
                modelo.Historial = await _service.HistorialAsync(null, id);
                if (modelo.PuedeAvance) modelo.Conceptos = await _service.OpcionesAsync("conceptos");
            }
            return modelo;
        }

        public async Task<ActionResult> Alumno(int id)
        {
            var modelo = await Cargar(id, false);
            if (modelo == null)
            {
                TempData["Aviso"] = "Ese alumno no existe.";
                return RedirectToAction("Index");
            }
            return View(modelo);
        }

        /// <summary>Pestaña "Graduación" de la ficha del alumno (solo lectura, enlaza a la página completa).</summary>
        [HttpGet]
        public async Task<ActionResult> FichaAsync(int id)
        {
            var modelo = await Cargar(id, true);
            return PartialView("_Ficha", modelo);
        }

        [HttpPost]
        public async Task<ActionResult> Accion(string accion, GraduacionAccionViewModel model)
        {
            if (model == null) return Json(new { success = false, message = "No llegaron datos." });
            bool eximir = accion == "Eximir";
            if (!eximir && accion != "RegistrarHoras" && accion != "QuitarHoras" && accion != "MarcarCumplido")
                return Json(new { success = false, message = "Acción desconocida." });
            if (eximir ? !PuedeEximir() : !PuedeAvance())
                return Json(new
                {
                    success = false,
                    message = eximir ? "Eximir de un requisito requiere el permiso «Editar planes de graduación»."
                                     : "No tiene permiso para registrar el avance de graduación."
                });
            model.Usuario = UsuId();
            model.PuedeEditar = eximir;
            model.PuedeAvance = !eximir;
            var r = await _service.PostAsync(accion + "Async", model);
            return Json(new { success = r.Ok, message = r.Mensaje, id = r.Id });
        }
    }
}
