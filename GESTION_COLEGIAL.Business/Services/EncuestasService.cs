using GESTION_COLEGIAL.Business.Extensions;
using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using Newtonsoft.Json.Linq;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services
{
    /// <summary>
    /// Encuestas para las familias (API Encuestas). Las listas que solo pinta el navegador viajan
    /// tal cual (JObject); lo que pinta el servidor (portal) va tipado.
    /// </summary>
    public class EncuestasService
    {
        private const string Base = "Encuestas/";

        private static EncuestaResultadoViewModel Fallo(string mensaje) => new EncuestaResultadoViewModel { Ok = false, Mensaje = mensaje };

        public async Task<List<JObject>> ListaAsync(string accionYParametros)
        {
            try { return await SendHttpClient.GetAsync<JObject>(Base + accionYParametros) ?? new List<JObject>(); }
            catch { return new List<JObject>(); }
        }

        public async Task<JObject> UnoAsync(string accionYParametros)
        {
            try { return await SendHttpClient.GetSingleAsync<JObject>(Base + accionYParametros); }
            catch { return null; }
        }

        /// <summary>Escritura: la API responde { Ok, Id, Estado, Mensaje }.</summary>
        public async Task<EncuestaResultadoViewModel> PostAsync(string accion, object model, string general)
        {
            try { return await ApiRequests.PostAsyncWithResponse<EncuestaResultadoViewModel>(Base + accion, model) ?? Fallo(general); }
            catch { return Fallo("No se pudo conectar con el servidor. Intente de nuevo."); }
        }

        // ── Portal ──
        public async Task<List<PortalEncuestaViewModel>> PortalListaAsync(int usuId, int? aluId, bool incluirSilenciados)
        {
            try
            {
                return (await ApiRequests.ListAsync<PortalEncuestaViewModel>(
                    $"{Base}PortalListaAsync?usuId={usuId}&incluirSilenciados={(incluirSilenciados ? "true" : "false")}" + (aluId.HasValue ? "&aluId=" + aluId : "")))?.ToList()
                    ?? new List<PortalEncuestaViewModel>();
            }
            catch { return new List<PortalEncuestaViewModel>(); }
        }

        public async Task<List<PortalEncuestaFilaViewModel>> PortalDetalleAsync(int usuId, int enqId, int? aluId)
        {
            try
            {
                return (await ApiRequests.ListAsync<PortalEncuestaFilaViewModel>(
                    $"{Base}PortalDetalleAsync?usuId={usuId}&enqId={enqId}" + (aluId.HasValue ? "&aluId=" + aluId : "")))?.ToList()
                    ?? new List<PortalEncuestaFilaViewModel>();
            }
            catch { return new List<PortalEncuestaFilaViewModel>(); }
        }

        public Task<EncuestaResultadoViewModel> PortalResponderAsync(EncuestaResponderViewModel model) =>
            PostAsync("PortalResponderAsync", model, "No se pudo guardar su respuesta.");

        /// <summary>Junta las filas planas (una por opción) en preguntas con opciones y calcula los porcentajes.</summary>
        public static PortalEncuestaCompletaViewModel Armar(PortalEncuestaViewModel encuesta, List<PortalEncuestaFilaViewModel> filas, int aluId, string alumno)
        {
            var m = new PortalEncuestaCompletaViewModel { Encuesta = encuesta, Alu_Id = aluId, AlumnoNombre = alumno };
            m.VerResultados = filas.Any(f => f.Respondieron.HasValue);
            m.Respondieron = filas.Select(f => f.Respondieron ?? 0).DefaultIfEmpty(0).Max();
            foreach (var g in filas.GroupBy(f => f.Eqp_Id))
            {
                var p = new PortalEncuestaPreguntaViewModel { Id = g.Key, Texto = g.First().Eqp_Texto, Multiple = g.First().Eqp_Multiple };
                foreach (var f in g)
                {
                    int votos = f.Votos ?? 0;
                    p.Opciones.Add(new PortalEncuestaOpcionViewModel
                    {
                        Id = f.Eqo_Id, Texto = f.Eqo_Texto, Elegida = f.Elegida, Votos = votos,
                        Porcentaje = m.Respondieron > 0 ? (int)System.Math.Round(100.0 * votos / m.Respondieron) : 0
                    });
                }
                m.Preguntas.Add(p);
            }
            return m;
        }
    }
}
