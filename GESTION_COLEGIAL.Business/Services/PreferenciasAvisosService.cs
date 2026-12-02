using GESTION_COLEGIAL.Business.Extensions;
using GESTION_COLEGIAL.Business.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services
{
    /// <summary>
    /// Preferencias de avisos (API PreferenciasAvisos). La API toma el usuario de la sesión firmada,
    /// así que cada persona solo lee y cambia las suyas.
    /// </summary>
    public class PreferenciasAvisosService
    {
        private const string Base = "PreferenciasAvisos/";

        public async Task<List<PreferenciaAvisoViewModel>> ListAsync(int usuId)
        {
            try { return (await ApiRequests.ListAsync<PreferenciaAvisoViewModel>($"{Base}ListAsync?usuId={usuId}"))?.ToList() ?? new(); }
            catch { return new(); }
        }

        public async Task<PortalResultadoViewModel> GuardarAsync(int usuId, IEnumerable<string> silenciados)
        {
            try
            {
                return await ApiRequests.PostAsyncWithResponse<PortalResultadoViewModel>(Base + "GuardarAsync",
                           new { Usuario = usuId, Silenciados = string.Join(",", silenciados ?? Array.Empty<string>()) })
                       ?? new PortalResultadoViewModel { Ok = false, Mensaje = "No se pudieron guardar sus preferencias." };
            }
            catch { return new PortalResultadoViewModel { Ok = false, Mensaje = "No se pudo conectar con el servidor. Intente de nuevo." }; }
        }

        /// <summary>
        /// Guarda desde el formulario de casillas: lo marcado se recibe; todo tipo de su lista que no
        /// venga marcado queda silenciado. La lista de tipos la pide el servidor, no el navegador.
        /// </summary>
        public async Task<PortalResultadoViewModel> GuardarDesdeFormularioAsync(int usuId, IEnumerable<string> recibir)
        {
            var tipos = await ListAsync(usuId);
            if (tipos.Count == 0)
                return new PortalResultadoViewModel { Ok = false, Mensaje = "No se pudieron cargar los tipos de aviso." };
            var marcados = new HashSet<string>(recibir ?? Array.Empty<string>(), StringComparer.OrdinalIgnoreCase);
            return await GuardarAsync(usuId, tipos.Where(t => !marcados.Contains(t.Tav_Codigo)).Select(t => t.Tav_Codigo));
        }

        public async Task<List<PreferenciaAvisoResumenViewModel>> ResumenAsync()
        {
            try { return (await ApiRequests.ListAsync<PreferenciaAvisoResumenViewModel>($"{Base}ResumenAsync"))?.ToList() ?? new(); }
            catch { return new(); }
        }
    }
}
