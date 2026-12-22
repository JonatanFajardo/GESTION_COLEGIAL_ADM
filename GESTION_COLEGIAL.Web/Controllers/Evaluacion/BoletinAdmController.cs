using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Models;
using System;
using System.Collections.Generic;
using GESTION_COLEGIAL.UI.Filters;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    [SessionManager("Boletín de calificaciones")]
    public class BoletinAdmController : BaseController
    {
        private readonly BoletinAdmService _service = new BoletinAdmService();
        private readonly AlumnosService    _alumnos = new AlumnosService();
        private readonly EscalaNotasService _escala = new EscalaNotasService();
        private readonly CierresParcialService _cierres = new CierresParcialService();

        public ActionResult Index() => View();

        /// <summary>
        /// Informe de progreso a mitad de parcial: por alumno o sección, las notas acumuladas hasta hoy con las
        /// actividades ya calificadas. Siempre dice «provisional» mientras el parcial no esté publicado. Imprimible.
        /// /boletinadm/progreso?anio=2026&amp;semId=1&amp;pacId=2&amp;nivId=2&amp;cunId=6&amp;seaId=18&amp;aluId=
        /// </summary>
        public async Task<ActionResult> Progreso(int? anio, int? semId, int? pacId, int? nivId, int? cunId, int? seaId, int? aluId)
        {
            var anios = ((await new AniosLectivosService().ListAsync(incluirArchivados: true)) ?? System.Linq.Enumerable.Empty<AnioLectivoViewModel>())
                .Where(a => a.Ani_Estado >= 3).OrderByDescending(a => a.Ani_Anio).ToList();
            var elegido = anios.FirstOrDefault(a => anio.HasValue && a.Ani_Anio == anio.Value)
                          ?? anios.FirstOrDefault(a => a.Ani_EsActual) ?? anios.FirstOrDefault(a => a.Ani_EsActivo) ?? anios.FirstOrDefault();
            var modelo = new ProgresoIndexViewModel
            {
                Anios = anios, Anio = elegido, Hoy = HoraHonduras.Hoy,
                Institucion = new InstitutoConfigService().Load(RutasApp.MapPath("~/App_Data/instituto-config.json")).Nombre
            };
            if (elegido == null) return View(modelo);

            modelo.Periodos = await _cierres.PeriodosAsync(elegido.Ani_Anio);
            var actual = modelo.Periodos.FirstOrDefault(p => p.Sem_Id == semId && p.Pac_Id == pacId)
                         ?? modelo.Periodos.FirstOrDefault(p => !p.EstaCerrado) ?? modelo.Periodos.FirstOrDefault();
            modelo.SemId = actual?.Sem_Id ?? 1;
            modelo.PacId = actual?.Pac_Id ?? 1;

            var rep = new ReportesAcademicosService();
            modelo.Secciones = await rep.SeccionesAsync(elegido.Ani_Id);
            if (!modelo.Secciones.Any(f => f.Niv_Id == nivId)) nivId = null;
            if (!nivId.HasValue || !modelo.Secciones.Any(f => f.Niv_Id == nivId && f.Cun_Id == cunId)) cunId = null;
            if (!cunId.HasValue || !modelo.Secciones.Any(f => f.Cun_Id == cunId && f.Sea_Id == seaId)) seaId = null;
            modelo.NivId = nivId; modelo.CunId = cunId; modelo.SeaId = seaId;

            if (seaId.HasValue)
            {
                modelo.Alumnos = await rep.AlumnosSeccionAsync(seaId.Value);
                if (!modelo.Alumnos.Any(a => a.Alu_Id == aluId)) aluId = null;
                modelo.AluId = aluId;
                modelo.Filas = await rep.ProgresoAsync(elegido.Ani_Anio, modelo.SemId, modelo.PacId, seaId.Value, aluId);
            }
            return View(modelo);
        }

        // GET: BoletinAdm/EscalaAsync -> rangos de la escala para traducir el promedio a concepto.
        public async Task<ActionResult> EscalaAsync()
        {
            var result = await _escala.ListAsync();
            return AjaxResult(result);
        }

        public async Task<ActionResult> DropdownsAsync()
        {
            var alumnos = await _alumnos.ListAsync();
            return Json(new
            {
                alumnos = alumnos.Select(a => new { id = a.Alu_Id, texto = a.Alu_Nombre })
            });
        }

        // GET: BoletinAdm/PublicacionAsync?anio= -> estado de los parciales del año (Cierre de parciales):
        // los que tienen notas y no están publicados se muestran como "Resultados provisionales".
        public async Task<ActionResult> PublicacionAsync(int anio)
        {
            var result = await _cierres.PeriodosAsync(anio);
            return AjaxResult(result);
        }

        // GET: BoletinAdm/GetAsync?Alu_Id=&Anio=
        public async Task<ActionResult> GetAsync(int Alu_Id, int Anio)
        {
            var result = await _service.GetAsync(Alu_Id, Anio);
            return AjaxResult(result);
        }
    }
}
