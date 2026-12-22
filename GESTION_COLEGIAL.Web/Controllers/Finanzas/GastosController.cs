using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Models;
using Microsoft.AspNetCore.Mvc;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Gastos (espejo de Skuul "Expenses" + "Financial periods"): la contadora anota lo que sale, con su categoría,
    /// proveedor, factura y forma de pago; los gastos no se borran, se anulan con motivo y queda su historial.
    /// Permisos:
    ///   "Gastos"               ver gastos, categorías y meses (admin, contador, consulta)
    ///   "Registrar gastos"     registrar, corregir y anular gastos; administrar categorías (admin, contador)
    ///   "Cerrar mes contable"  cerrar y reabrir meses (admin)
    /// </summary>
    [SessionManager("Gastos")]
    public class GastosController : EgresosControllerBase
    {
        public const string PantallaRegistrar = "Registrar gastos";
        public const string PantallaCerrarMes = "Cerrar mes contable";

        private bool PuedeRegistrar() => Puede(PantallaRegistrar);
        private bool PuedeCerrarMes() => Puede(PantallaCerrarMes);

        public ActionResult Index() => View(new GastosIndexViewModel
        {
            PuedeRegistrar = PuedeRegistrar(),
            PuedeCerrarMes = PuedeCerrarMes(),
            VeNomina = Puede("Nomina Docentes"),
            VeOtrosIngresos = Puede("Otros ingresos"),
            PuedeRegistrarIngresos = Puede(OtrosIngresosController.PantallaRegistrar),
            Hoy = Hoy.ToString("yyyy-MM-dd"),
            Anio = Hoy.Year
        });

        // ───────────── Lecturas ─────────────

        [HttpGet]
        public async Task<ActionResult> ListAsync(string desde, string hasta, int? cgaId, int? fpaId)
        {
            if (!Rango(desde, hasta, 3700, out var d, out var h)) return Raw("[]");
            return Raw(await _egresos.GastosAsync(d, h, cgaId, fpaId));
        }

        [HttpGet]
        public async Task<ActionResult> ResumenAsync() => Raw(await _egresos.ResumenGastosAsync(Hoy));

        [HttpGet]
        public async Task<ActionResult> CategoriasAsync(int? anio) => Raw(await _egresos.CategoriasAsync(AnioValido(anio)));

        [HttpGet]
        public async Task<ActionResult> FormasPagoAsync() => Raw(await _egresos.FormasPagoAsync());

        [HttpGet]
        public async Task<ActionResult> HistorialAsync(int id) => id > 0 ? Raw(await _egresos.HistorialAsync("gasto", id)) : Raw("[]");

        [HttpGet]
        public async Task<ActionResult> MesesAsync(int? anio) => Raw(await _egresos.MesesAsync(AnioValido(anio)));

        // ───────────── Escrituras ─────────────

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarAsync([FromBody] GastoGuardarViewModel model)
        {
            if (!PuedeRegistrar()) return Error("No tiene permiso para registrar gastos.");
            if (model == null) return Error("No llegó el gasto.");
            if (string.IsNullOrWhiteSpace(model.Gas_Descripcion)) return Error("Escriba qué se compró o pagó.");
            if (!model.Gas_Fecha.HasValue) return Error("Indique la fecha del gasto.");
            if (model.Gas_Fecha.Value.Date > Hoy) return Error("Un gasto no puede tener fecha futura.");
            if (model.Gas_Monto <= 0) return Error("El monto debe ser mayor que cero.");
            if (model.Cga_Id <= 0) return Error("Elija en qué se gastó.");
            if (model.Fpa_Id <= 0) return Error("Elija con qué se pagó.");
            return Resultado(await _egresos.GuardarGastoAsync(Escritor(model)),
                model.Gas_Id > 0 ? "Se corrigió el gasto." : "Se registró el gasto.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> AnularAsync([FromBody] EgresoAnularViewModel model)
        {
            if (!PuedeRegistrar()) return Error("No tiene permiso para anular gastos.");
            if (model == null || model.Id <= 0) return Error("No llegó el gasto.");
            if (string.IsNullOrWhiteSpace(model.Motivo)) return Error("Escriba por qué se anula el gasto.");
            return Resultado(await _egresos.AnularGastoAsync(Escritor(model)), "Se anuló el gasto.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarCategoriaAsync([FromBody] CategoriaGastoGuardarViewModel model)
        {
            if (!PuedeRegistrar()) return Error("No tiene permiso para cambiar las categorías.");
            if (model == null || string.IsNullOrWhiteSpace(model.Cga_Nombre)) return Error("Escriba el nombre de la categoría.");
            return Resultado(await _egresos.GuardarCategoriaAsync(Escritor(model)), "Se guardó la categoría.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> CambiarMesAsync([FromBody] MesContableCambiarViewModel model)
        {
            if (!PuedeCerrarMes()) return Error("No tiene permiso para cerrar o reabrir meses.");
            if (model == null || model.Mes < 1 || model.Mes > 12) return Error("Elija un mes válido.");
            if (!model.Cerrar && string.IsNullOrWhiteSpace(model.Motivo)) return Error("Escriba por qué se reabre el mes.");
            return Resultado(await _egresos.CambiarMesAsync(Escritor(model)), model.Cerrar ? "Se cerró el mes." : "Se reabrió el mes.");
        }
    }
}
