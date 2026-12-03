using GESTION_COLEGIAL.Business.Extensions;
using GESTION_COLEGIAL.Business.Models;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services
{
    /// <summary>
    /// Elementos fijos del horario (API HorarioElementos): recreos, almuerzo, formación y actos por año
    /// lectivo; desplegables en cascada, choques con una clase y lo que se pinta en el visor.
    /// </summary>
    public class HorarioElementosService
    {
        private const string Base = "HorarioElementos/";

        private static async Task<List<T>> Lista<T>(string url)
        {
            try { return (await ApiRequests.ListAsync<T>(url))?.ToList() ?? new List<T>(); }
            catch { return new List<T>(); }
        }

        private static HorarioElementoResultadoViewModel Fallo(string mensaje) =>
            new HorarioElementoResultadoViewModel { Ok = false, Mensaje = mensaje };

        private static async Task<HorarioElementoResultadoViewModel> Post(string accion, object model, string general)
        {
            try { return await ApiRequests.PostAsyncWithResponse<HorarioElementoResultadoViewModel>(Base + accion, model) ?? Fallo(general); }
            catch { return Fallo("No se pudo conectar con el servidor. Intente de nuevo."); }
        }

        /// <summary>Clases del horario que quedarían encima del elemento antes de guardarlo.</summary>
        public async Task<List<HorarioElementoClaseAfectadaViewModel>> AfectadasAsync(HorarioElementoGuardarViewModel model)
        {
            try { return await ApiRequests.PostAsyncWithResponse<List<HorarioElementoClaseAfectadaViewModel>>(Base + "AfectadasAsync", model) ?? new List<HorarioElementoClaseAfectadaViewModel>(); }
            catch { return new List<HorarioElementoClaseAfectadaViewModel>(); }
        }

        public Task<List<HorarioElementoViewModel>> ListAsync(int aniId) =>
            Lista<HorarioElementoViewModel>($"{Base}ListAsync?aniId={aniId}");

        public async Task<HorarioElementoViewModel> FindAsync(int id)
        {
            try { return await ApiRequests.GetSingleAsync<HorarioElementoViewModel>($"{Base}FindAsync?id={id}"); }
            catch { return null; }
        }

        public async Task<HorarioElementosVisorViewModel> VisorAsync(int anio) => new HorarioElementosVisorViewModel
        {
            Elementos = await Lista<HorarioElementoViewModel>($"{Base}VisorAsync?anio={anio}"),
            Secciones = await Lista<HorarioElementoSeccionViewModel>($"{Base}SeccionesVisorAsync?anio={anio}")
        };

        public Task<List<HorarioElementoOpcionViewModel>> OpcionesAsync(string nivel, int? aniId, int? nivId, int? cunId, int? mdaId) =>
            Lista<HorarioElementoOpcionViewModel>($"{Base}OpcionesAsync?nivel={nivel}"
                + (aniId.HasValue ? "&aniId=" + aniId : "") + (nivId.HasValue ? "&nivId=" + nivId : "")
                + (cunId.HasValue ? "&cunId=" + cunId : "") + (mdaId.HasValue ? "&mdaId=" + mdaId : ""));

        public Task<List<HorarioElementoChoqueViewModel>> ChoqueAsync(int cunId, int secId, int? mdaId, int anio, int diaId, int horaInicio, int horaFin) =>
            Lista<HorarioElementoChoqueViewModel>($"{Base}ChoqueAsync?cunId={cunId}&secId={secId}&anio={anio}&diaId={diaId}&horaInicio={horaInicio}&horaFin={horaFin}"
                + (mdaId.HasValue ? "&mdaId=" + mdaId : ""));

        public Task<HorarioElementoResultadoViewModel> GuardarAsync(HorarioElementoGuardarViewModel model) =>
            Post("GuardarAsync", model, "No se pudo guardar el elemento del horario.");

        public Task<HorarioElementoResultadoViewModel> EliminarAsync(HorarioElementoEliminarViewModel model) =>
            Post("EliminarAsync", model, "No se pudo quitar el elemento del horario.");
    }
}
