using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Filters;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Hub de graduacion: tabs de candidatos, directorio de graduados y backfill historico.
    /// El directorio consume los endpoints existentes de AlumnosGraduadosController.
    /// </summary>
    [SessionManager("Graduación de Alumnos")]
    public class GraduacionAlumnosController : BaseController
    {
        private readonly GraduacionService _service = new GraduacionService();
        private readonly ConfiguracionService _configuracion = new ConfiguracionService();
        private readonly RequisitosGraduacionService _requisitos = new RequisitosGraduacionService();

        public ActionResult Index() => View();

        [HttpGet]
        public async Task<ActionResult> NotaMinimaAsync()
        {
            decimal valor = await _configuracion.GetNotaMinimaAprobacionAsync();
            return Json(new { valor });
        }

        [HttpPost]
        public async Task<ActionResult> NotaMinimaAsync(decimal valor)
        {
            if (valor < 0 || valor > 100)
                return AjaxResult(new { mensaje = "El valor debe estar entre 0 y 100." }, false);
            int usuarioId = GetUsuarioId();
            bool error = await _configuracion.SetNotaMinimaAprobacionAsync(valor, usuarioId);
            return AjaxResult(new { valor }, !error);
        }

        [HttpGet]
        public async Task<ActionResult> ListCandidatosAsync()
        {
            var data = (await _service.ListCandidatosAsync()).ToList();
            // Requisitos de graduación de la carrera: quien no completa su plan queda bloqueado (el
            // procedimiento de graduar también lo rechaza).
            var avance = (await _requisitos.AvanceAsync(null, null, null, true)).ToDictionary(a => a.Alu_Id);
            foreach (var c in data)
            {
                if (!avance.TryGetValue(c.Alu_Id, out var a)) continue;
                c.RequisitosEstado = a.Estado;
                c.RequisitosFaltantes = a.Faltantes;
                if (a.Estado != "incompleto") continue;
                c.EstadoValidacion = string.Equals(c.EstadoValidacion, "Cumple", StringComparison.OrdinalIgnoreCase)
                    ? "Requisitos pendientes" : "Múltiples motivos";
                c.MotivosBloqueo = (c.MotivosBloqueo ?? "") + "Requisitos de graduación: " + a.Faltantes + "; ";
            }
            return AjaxResult(data);
        }

        [HttpPost]
        public async Task<ActionResult> GraduarAsync(int alumnoId)
        {
            int usuarioId = GetUsuarioId();
            var resultado = await _service.GraduarAsync(alumnoId, usuarioId);
            return AjaxResult(resultado, resultado.Exitoso);
        }

        /// <summary>Ruta legada: el backfill ahora vive como tab del hub.</summary>
        public ActionResult BackfillIndex() => RedirectToAction("Index", new { tab = "backfill" });

        [HttpPost]
        public async Task<ActionResult> BackfillAsync(int? anio, int? topN, bool? dryRun)
        {
            var resultado = await _service.BackfillAsync(anio, topN ?? 50, dryRun ?? true);
            return AjaxResult(resultado);
        }
    }
}
