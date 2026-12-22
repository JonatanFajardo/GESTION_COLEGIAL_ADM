using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Models;
using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models.Graduacion;
using System;
using System.Collections.Generic;
using System.Linq;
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

        private string HistoricosPath => RutasApp.MapPath("~/App_Data/graduados-historicos.json");

        public async Task<ActionResult> Index()
        {
            // Promociones que ya tienen graduados: para imprimir su acta y sus diplomas.
            var todos = (await new AlumnosGraduadosService().ListAsync(HistoricosPath))?.ToList() ?? new List<AlumnoGraduadoViewModel>();
            ViewBag.AniosGraduados = todos.Select(g => g.AluGrad_AnioGraduacion).Where(a => a > 0).Distinct().OrderByDescending(a => a).ToList();
            ViewBag.NivelesGraduados = todos.Select(g => (g.AluGrad_NivelEducativo ?? "").Trim()).Where(n => n != "").Distinct().OrderBy(n => n).ToList();
            return View();
        }

        /// <summary>/graduacionalumnos/acta?anio=2025&amp;nivel=Educación media — acta con la lista de graduados de la promoción.</summary>
        public async Task<ActionResult> Acta(int anio, string nivel) => await ActaODiplomas(anio, nivel, null, false);

        /// <summary>/graduacionalumnos/diplomas?anio=2025&amp;nivel=…&amp;id=12 — un diploma por graduado, o el de un solo alumno con id.</summary>
        public async Task<ActionResult> Diplomas(int anio, string nivel, int? id) => await ActaODiplomas(anio, nivel, id, true);

        private async Task<ActionResult> ActaODiplomas(int anio, string nivel, int? id, bool diplomas)
        {
            var todos = (await new AlumnosGraduadosService().ListAsync(HistoricosPath))?.ToList() ?? new List<AlumnoGraduadoViewModel>();
            var lista = todos.Where(g => g.AluGrad_AnioGraduacion == anio
                                         && (string.IsNullOrWhiteSpace(nivel) || string.Equals((g.AluGrad_NivelEducativo ?? "").Trim(), nivel.Trim(), StringComparison.OrdinalIgnoreCase))
                                         && (!id.HasValue || g.AluGrad_Id == id.Value))
                .OrderBy(g => g.AluGrad_NivelEducativo).ThenBy(g => g.AluGrad_NombreCompleto).ToList();
            if (lista.Count == 0) return RedirectToAction("Index", new { tab = "directorio" });
            var inst = new InstitutoConfigService().Load(RutasApp.MapPath("~/App_Data/instituto-config.json"));
            return View("ActaGraduacion", new ActaGraduacionViewModel
            {
                Institucion = inst.Nombre, Direccion = inst.Direccion, Anio = anio, Nivel = string.IsNullOrWhiteSpace(nivel) ? null : nivel.Trim(),
                Fecha = HoraHonduras.Hoy, Diplomas = diplomas, Graduados = lista
            });
        }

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
