using GESTION_COLEGIAL.Business.Extensions;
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
    /// Biblioteca (API Biblioteca): catálogo, mostrador, cola de reservas, reglas y multas.
    /// Las listas que solo pinta el navegador viajan tal cual (JObject); las que pinta el servidor
    /// (ficha del alumno, portal, encabezados) van tipadas.
    /// </summary>
    public class BibliotecaService
    {
        private const string Base = "Biblioteca/";

        private static BibliotecaResultadoViewModel Fallo(string mensaje) => new BibliotecaResultadoViewModel { Ok = false, Mensaje = mensaje };

        /// <summary>Filas de una lectura; lista vacía si la API falla.</summary>
        public async Task<List<JObject>> ListaAsync(string accionYParametros)
        {
            try { return await SendHttpClient.GetAsync<JObject>(Base + accionYParametros) ?? new List<JObject>(); }
            catch { return new List<JObject>(); }
        }

        /// <summary>Una fila; null si no existe o la API falla.</summary>
        public async Task<JObject> UnoAsync(string accionYParametros)
        {
            try { return await SendHttpClient.GetSingleAsync<JObject>(Base + accionYParametros); }
            catch { return null; }
        }

        public async Task<BibliotecaResumenViewModel> ResumenAsync()
        {
            try { return await ApiRequests.GetSingleAsync<BibliotecaResumenViewModel>(Base + "ResumenAsync") ?? new BibliotecaResumenViewModel(); }
            catch { return new BibliotecaResumenViewModel(); }
        }

        public async Task<BibliotecaReglasViewModel> ReglasAsync()
        {
            try { return await ApiRequests.GetSingleAsync<BibliotecaReglasViewModel>(Base + "ReglasAsync") ?? new BibliotecaReglasViewModel(); }
            catch { return new BibliotecaReglasViewModel(); }
        }

        private static async Task<List<BibliotecaMovimientoViewModel>> Movimientos(string url)
        {
            try { return (await ApiRequests.ListAsync<BibliotecaMovimientoViewModel>(url))?.ToList() ?? new List<BibliotecaMovimientoViewModel>(); }
            catch { return new List<BibliotecaMovimientoViewModel>(); }
        }

        public Task<List<BibliotecaMovimientoViewModel>> AlumnoAsync(int aluId) => Movimientos($"{Base}AlumnoAsync?aluId={aluId}");

        /// <summary>Portal: la API solo devuelve algo si el alumno es hijo del encargado de la cuenta.</summary>
        public Task<List<BibliotecaMovimientoViewModel>> PortalAsync(int usuId, int aluId) =>
            Movimientos($"{Base}PortalAsync?aluId={aluId}&usuId={usuId}");

        /// <summary>Escritura: la API responde { Ok, Id, Estado, Detalle, Monto, Fecha, Cantidad, Mensaje }.</summary>
        public async Task<BibliotecaResultadoViewModel> PostAsync(string accion, object model, string general)
        {
            try { return await ApiRequests.PostAsyncWithResponse<BibliotecaResultadoViewModel>(Base + accion, model) ?? Fallo(general); }
            catch { return Fallo("No se pudo conectar con el servidor. Intente de nuevo."); }
        }
    }
}
