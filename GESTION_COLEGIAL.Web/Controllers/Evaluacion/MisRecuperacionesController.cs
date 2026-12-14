using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Mis recuperaciones (Docente): el docente registra la nota de recuperación de SUS alumnos y materias
    /// (según el horario del año) mientras el año está «Cerrando» y la decisión del alumno no está
    /// confirmada. Dirección sigue viendo y corrigiendo todo en «Cierre del año».
    /// Permiso: "Registrar recuperaciones" (Docente). La API vuelve a validar el empleado, el año y la materia.
    /// </summary>
    [SessionManager("Registrar recuperaciones")]
    public class MisRecuperacionesController : BaseController
    {
        private readonly CierreAnioService _service = new CierreAnioService();

        private int? UsuId() =>
            int.TryParse(Session[SesionUsuario.UserId]?.ToString(), out int v) && v > 0 ? v : (int?)null;

        private int? EmpId() =>
            int.TryParse(Session[SesionUsuario.EmpId]?.ToString(), out int v) && v > 0 ? v : (int?)null;

        private static object Error(string mensaje) => new { success = false, message = mensaje };

        public ActionResult Index() => View();

        [HttpGet]
        public async Task<ActionResult> ListAsync() => AjaxResult(await _service.RecuperacionesDocenteAsync(EmpId()));

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarAsync([FromBody] CierreAnioAccionViewModel model)
        {
            if (model == null || !(model.Rea_Id > 0)) return Json(Error("Elija la materia."));
            if (model.Nota.HasValue && (model.Nota < 0 || model.Nota > 100 || model.Nota != decimal.Truncate(model.Nota.Value)))
                return Json(Error("La nota de recuperación debe ser un número entero entre 0 y 100."));
            model.Usuario = UsuId();
            model.Emp_Id = EmpId();
            if (model.Usuario == null) return Json(Error("Inicie sesión de nuevo."));
            var r = await _service.RecuperacionDocenteAsync(model);
            return r == null || !r.Ok
                ? Json(Error(r?.Mensaje ?? "No se pudo guardar la nota de recuperación."))
                : Json(new { success = true, message = model.Nota.HasValue ? "Nota de recuperación guardada." : "Se quitó la nota de recuperación.", datos = r.Datos });
        }
    }
}
