using GESTION_COLEGIAL.Business.Extensions;
using GESTION_COLEGIAL.Business.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services
{
    /// <summary>
    /// Cartas a padres (API CartasPadres). Las escrituras devuelven un entero: id o cantidad (mayor que 0),
    /// un código negativo (-1 nombre repetido o plantilla inexistente, -2 sin permiso de saldo o no existe,
    /// -3 datos inválidos) o 0 si la API no respondió.
    /// </summary>
    public class CartasPadresService
    {
        private const string Base = "CartasPadres/";

        private static string Q(string nombre, int? valor) => valor.HasValue && valor.Value > 0 ? $"&{nombre}={valor.Value}" : "";

        public async Task<List<CartaPlantillaViewModel>> PlantillasAsync() =>
            (await ApiRequests.ListAsync<CartaPlantillaViewModel>(Base + "PlantillasAsync"))?.ToList() ?? new List<CartaPlantillaViewModel>();

        public async Task<int> GuardarPlantillaAsync(CartaPlantillaGuardarViewModel model) =>
            await ApiRequests.PostAsyncWithResponse<int>(Base + "GuardarPlantillaAsync", model);

        public async Task<int> EliminarPlantillaAsync(CartaEliminarViewModel model) =>
            await ApiRequests.PostAsyncWithResponse<int>(Base + "EliminarPlantillaAsync", model);

        public async Task<List<CartaOpcionViewModel>> OpcionesAsync(string tipo, int? padreId) =>
            (await ApiRequests.ListAsync<CartaOpcionViewModel>($"{Base}OpcionesAsync?tipo={Uri.EscapeDataString(tipo ?? "")}{Q("padreId", padreId)}"))?.ToList()
            ?? new List<CartaOpcionViewModel>();

        public async Task<List<CartaDestinatarioViewModel>> DestinatariosAsync(int? nivId, int? cunId, int? secId, int? estId,
            bool soloConSaldo, string buscar, IEnumerable<int> aluIds, bool incluirSaldo)
        {
            string url = $"{Base}DestinatariosAsync?soloConSaldo={soloConSaldo.ToString().ToLowerInvariant()}&incluirSaldo={incluirSaldo.ToString().ToLowerInvariant()}"
                + Q("nivId", nivId) + Q("cunId", cunId) + Q("secId", secId) + Q("estId", estId);
            if (!string.IsNullOrWhiteSpace(buscar)) url += "&buscar=" + Uri.EscapeDataString(buscar.Trim());
            if (aluIds != null) url += "&aluIds=" + string.Join(",", aluIds);
            return (await ApiRequests.ListAsync<CartaDestinatarioViewModel>(url))?.ToList() ?? new List<CartaDestinatarioViewModel>();
        }

        public async Task<int> RegistrarAsync(CartasRegistrarViewModel model) =>
            await ApiRequests.PostAsyncWithResponse<int>(Base + "RegistrarAsync", model);

        public async Task<List<CartaEmitidaViewModel>> HistorialAsync(int? aluId) =>
            (await ApiRequests.ListAsync<CartaEmitidaViewModel>($"{Base}HistorialAsync?x=1{Q("aluId", aluId)}"))?.ToList()
            ?? new List<CartaEmitidaViewModel>();

        public async Task<List<CartaLoteViewModel>> LoteAsync(Guid? lote, int? caeId, bool puedeVerSaldo) =>
            (await ApiRequests.ListAsync<CartaLoteViewModel>(
                $"{Base}LoteAsync?puedeVerSaldo={puedeVerSaldo.ToString().ToLowerInvariant()}"
                + (lote.HasValue ? "&lote=" + lote.Value : "") + Q("caeId", caeId)))?.ToList() ?? new List<CartaLoteViewModel>();
    }
}
