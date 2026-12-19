using GESTION_COLEGIAL.Business.Extensions;
using GESTION_COLEGIAL.Business.Models;
using System;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services.ModuloFinanzas
{
    /// <summary>
    /// Caja y cobros contra la API (CajaCobros/...): abono repartido solo, pagos masivos, cargos a un grupo,
    /// estados de cuenta en lote, planes de pago y promesas. Cada llamada devuelve { Access, Message, Data }.
    /// </summary>
    public class CajaCobrosService
    {
        private static RespuestaDatos Fallo(string mensaje = null) => new RespuestaDatos
        {
            Access = true,
            Message = mensaje ?? "No se pudo completar la operación: no tiene permiso o no hay conexión con el servidor."
        };

        public async Task<RespuestaDatos> GetAsync(string accion)
        {
            try { return await ApiRequests.GetSingleAsync<RespuestaDatos>("CajaCobros/" + accion) ?? Fallo(); }
            catch (Exception) { return Fallo(); }
        }

        public async Task<RespuestaDatos> PostAsync(string accion, object model)
        {
            try { return await ApiRequests.PostAsyncWithResponse<RespuestaDatos>("CajaCobros/" + accion, model) ?? Fallo(); }
            catch (Exception) { return Fallo(); }
        }
    }
}
