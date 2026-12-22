using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Models;
using GESTION_COLEGIAL.UI.Extensions;
using GESTION_COLEGIAL.UI.Filters;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Cuadro de honor: ranking de los mejores alumnos del año en dos niveles (Honor / Honor
    /// Superior) según los umbrales de la Escala de notas. Lo usa dirección.
    /// </summary>
    [SessionManager("Cuadro de honor")]
    public class CuadroHonorController : BaseController
    {
        private readonly EscalaNotasService _service = new EscalaNotasService();
        private readonly NivelesEducativosService _niveles = new NivelesEducativosService();
        private readonly SeccionesService _secciones = new SeccionesService();

        public async Task<ActionResult> Index()
        {
            ViewBag.AnioActual = DateTime.Now.Year;
            var cfg = await _service.ConfigGet();
            ViewBag.UmbralHonor = cfg?.Chc_UmbralHonor ?? 90;
            ViewBag.UmbralSuperior = cfg?.Chc_UmbralHonorSuperior ?? 95;
            return View();
        }

        public async Task<ActionResult> DropdownsAsync()
        {
            var nivelesTask = _niveles.ListAsync();
            var seccionesTask = _secciones.ListAsync();
            await Task.WhenAll(nivelesTask, seccionesTask);

            return Json(new
            {
                niveles = nivelesTask.Result.Select(n => new { id = n.Niv_Id, texto = n.Niv_Descripcion }),
                secciones = seccionesTask.Result.Select(s => new { id = s.Sec_Id, texto = s.Sec_Descripcion })
            });
        }

        // ───────────────────────────── Ranking de promedios ─────────────────────────────

        /// <summary>
        /// Pestaña «Ranking de promedios»: puesto 1, 2, 3… por sección y por grado, con el promedio del año (o de un
        /// semestre / parcial) y el desglose de cuántos alumnos caen en cada rango de la Escala de notas.
        /// /cuadrohonor/ranking?anio=2026&amp;semId=1&amp;pacId=2&amp;nivId=2&amp;cunId=6&amp;seaId=18&amp;vista=grado
        /// </summary>
        public async Task<ActionResult> Ranking(int? anio, int? semId, int? pacId, int? nivId, int? cunId, int? seaId, string vista)
        {
            var anios = ((await new AniosLectivosService().ListAsync(incluirArchivados: true)) ?? Enumerable.Empty<AnioLectivoViewModel>())
                .Where(a => a.Ani_Estado >= 3).OrderByDescending(a => a.Ani_Anio).ToList();
            var elegido = anios.FirstOrDefault(a => anio.HasValue && a.Ani_Anio == anio.Value)
                          ?? anios.FirstOrDefault(a => a.Ani_EsActual) ?? anios.FirstOrDefault(a => a.Ani_EsActivo) ?? anios.FirstOrDefault();

            var modelo = new RankingIndexViewModel
            {
                Anios = anios,
                Anio = elegido,
                SemId = semId is 1 or 2 ? semId : null,
                PacId = pacId is 1 or 2 ? pacId : null,
                Vista = vista == "grado" ? "grado" : "seccion",
                Institucion = new InstitutoConfigService().Load(RutasApp.MapPath("~/App_Data/instituto-config.json")).Nombre
            };
            modelo.PeriodoTexto = (modelo.SemId.HasValue ? (modelo.SemId == 1 ? "Primer semestre" : "Segundo semestre") : "Todo el año")
                                  + (modelo.PacId.HasValue ? (modelo.PacId == 1 ? " · Primer parcial" : " · Segundo parcial") : "");
            if (elegido == null) return View("Ranking", modelo);

            var rep = new ReportesAcademicosService();
            modelo.Secciones = await rep.SeccionesAsync(elegido.Ani_Id);

            // Cascada estricta: un hijo solo vale si pertenece a su padre.
            if (!modelo.Secciones.Any(f => f.Niv_Id == nivId)) nivId = null;
            if (!nivId.HasValue || !modelo.Secciones.Any(f => f.Niv_Id == nivId && f.Cun_Id == cunId)) cunId = null;
            if (!cunId.HasValue || !modelo.Secciones.Any(f => f.Cun_Id == cunId && f.Sea_Id == seaId)) seaId = null;
            modelo.NivId = nivId; modelo.CunId = cunId; modelo.SeaId = seaId;

            modelo.Filas = await rep.RankingAsync(elegido.Ani_Anio, modelo.SemId, modelo.PacId, nivId, cunId, seaId);
            modelo.Desglose = await rep.DesgloseAsync(elegido.Ani_Anio, modelo.SemId, modelo.PacId, nivId, cunId, seaId);
            return View("Ranking", modelo);
        }

        // GET: CuadroHonor/ListadoAsync?anio=&nivId=&secId=
        public async Task<ActionResult> ListadoAsync(int anio, int? nivId, int? secId)
        {
            var result = await _service.CuadroHonor(anio, nivId, secId);
            return AjaxResult(result);
        }
    }
}
