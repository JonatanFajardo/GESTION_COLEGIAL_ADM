using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.UI.Filters;
using Newtonsoft.Json.Linq;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Estados de cuenta en lote: imprime de una vez los de una sección, un grado, un nivel o todos los morosos
    /// (una hoja por alumno, con el mismo formato del estado de cuenta individual).
    /// </summary>
    [SessionManager("Estados de cuenta en lote")]
    public class EstadosCuentaLoteController : CajaBaseController
    {
        public ActionResult Index() => View();

        /// <summary>Lista de alumnos que entrarían al lote (sin cargos ni pagos), para marcar o quitar.</summary>
        [HttpPost]
        public async Task<ActionResult> ListaAsync([FromBody] JObject filtros)
        {
            if (filtros == null) return RechazoCaja("No llegaron datos.");
            filtros["SoloResumen"] = true;
            filtros.Remove("Alumnos");
            return RespuestaCaja(await caja.PostAsync("EstadoCuentaLoteAsync", filtros));
        }

        /// <summary>Hoja imprimible: se abre en otra pestaña con un formulario (alumnos marcados) y manda a imprimir.</summary>
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> Imprimir(string alumnos, string modo = "Saldo")
        {
            var ids = (alumnos ?? "").Split(',', System.StringSplitOptions.RemoveEmptyEntries | System.StringSplitOptions.TrimEntries)
                                     .Select(x => int.TryParse(x, out var n) ? n : 0).Where(n => n > 0).Distinct().ToList();
            if (ids.Count == 0) return Content("Marque al menos un alumno para imprimir sus estados de cuenta.");

            var r = await caja.PostAsync("EstadoCuentaLoteAsync", new JObject
            {
                ["Alumnos"] = new JArray(ids),
                ["Modo"] = "Todos",
                ["SoloResumen"] = false
            });
            if (r == null || r.Access) return Content(r?.Message ?? "No se pudieron preparar los estados de cuenta.");

            var modelo = r.Data.ToObject<EstadoCuentaLoteViewModel>() ?? new EstadoCuentaLoteViewModel();
            return View("Imprimir", modelo);
        }
    }
}
