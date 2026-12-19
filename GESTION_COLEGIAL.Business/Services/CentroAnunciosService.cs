using GESTION_COLEGIAL.Business.Helpers;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services
{
    public class CentroAnunciosService
    {
        // GET /api/v1/CentroAnuncios/ListAsync
        public async Task<List<dynamic>> ListAsync()
            => await SendHttpClient.GetAsync<dynamic>("CentroAnuncios/ListAsync");

        // GET /api/v1/CentroAnuncios/OpcionesAsync?tipo=nivel|grado|seccion&padre=
        // Para tipo=grupo se manda el alcance de la sesión (empleado y permisos); la API lo vuelve a validar.
        public async Task<List<dynamic>> OpcionesAsync(string tipo, int? padre, int? empId = null, bool puedeEditar = false, bool puedeMiembros = false, bool verRestringidos = false)
            => await SendHttpClient.GetAsync<dynamic>("CentroAnuncios/OpcionesAsync?tipo=" + System.Uri.EscapeDataString(tipo ?? "") + (padre.HasValue ? "&padre=" + padre.Value : "")
                + (empId.HasValue ? "&empId=" + empId.Value : "")
                + "&puedeEditar=" + (puedeEditar ? "true" : "false")
                + "&puedeMiembros=" + (puedeMiembros ? "true" : "false")
                + "&verRestringidos=" + (verRestringidos ? "true" : "false"));

        // POST /api/v1/CentroAnuncios/CreateAsync
        public async Task<bool> CreateAsync(dynamic model)
            => await SendHttpClient.PostAsync("CentroAnuncios/CreateAsync", model);

        // Igual que CreateAsync pero devuelve el mensaje de la API (error de validación, por ejemplo el grupo sin miembros).
        public async Task<(bool Error, string Mensaje)> CreateConMensajeAsync(object model)
        {
            try
            {
                var r = await SendHttpClient.PostAsyncWithResponse<RespuestaAnuncio>("CentroAnuncios/CreateAsync", model);
                if (r == null) return (true, null);
                return (r.Access, r.Access ? r.Message : null);
            }
            catch { return (true, null); }
        }

        /// <summary>Igual que CreateConMensajeAsync, y además devuelve el Id del anuncio creado (para adjuntarle archivos).</summary>
        public async Task<(bool Error, string Mensaje, int Id)> CreateConIdAsync(object model)
        {
            try
            {
                var r = await SendHttpClient.PostAsyncWithResponse<RespuestaAnuncio>("CentroAnuncios/CreateAsync", model);
                if (r == null) return (true, null, 0);
                int id = 0;
                if (!r.Access && r.Data != null) int.TryParse(r.Data["Anu_Id"]?.ToString(), out id);
                return (r.Access, r.Access ? r.Message : null, id);
            }
            catch { return (true, null, 0); }
        }

        private class RespuestaAnuncio
        {
            public bool Access { get; set; }
            public string Message { get; set; }
            public Newtonsoft.Json.Linq.JToken Data { get; set; }
        }

        // POST /api/v1/CentroAnuncios/DeleteAsync
        public async Task<bool> DeleteAsync(dynamic model)
            => await SendHttpClient.PostAsync("CentroAnuncios/DeleteAsync", model);
    }
}
