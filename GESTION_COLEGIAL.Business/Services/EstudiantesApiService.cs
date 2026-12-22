using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using Newtonsoft.Json.Linq;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services
{
    /// <summary>
    /// Llamadas de las pantallas de Estudiantes a la API (scripts 125 a 128): altas y bajas, salud, reportes de disciplina,
    /// mensajes con hilo, portal de padres y pre-inscripción. Las lecturas devuelven las filas tal cual (JArray);
    /// las escrituras devuelven si hubo error y el mensaje de la API (en éxito, el dato útil: un Id o un aviso).
    /// </summary>
    public class EstudiantesApiService
    {
        public static string Q(string valor) => Uri.EscapeDataString(valor ?? "");

        /// <summary>Filas de una lectura (vacío si la API responde con error).</summary>
        public async Task<JArray> ListaAsync(string url)
        {
            string crudo = await SendHttpClient.GetRawAsync(url);
            try { return JToken.Parse(crudo) as JArray ?? new JArray(); }
            catch { return new JArray(); }
        }

        public async Task<JObject> UnoAsync(string url) => (await ListaAsync(url)).FirstOrDefault() as JObject;

        public Task<RespuestaApi> PostAsync(string url, object modelo) => SendHttpClient.PostConMensajeAsync(url, modelo);

        public static string Texto(JToken fila, string campo) => fila?[campo]?.Type == JTokenType.Null ? null : fila?[campo]?.ToString();
        public static int Entero(JToken fila, string campo) => int.TryParse(fila?[campo]?.ToString(), out int v) ? v : 0;
    }
}
