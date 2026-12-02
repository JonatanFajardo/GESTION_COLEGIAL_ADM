using GESTION_COLEGIAL.Business.Extensions;
using GESTION_COLEGIAL.Business.Models;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services
{
    /// <summary>
    /// Requisitos de graduación por carrera (API RequisitosGraduacion, script 096): planes con etapas y
    /// requisitos, tipos de horas, avance por alumno, horas, marcas manuales, exenciones y el portal.
    /// </summary>
    public class RequisitosGraduacionService
    {
        private const string Base = "RequisitosGraduacion/";

        private static async Task<List<T>> Lista<T>(string url)
        {
            try { return (await ApiRequests.ListAsync<T>(url))?.ToList() ?? new List<T>(); }
            catch { return new List<T>(); }
        }

        public Task<List<GraduacionPlanViewModel>> PlanesAsync() => Lista<GraduacionPlanViewModel>($"{Base}PlanesAsync");
        public Task<List<GraduacionPlanViewModel>> PlanNodosAsync(int id) => Lista<GraduacionPlanViewModel>($"{Base}PlanNodosAsync?id={id}");
        public Task<List<GraduacionRequisitoViewModel>> PlanRequisitosAsync(int id) => Lista<GraduacionRequisitoViewModel>($"{Base}PlanRequisitosAsync?id={id}");
        public Task<List<GraduacionConceptoViewModel>> ConceptosAsync() => Lista<GraduacionConceptoViewModel>($"{Base}ConceptosAsync");

        public Task<List<GraduacionOpcionViewModel>> OpcionesAsync(string tipo, int? curId = null, int? cunId = null) =>
            Lista<GraduacionOpcionViewModel>($"{Base}OpcionesAsync?tipo={tipo}"
                + (curId.HasValue ? $"&curId={curId}" : "") + (cunId.HasValue ? $"&cunId={cunId}" : ""));

        public Task<List<GraduacionAvanceViewModel>> AvanceAsync(int? curId, int? cunId, int? secId, bool soloCandidatos) =>
            Lista<GraduacionAvanceViewModel>($"{Base}AvanceAsync?soloCandidatos={(soloCandidatos ? "true" : "false")}"
                + (curId.HasValue ? $"&curId={curId}" : "") + (cunId.HasValue ? $"&cunId={cunId}" : "") + (secId.HasValue ? $"&secId={secId}" : ""));

        public async Task<GraduacionAvanceViewModel> AlumnoAsync(int aluId) =>
            (await Lista<GraduacionAvanceViewModel>($"{Base}AvanceAsync?aluId={aluId}")).FirstOrDefault();

        public Task<List<GraduacionLineaViewModel>> AvanceAlumnoAsync(int aluId) => Lista<GraduacionLineaViewModel>($"{Base}AvanceAlumnoAsync?aluId={aluId}");
        public Task<List<GraduacionHoraViewModel>> HorasAsync(int aluId) => Lista<GraduacionHoraViewModel>($"{Base}HorasAsync?aluId={aluId}");

        public Task<List<GraduacionHistorialViewModel>> HistorialAsync(int? pgrId, int? aluId) =>
            Lista<GraduacionHistorialViewModel>($"{Base}HistorialAsync?"
                + (pgrId.HasValue ? $"pgrId={pgrId}" : "") + (aluId.HasValue ? $"&aluId={aluId}" : ""));

        public Task<List<GraduacionLineaViewModel>> PortalAsync(int usuId, int aluId) =>
            Lista<GraduacionLineaViewModel>($"{Base}PortalAsync?aluId={aluId}&usuId={usuId}");

        public async Task<GraduacionRespuestaViewModel> PostAsync(string accion, GraduacionAccionViewModel model)
        {
            try
            {
                return await ApiRequests.PostAsyncWithResponse<GraduacionRespuestaViewModel>(Base + accion, model)
                       ?? new GraduacionRespuestaViewModel { Ok = false, Mensaje = "No se pudo guardar." };
            }
            catch { return new GraduacionRespuestaViewModel { Ok = false, Mensaje = "No se pudo conectar con el servidor. Intente de nuevo." }; }
        }
    }
}
