using GESTION_COLEGIAL.Business.Extensions;
using GESTION_COLEGIAL.Business.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services
{
    /// <summary>
    /// Grupos y actividades (API GruposActividades): grupos del año, miembros, elegibilidad y las
    /// escrituras. Todas las lecturas mandan el alcance de la sesión (empleado y permisos); la API
    /// y su procedimiento lo vuelven a validar.
    /// </summary>
    public class GruposActividadesService
    {
        private const string Base = "GruposActividades/";

        private static string Q(int? empId, bool editar, bool miembros, bool restringidos) =>
            (empId.HasValue ? "&empId=" + empId.Value : "") +
            "&puedeEditar=" + (editar ? "true" : "false") +
            "&puedeMiembros=" + (miembros ? "true" : "false") +
            "&verRestringidos=" + (restringidos ? "true" : "false");

        private static GrupoResultadoViewModel Fallo(string mensaje) => new GrupoResultadoViewModel { Ok = false, Mensaje = mensaje };

        private static async Task<List<T>> Lista<T>(string url)
        {
            try { return (await ApiRequests.ListAsync<T>(url))?.ToList() ?? new List<T>(); }
            catch { return new List<T>(); }
        }

        public Task<List<GrupoAnioViewModel>> AniosAsync() => Lista<GrupoAnioViewModel>(Base + "AniosAsync");

        public Task<List<GrupoEmpleadoViewModel>> EmpleadosAsync() => Lista<GrupoEmpleadoViewModel>(Base + "EmpleadosAsync");

        public Task<List<GrupoViewModel>> ListAsync(int aniId, bool soloMios, string tipo, int? empId, bool editar, bool miembros, bool restringidos) =>
            Lista<GrupoViewModel>($"{Base}ListAsync?aniId={aniId}&soloMios={(soloMios ? "true" : "false")}&tipo={Uri.EscapeDataString(tipo ?? "")}{Q(empId, editar, miembros, restringidos)}");

        public async Task<GrupoDetalleViewModel> FindAsync(int gruId, int? empId, bool editar, bool miembros, bool restringidos)
        {
            try { return await ApiRequests.GetSingleAsync<GrupoDetalleViewModel>($"{Base}FindAsync?value={gruId}{Q(empId, editar, miembros, restringidos)}"); }
            catch { return null; }
        }

        public Task<List<GrupoMiembroViewModel>> MiembrosAsync(int gruId, bool historial, int? empId, bool editar, bool miembros, bool restringidos) =>
            Lista<GrupoMiembroViewModel>($"{Base}MiembrosAsync?value={gruId}&historial={(historial ? "true" : "false")}{Q(empId, editar, miembros, restringidos)}");

        public Task<List<GrupoAlumnoBuscadoViewModel>> BuscarAlumnosAsync(int gruId, string texto, int? empId, bool editar, bool miembros, bool restringidos) =>
            Lista<GrupoAlumnoBuscadoViewModel>($"{Base}BuscarAlumnosAsync?value={gruId}&texto={Uri.EscapeDataString(texto ?? "")}{Q(empId, editar, miembros, restringidos)}");

        public Task<List<GrupoDeAlumnoViewModel>> DeAlumnoAsync(int aluId, int? empId, bool editar, bool miembros, bool restringidos) =>
            Lista<GrupoDeAlumnoViewModel>($"{Base}DeAlumnoAsync?value={aluId}{Q(empId, editar, miembros, restringidos)}");

        public Task<List<GrupoPortalViewModel>> PortalAsync(int usuId, int aluId) =>
            Lista<GrupoPortalViewModel>($"{Base}PortalAsync?usuId={usuId}&value={aluId}");

        private static async Task<GrupoResultadoViewModel> Post(string accion, object model, string general)
        {
            try { return await ApiRequests.PostAsyncWithResponse<GrupoResultadoViewModel>(Base + accion, model) ?? Fallo(general); }
            catch { return Fallo("No se pudo conectar con el servidor. Intente de nuevo."); }
        }

        public Task<GrupoResultadoViewModel> GuardarAsync(GrupoGuardarViewModel model) => Post("GuardarAsync", model, "No se pudo guardar el grupo.");
        public Task<GrupoResultadoViewModel> EliminarAsync(GrupoEliminarViewModel model) => Post("EliminarAsync", model, "No se pudo borrar el grupo.");
        public Task<GrupoResultadoViewModel> CopiarAsync(GrupoCopiarViewModel model) => Post("CopiarAsync", model, "No se pudieron copiar los grupos.");
        public Task<GrupoResultadoViewModel> AgregarMiembroAsync(GrupoMiembroAgregarViewModel model) => Post("AgregarMiembroAsync", model, "No se pudo agregar al alumno.");
        public Task<GrupoResultadoViewModel> CambiarPapelAsync(GrupoMiembroPapelViewModel model) => Post("CambiarPapelAsync", model, "No se pudo cambiar el papel.");
        public Task<GrupoResultadoViewModel> QuitarMiembroAsync(GrupoMiembroQuitarViewModel model) => Post("QuitarMiembroAsync", model, "No se pudo quitar al alumno.");
    }
}
