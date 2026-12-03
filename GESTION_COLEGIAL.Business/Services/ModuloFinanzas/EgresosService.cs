using GESTION_COLEGIAL.Business.Extensions;
using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using System;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services.ModuloFinanzas
{
    /// <summary>
    /// Gastos, depósitos al banco y presupuesto (API Egresos). Las lecturas devuelven el JSON de la API tal cual
    /// ("[]" si falla); las escrituras devuelven { Ok, Id, Estado, Mensaje, Confirmar }.
    /// </summary>
    public class EgresosService
    {
        private const string Base = "Egresos/";

        private static string F(DateTime d) => d.ToString("yyyy-MM-dd");
        private static string Opc(string nombre, int? valor) => valor.HasValue && valor.Value > 0 ? $"&{nombre}={valor.Value}" : "";

        // ── Lecturas (JSON de la API) ──
        public Task<string> CategoriasAsync(int anio) => SendHttpClient.GetRawAsync($"{Base}CategoriasAsync?anio={anio}");
        public Task<string> GastosAsync(DateTime desde, DateTime hasta, int? cgaId, int? fpaId) =>
            SendHttpClient.GetRawAsync($"{Base}GastosAsync?desde={F(desde)}&hasta={F(hasta)}{Opc("cgaId", cgaId)}{Opc("fpaId", fpaId)}");
        public Task<string> ResumenGastosAsync(DateTime hoy) => SendHttpClient.GetRawAsync($"{Base}ResumenGastosAsync?hoy={F(hoy)}");
        public Task<string> HistorialAsync(string entidad, int id) => SendHttpClient.GetRawAsync($"{Base}HistorialAsync?entidad={entidad}&id={id}");
        public Task<string> GastosPorCategoriaAsync(DateTime desde, DateTime hasta) =>
            SendHttpClient.GetRawAsync($"{Base}GastosPorCategoriaAsync?desde={F(desde)}&hasta={F(hasta)}");
        public Task<string> CuentasBancoAsync() => SendHttpClient.GetRawAsync($"{Base}CuentasBancoAsync");
        public Task<string> DepositosAsync(DateTime desde, DateTime hasta, int? cbaId) =>
            SendHttpClient.GetRawAsync($"{Base}DepositosAsync?desde={F(desde)}&hasta={F(hasta)}{Opc("cbaId", cbaId)}");
        public Task<string> EfectivoAsync(DateTime hoy) => SendHttpClient.GetRawAsync($"{Base}EfectivoAsync?hoy={F(hoy)}");
        public Task<string> ConciliacionAsync(DateTime desde, DateTime hasta, string agrupar) =>
            SendHttpClient.GetRawAsync($"{Base}ConciliacionAsync?desde={F(desde)}&hasta={F(hasta)}&agrupar={(agrupar == "mes" ? "mes" : "dia")}");
        public Task<string> MesesAsync(int anio) => SendHttpClient.GetRawAsync($"{Base}MesesAsync?anio={anio}");
        public Task<string> PresupuestoAsync(int anio, int? trimestre = null) =>
            SendHttpClient.GetRawAsync($"{Base}PresupuestoAsync?anio={anio}{(trimestre is >= 1 and <= 4 ? "&trimestre=" + trimestre : "")}");
        public Task<string> SaldoInicialAsync() => SendHttpClient.GetRawAsync($"{Base}SaldoInicialAsync");
        public Task<string> FormasPagoAsync() => SendHttpClient.GetRawAsync("FormasPago/ListAsync");
        public Task<string> ConceptosPagoAsync() => SendHttpClient.GetRawAsync("ConceptosPago/ListAsync");

        // ── Escrituras ──
        private static async Task<EgresoResultadoViewModel> Post(string accion, object model, string general)
        {
            try
            {
                return await ApiRequests.PostAsyncWithResponse<EgresoResultadoViewModel>(Base + accion, model)
                       ?? new EgresoResultadoViewModel { Ok = false, Mensaje = general };
            }
            catch
            {
                return new EgresoResultadoViewModel { Ok = false, Mensaje = "No se pudo conectar con el servidor. Intente de nuevo." };
            }
        }

        public Task<EgresoResultadoViewModel> GuardarCategoriaAsync(CategoriaGastoGuardarViewModel m) => Post("GuardarCategoriaAsync", m, "No se pudo guardar la categoría.");
        public Task<EgresoResultadoViewModel> GuardarGastoAsync(GastoGuardarViewModel m) => Post("GuardarGastoAsync", m, "No se pudo guardar el gasto.");
        public Task<EgresoResultadoViewModel> AnularGastoAsync(EgresoAnularViewModel m) => Post("AnularGastoAsync", m, "No se pudo anular el gasto.");
        public Task<EgresoResultadoViewModel> GuardarCuentaBancoAsync(CuentaBancoGuardarViewModel m) => Post("GuardarCuentaBancoAsync", m, "No se pudo guardar la cuenta.");
        public Task<EgresoResultadoViewModel> GuardarDepositoAsync(DepositoGuardarViewModel m) => Post("GuardarDepositoAsync", m, "No se pudo registrar el depósito.");
        public Task<EgresoResultadoViewModel> AnularDepositoAsync(EgresoAnularViewModel m) => Post("AnularDepositoAsync", m, "No se pudo anular el depósito.");
        public Task<EgresoResultadoViewModel> GuardarPresupuestoAsync(PresupuestoGuardarViewModel m) => Post("GuardarPresupuestoAsync", m, "No se pudo guardar el presupuesto.");
        public Task<EgresoResultadoViewModel> QuitarPresupuestoAsync(PresupuestoQuitarViewModel m) => Post("QuitarPresupuestoAsync", m, "No se pudo quitar el monto del presupuesto.");
        public Task<EgresoResultadoViewModel> GuardarSaldoInicialAsync(SaldoInicialGuardarViewModel m) => Post("GuardarSaldoInicialAsync", m, "No se pudo registrar el saldo inicial.");
        public Task<EgresoResultadoViewModel> AnularSaldoInicialAsync(EgresoAnularViewModel m) => Post("AnularSaldoInicialAsync", m, "No se pudo anular el saldo inicial.");
        public Task<EgresoResultadoViewModel> CambiarMesAsync(MesContableCambiarViewModel m) => Post("CambiarMesAsync", m, "No se pudo cambiar el mes.");
    }
}
