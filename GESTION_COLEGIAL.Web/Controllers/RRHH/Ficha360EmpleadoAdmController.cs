using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Filters;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    [SessionManager("Ficha 360 empleado")]
    public class Ficha360EmpleadoAdmController : BaseController
    {
        private readonly Ficha360EmpleadoAdmService _service   = new Ficha360EmpleadoAdmService();
        private readonly EmpleadosService           _empleados = new EmpleadosService();
        private readonly RrhhService                _rrhh      = new RrhhService();

        public ActionResult Index() => View();

        public async Task<ActionResult> EmpleadosDropdownAsync()
        {
            var list = await _empleados.ListAsync();
            return Json(
                list.Select(e => new { id = e.Emp_Id, texto = e.Emp_Nombre }));
        }

        /// <summary>Datos de la ficha: personales, cargo y título, clases y vacaciones (la API devuelve los 3 resultados del procedimiento).</summary>
        public async Task<ActionResult> GetAsync(int Emp_Id)
        {
            var ficha = await _rrhh.Ficha360Async(Emp_Id);
            var emp = await _empleados.Find(Emp_Id);
            if (ficha == null || ficha["Datos"] == null || ficha["Datos"].Type == Newtonsoft.Json.Linq.JTokenType.Null)
                return AjaxResult(null, false);
            ficha["Cargo"] = emp?.Car_Descripcion;
            ficha["Titulo"] = emp?.Tit_Descripcion;
            ficha["Estado"] = emp == null ? null : (emp.Per_EsActivo ? "Activo" : "Inactivo");
            return Content(new Newtonsoft.Json.Linq.JObject { ["item"] = ficha, ["success"] = true }.ToString(Newtonsoft.Json.Formatting.None), "application/json");
        }
    }
}
