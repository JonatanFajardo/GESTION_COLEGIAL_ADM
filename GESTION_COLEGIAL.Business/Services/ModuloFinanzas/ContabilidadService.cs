using GESTION_COLEGIAL.Business.Extensions;
using GESTION_COLEGIAL.Business.Models;
using System;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services.ModuloFinanzas
{
    /// <summary>
    /// Contabilidad contra la API (Contabilidad/...): otros ingresos, pagos de nómina y datos para los correos de cobro.
    /// Cada llamada devuelve { Access, Message, Data }: Access = true es un error y Message trae el motivo.
    /// </summary>
    public class ContabilidadService
    {
        private static RespuestaDatos Fallo(string mensaje = null) => new RespuestaDatos
        {
            Access = true,
            Message = mensaje ?? "No se pudo completar la operación: no tiene permiso o no hay conexión con el servidor."
        };

        public async Task<RespuestaDatos> GetAsync(string accion)
        {
            try { return await ApiRequests.GetSingleAsync<RespuestaDatos>("Contabilidad/" + accion) ?? Fallo(); }
            catch (Exception) { return Fallo(); }
        }

        public async Task<RespuestaDatos> PostAsync(string accion, object model)
        {
            try { return await ApiRequests.PostAsyncWithResponse<RespuestaDatos>("Contabilidad/" + accion, model) ?? Fallo(); }
            catch (Exception) { return Fallo(); }
        }
    }
}
