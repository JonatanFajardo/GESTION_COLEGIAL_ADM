using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Models;
using Microsoft.AspNetCore.Mvc;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Presupuesto del año (espejo de Skuul "Budgets"): un monto por categoría de gasto y por concepto de pago,
    /// junto a lo que de verdad se gastó o cobró. Escribir el mismo año y categoría revisa el monto existente.
    /// Permisos:
    ///   "Presupuesto"         ver (admin, contador, director, consulta)
    ///   "Editar presupuesto"  escribir, revisar y quitar montos (admin, contador)
    /// </summary>
    [SessionManager("Presupuesto")]
    public class PresupuestoController : EgresosControllerBase
    {
        public const string PantallaEditar = "Editar presupuesto";

        private bool PuedeEditar() => Puede(PantallaEditar);

        public ActionResult Index(int? anio) => View(new PresupuestoIndexViewModel
        {
            PuedeEditar = PuedeEditar(),
            VeGastos = Puede("Gastos"),
            Anio = AnioValido(anio),
            AnioActual = Hoy.Year
        });

        // ───────────── Lecturas ─────────────

        [HttpGet]
        public async Task<ActionResult> EjecucionAsync(int? anio, int? trimestre) => Raw(await _egresos.PresupuestoAsync(AnioValido(anio), trimestre));

        [HttpGet]
        public async Task<ActionResult> CategoriasAsync(int? anio) => Raw(await _egresos.CategoriasAsync(AnioValido(anio)));

        [HttpGet]
        public async Task<ActionResult> ConceptosAsync() => Raw(await _egresos.ConceptosPagoAsync());

        [HttpGet]
        public async Task<ActionResult> HistorialAsync(int id) => id > 0 ? Raw(await _egresos.HistorialAsync("presupuesto", id)) : Raw("[]");

        // ───────────── Escrituras ─────────────

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarAsync([FromBody] PresupuestoGuardarViewModel model)
        {
            if (!PuedeEditar()) return Error("No tiene permiso para cambiar el presupuesto.");
            if (model == null || model.Anio < 2000 || model.Anio > 2100) return Error("Elija un año válido.");
            if (model.Tipo != "G" && model.Tipo != "I") return Error("Diga si el monto es de un gasto o de un ingreso.");
            if (model.RefId <= 0) return Error("Elija la categoría de gasto o el concepto de pago.");
            if (model.Monto < 0) return Error("El monto no puede ser negativo.");
            if (model.Trimestre.HasValue && (model.Trimestre < 1 || model.Trimestre > 4)) return Error("El trimestre debe ser de 1 a 4.");
            return Resultado(await _egresos.GuardarPresupuestoAsync(Escritor(model)), "Se guardó el presupuesto.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> QuitarAsync([FromBody] PresupuestoQuitarViewModel model)
        {
            if (!PuedeEditar()) return Error("No tiene permiso para cambiar el presupuesto.");
            if (model == null || model.Pre_Id <= 0) return Error("No llegó el monto del presupuesto.");
            return Resultado(await _egresos.QuitarPresupuestoAsync(Escritor(model)), "Se quitó el monto del presupuesto.");
        }
    }
}
