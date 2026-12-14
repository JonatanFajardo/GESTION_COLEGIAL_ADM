using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Carnets y etiquetas para imprimir (espejo de RosarioSIS "Student Labels" y Skuul "print profile"):
    /// carnet estudiantil con frente y reverso, etiquetas para cuadernos y etiquetas de correspondencia
    /// al encargado. Solo imprime: no guarda nada. Permiso: "Carnets y etiquetas" (admin, director, secretaria).
    /// </summary>
    [SessionManager("Carnets y etiquetas")]
    public class CarnetsController : BaseController
    {
        private readonly CarnetsService _service = new CarnetsService();

        public ActionResult Index()
        {
            var inst = new InstitutoConfigService().Load(RutasApp.MapPath("~/App_Data/instituto-config.json"));
            ViewBag.Institucion = inst?.Nombre;
            ViewBag.Direccion = inst?.Direccion;
            return View();
        }

        /// <summary>Alumnos matriculados en el año activo; la pantalla filtra por nivel, grado y sección en el navegador.</summary>
        public async Task<ActionResult> ListAsync()
        {
            try
            {
                return AjaxResult(await _service.MatriculadosAsync());
            }
            catch
            {
                return AjaxResult(new List<CarnetAlumnoViewModel>());
            }
        }
    }
}
