using GESTION_COLEGIAL.Business.Extensions;
using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services
{
    /// <summary>
    /// Comentarios del docente en el boletín (API ComentariosBoletin, script 102): banco de comentarios
    /// codificados, captura por alumno × materia × parcial, comentario general del docente guía y
    /// consulta para el boletín, la ficha del alumno y el portal de padres.
    /// </summary>
    public class ComentariosBoletinService
    {
        private const string Base = "ComentariosBoletin/";
        private const string SinConexion = "No se pudo conectar con el servidor. Intente de nuevo.";

        private static async Task<List<T>> Lista<T>(string url)
        {
            try { return (await ApiRequests.ListAsync<T>(Base + url))?.ToList() ?? new List<T>(); }
            catch { return new List<T>(); }
        }

        private static async Task<ComentarioResultadoViewModel> Escribir(string url, object modelo, string general)
        {
            try
            {
                return await ApiRequests.PostAsyncWithResponse<ComentarioResultadoViewModel>(Base + url, modelo)
                       ?? new ComentarioResultadoViewModel { Ok = false, Mensaje = general };
            }
            catch { return new ComentarioResultadoViewModel { Ok = false, Mensaje = SinConexion }; }
        }

        // ── Banco ──
        public Task<List<ComentarioBancoViewModel>> BancoAsync(bool soloActivos) => Lista<ComentarioBancoViewModel>($"BancoAsync?soloActivos={soloActivos}");
        public Task<List<ComentarioCategoriaViewModel>> CategoriasAsync() => Lista<ComentarioCategoriaViewModel>("CategoriasAsync");

        public async Task<ComentarioConfigViewModel> ConfigAsync()
        {
            try { return await ApiRequests.GetSingleAsync<ComentarioConfigViewModel>(Base + "ConfigAsync") ?? new ComentarioConfigViewModel(); }
            catch { return new ComentarioConfigViewModel(); }
        }

        public Task<ComentarioResultadoViewModel> CategoriaGuardarAsync(int? ccaId, string nombre, int orden, int usuario) =>
            Escribir("CategoriaGuardarAsync", new { Cca_Id = ccaId, Nombre = nombre, Orden = orden, Usuario = usuario }, "No se pudo guardar la categoría.");

        public Task<ComentarioResultadoViewModel> CategoriaEliminarAsync(int ccaId, int usuario) =>
            Escribir("CategoriaEliminarAsync", new { Id = ccaId, Usuario = usuario }, "No se pudo borrar la categoría.");

        public Task<ComentarioResultadoViewModel> BancoGuardarAsync(int? cboId, int ccaId, string codigo, string texto, bool esActivo, int usuario) =>
            Escribir("BancoGuardarAsync", new { Cbo_Id = cboId, Cca_Id = ccaId, Codigo = codigo, Texto = texto, EsActivo = esActivo, Usuario = usuario },
                     "No se pudo guardar el comentario del banco.");

        public Task<ComentarioResultadoViewModel> BancoEliminarAsync(int cboId, int usuario) =>
            Escribir("BancoEliminarAsync", new { Id = cboId, Usuario = usuario }, "No se pudo borrar el comentario del banco.");

        public Task<ComentarioResultadoViewModel> ConfigGuardarAsync(int maxCodigos, int usuario) =>
            Escribir("ConfigGuardarAsync", new { MaxCodigos = maxCodigos, Usuario = usuario }, "No se pudo guardar la configuración.");

        // ── Captura (texto JSON crudo: con error de alcance llega { Error, Message }) ──
        public Task<string> MateriaRawAsync(int horId, int pacId, int usuId) =>
            SendHttpClient.GetRawAsync($"{Base}MateriaAsync?horId={horId}&pacId={pacId}&usuId={usuId}");

        public Task<string> GeneralRawAsync(int seaId, int semId, int pacId, int usuId) =>
            SendHttpClient.GetRawAsync($"{Base}GeneralAsync?seaId={seaId}&semId={semId}&pacId={pacId}&usuId={usuId}");

        public Task<List<ComentarioSeccionViewModel>> SeccionesAsync(int usuId) => Lista<ComentarioSeccionViewModel>($"SeccionesAsync?usuId={usuId}");

        public Task<ComentarioResultadoViewModel> GuardarAsync(int aluId, int? horId, int? seaId, int? semId, int pacId, string codigos, string texto, int usuario) =>
            Escribir("GuardarAsync", new { Alu_Id = aluId, Hor_Id = horId, Sea_Id = seaId, Sem_Id = semId, Pac_Id = pacId, Codigos = codigos, Texto = texto, Usuario = usuario },
                     "No se pudo guardar el comentario.");

        // ── Consulta ──
        public Task<List<ComentarioAlumnoViewModel>> AlumnoAsync(int aluId, int anio) => Lista<ComentarioAlumnoViewModel>($"AlumnoAsync?aluId={aluId}&anio={anio}");

        public Task<List<ComentarioAlumnoViewModel>> PortalAsync(int usuId, int aluId, int? anio) =>
            Lista<ComentarioAlumnoViewModel>($"PortalAsync?usuId={usuId}&aluId={aluId}" + (anio.HasValue ? $"&anio={anio}" : ""));
    }
}
