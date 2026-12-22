using GESTION_COLEGIAL.Business.Helpers;
using Newtonsoft.Json.Linq;
using System;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services
{
    /// <summary>
    /// Tareas y entregas, plan de clases, series del calendario y reporte de sustituciones (scripts 119-121 de la API).
    /// La API responde JSON ya armado: las lecturas lo entregan tal cual y las escrituras devuelven { Ok, Mensaje, ... }.
    /// El alcance del docente lo fija la API con el usuario firmado.
    /// </summary>
    public class DocenteCalendarioService
    {
        /// <summary>Lectura: el JSON de la API ("[]" si falla la llamada).</summary>
        public Task<string> LeerAsync(string url) => SendHttpClient.GetRawAsync(url);

        /// <summary>Lectura de un objeto: null si la API no respondió un objeto.</summary>
        public async Task<JObject> LeerObjetoAsync(string url)
        {
            try { return JToken.Parse(await SendHttpClient.GetRawAsync(url)) as JObject; }
            catch { return null; }
        }

        /// <summary>Escritura: siempre un objeto con Ok y, si no se pudo, Mensaje.</summary>
        public async Task<JObject> EscribirAsync(string url, object model)
        {
            try
            {
                JObject r = await SendHttpClient.PostAsyncWithResponse<JObject>(url, model);
                return r ?? Fallo("No se pudo completar la acción. Intente de nuevo.");
            }
            catch { return Fallo("No se pudo conectar con el servidor. Intente de nuevo."); }
        }

        /// <summary>Escritura que puede responder una lista (vista previa): devuelve el JSON sea objeto o arreglo.</summary>
        public async Task<JToken> EscribirTokenAsync(string url, object model)
        {
            try { return await SendHttpClient.PostAsyncWithResponse<JToken>(url, model) ?? Fallo("No se pudo completar la acción. Intente de nuevo."); }
            catch { return Fallo("No se pudo conectar con el servidor. Intente de nuevo."); }
        }

        private static JObject Fallo(string mensaje) => new JObject { ["Ok"] = false, ["Mensaje"] = mensaje };

        public static string F(DateTime d) => d.ToString("yyyy-MM-dd");
    }
}
