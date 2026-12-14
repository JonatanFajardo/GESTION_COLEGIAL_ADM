using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Models;
using Microsoft.AspNetCore.Mvc;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Depósitos al banco (espejo de Skuul "Cash deposits"): se registra cada depósito del efectivo cobrado y se
    /// compara, por día o por mes, el efectivo cobrado con lo depositado para saber cuánto falta depositar.
    /// Permisos:
    ///   "Depósitos al banco"     ver (admin, contador, cajero, consulta)
    ///   "Registrar depósitos"    registrar depósitos (admin, contador, cajero)
    ///   "Administrar depósitos"  anular depósitos y administrar las cuentas del banco (admin, contador)
    /// </summary>
    [SessionManager("Depósitos al banco")]
    public class DepositosBancoController : EgresosControllerBase
    {
        public const string PantallaRegistrar = "Registrar depósitos";
        public const string PantallaAdministrar = "Administrar depósitos";

        private bool PuedeRegistrar() => Puede(PantallaRegistrar);
        private bool PuedeAdministrar() => Puede(PantallaAdministrar);
        public const string PantallaSaldoInicial = "Registrar saldo inicial de efectivo";
        private bool PuedeSaldoInicial() => Puede(PantallaSaldoInicial);

        public ActionResult Index() => View(new DepositosBancoIndexViewModel
        {
            PuedeRegistrar = PuedeRegistrar(),
            PuedeAdministrar = PuedeAdministrar(),
            PuedeSaldoInicial = PuedeSaldoInicial(),
            Hoy = Hoy.ToString("yyyy-MM-dd")
        });

        // ───────────── Lecturas ─────────────

        [HttpGet]
        public async Task<ActionResult> ListAsync(string desde, string hasta, int? cbaId)
        {
            if (!Rango(desde, hasta, 3700, out var d, out var h)) return Raw("[]");
            return Raw(await _egresos.DepositosAsync(d, h, cbaId));
        }

        [HttpGet]
        public async Task<ActionResult> EfectivoAsync() => Raw(await _egresos.EfectivoAsync(Hoy));

        [HttpGet]
        public async Task<ActionResult> ConciliacionAsync(string desde, string hasta, string agrupar)
        {
            bool porMes = agrupar == "mes";
            if (!Rango(desde, hasta, porMes ? 3700 : 400, out var d, out var h))
                return Error(porMes ? "Elija un rango de hasta 10 años." : "Por día se pueden ver hasta 400 días. Para un rango más largo elija «por mes».");
            return Raw(await _egresos.ConciliacionAsync(d, h, porMes ? "mes" : "dia"));
        }

        /// <summary>Saldo inicial vigente (objeto) o lista vacía si todavía no se registró.</summary>
        [HttpGet]
        public async Task<ActionResult> SaldoInicialAsync() => Raw(await _egresos.SaldoInicialAsync());

        [HttpGet]
        public async Task<ActionResult> CuentasAsync() => Raw(await _egresos.CuentasBancoAsync());

        [HttpGet]
        public async Task<ActionResult> HistorialAsync(int id) => id > 0 ? Raw(await _egresos.HistorialAsync("deposito", id)) : Raw("[]");

        // ───────────── Escrituras ─────────────

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarAsync([FromBody] DepositoGuardarViewModel model)
        {
            if (!PuedeRegistrar()) return Error("No tiene permiso para registrar depósitos.");
            if (model == null || model.Cba_Id <= 0) return Error("Elija la cuenta del banco donde se depositó.");
            if (!model.Dep_Fecha.HasValue) return Error("Indique la fecha del depósito.");
            if (model.Dep_Fecha.Value.Date > Hoy) return Error("Un depósito no puede tener fecha futura.");
            if (model.Dep_Monto <= 0) return Error("El monto debe ser mayor que cero.");
            if (string.IsNullOrWhiteSpace(model.Dep_Referencia)) return Error("Escriba el número de la boleta de depósito.");
            return Resultado(await _egresos.GuardarDepositoAsync(Escritor(model)), "Se registró el depósito.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> AnularAsync([FromBody] EgresoAnularViewModel model)
        {
            if (!PuedeAdministrar()) return Error("No tiene permiso para anular depósitos.");
            if (model == null || model.Id <= 0) return Error("No llegó el depósito.");
            if (string.IsNullOrWhiteSpace(model.Motivo)) return Error("Escriba por qué se anula el depósito.");
            return Resultado(await _egresos.AnularDepositoAsync(Escritor(model)), "Se anuló el depósito.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarSaldoInicialAsync([FromBody] SaldoInicialGuardarViewModel model)
        {
            if (!PuedeSaldoInicial()) return Error("No tiene permiso para registrar el saldo inicial de efectivo.");
            if (model == null || !model.Fecha.HasValue) return Error("Indique la fecha del saldo inicial.");
            if (model.Fecha.Value.Date > Hoy) return Error("El saldo inicial no puede tener fecha futura.");
            if (model.Monto <= 0) return Error("El monto debe ser mayor que cero.");
            if (string.IsNullOrWhiteSpace(model.Motivo)) return Error("Escriba el motivo (por ejemplo: efectivo en caja al empezar a usar el sistema).");
            return Resultado(await _egresos.GuardarSaldoInicialAsync(Escritor(model)), "Se registró el saldo inicial de efectivo.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> AnularSaldoInicialAsync([FromBody] EgresoAnularViewModel model)
        {
            if (!PuedeSaldoInicial()) return Error("No tiene permiso para anular el saldo inicial de efectivo.");
            if (model == null || string.IsNullOrWhiteSpace(model.Motivo)) return Error("Escriba por qué se anula el saldo inicial.");
            return Resultado(await _egresos.AnularSaldoInicialAsync(Escritor(model)), "Se anuló el saldo inicial de efectivo.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarCuentaAsync([FromBody] CuentaBancoGuardarViewModel model)
        {
            if (!PuedeAdministrar()) return Error("No tiene permiso para cambiar las cuentas del banco.");
            if (model == null || string.IsNullOrWhiteSpace(model.Cba_Banco)) return Error("Escriba el nombre del banco.");
            if (string.IsNullOrWhiteSpace(model.Cba_Numero)) return Error("Escriba el número de cuenta.");
            return Resultado(await _egresos.GuardarCuentaBancoAsync(Escritor(model)), "Se guardó la cuenta.");
        }
    }
}
