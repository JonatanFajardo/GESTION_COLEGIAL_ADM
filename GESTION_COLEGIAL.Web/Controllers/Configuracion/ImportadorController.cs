using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Filters;
using Microsoft.AspNetCore.Mvc;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Importador de datos. El navegador lee el archivo (CSV o Excel) y manda las filas; aquí se revisa
    /// el permiso de cada tipo y la base valida fila por fila. Con soloValidar = true no se guarda nada.
    /// </summary>
    [SessionManager("Importador / Exportador")]
    public class ImportadorController : BaseController
    {
        private const int MaxFilas = 5000;
        private readonly RrhhService _rrhh = new RrhhService();

        public ActionResult Index()
        {
            ViewBag.PuedeEmpleados  = TienePantalla("Crear empleados");
            ViewBag.PuedeEncargados = TienePantalla("Crear encargados");
            ViewBag.VerSalario      = TienePantalla("Ver datos salariales de empleados");
            return View();
        }

        public class ImportarModelo
        {
            public string Tipo { get; set; }
            public bool SoloValidar { get; set; } = true;
            public List<Dictionary<string, string>> Filas { get; set; }
        }

        [HttpPost]
        public async Task<ActionResult> ProcesarAsync([FromBody] ImportarModelo m)
        {
            string tipo = (m?.Tipo ?? "").ToLowerInvariant();
            if (tipo == "empleados" ? !TienePantalla("Crear empleados")
              : tipo == "encargados" ? !TienePantalla("Crear encargados") : true)
                return Json(new { success = false, message = "No tiene permiso para importar este tipo de datos." });

            if (m.Filas == null || m.Filas.Count == 0)
                return Json(new { success = false, message = "El archivo no tiene filas para importar." });
            if (m.Filas.Count > MaxFilas)
                return Json(new { success = false, message = $"El archivo tiene más de {MaxFilas} filas. Divídalo en partes." });

            var r = await _rrhh.ImportarAsync(tipo, m.Filas, m.SoloValidar, TienePantalla("Ver datos salariales de empleados"));
            if (r == null)
                return Json(new { success = false, message = "No se pudo procesar el archivo en el servidor. Intente de nuevo." });
            return Content(new Newtonsoft.Json.Linq.JObject { ["success"] = true, ["errores"] = r["Errores"], ["resumen"] = r["Resumen"] }.ToString(Newtonsoft.Json.Formatting.None), "application/json");
        }
    }
}
