using GESTION_COLEGIAL.UI.Filters;
using Microsoft.AspNetCore.Mvc;
using Newtonsoft.Json.Linq;
using System;
using System.Globalization;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Otros ingresos (espejo de RosarioSIS Accounting › Incomes): lo que entra al colegio y no es cobranza
    /// (alquiler de instalaciones, donaciones, venta de uniformes…). Vive como pestaña dentro de «Gastos»
    /// (Finanzas › Gastos › Otros ingresos); este controlador solo da los datos.
    /// Un ingreso no se borra: se anula con motivo. Entra a ingresos vs egresos, estado de resultados,
    /// flujo de caja y efectivo sin depositar, sin contarse dos veces con la cobranza.
    /// Permisos:
    ///   "Otros ingresos"             ver (admin, contador, consulta)
    ///   "Registrar otros ingresos"   registrar, corregir y anular ingresos y administrar categorías (admin, contador)
    /// </summary>
    [SessionManager("Otros ingresos")]
    public class OtrosIngresosController : ContabilidadBaseController
    {
        public const string PantallaRegistrar = "Registrar otros ingresos";

        public ActionResult Index() => RedirectToAction("Index", "Gastos");

        private static bool LeerFecha(string valor, out DateTime d) =>
            DateTime.TryParseExact((valor ?? "").Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out d) && d.Year >= 2000 && d.Year <= 2100;

        // ───────────── Lecturas ─────────────

        [HttpGet]
        public async Task<ActionResult> ListAsync(string desde, string hasta, int? categoriaId, int? formaPagoId)
        {
            if (!LeerFecha(desde, out var d) || !LeerFecha(hasta, out var h) || h < d || (h - d).TotalDays > 3700)
                return Rechazo("Elija un rango de fechas válido.");
            string q = $"OtrosIngresosListarAsync?desde={Iso(d)}&hasta={Iso(h)}"
                + (categoriaId.HasValue ? "&categoriaId=" + categoriaId.Value : "")
                + (formaPagoId.HasValue ? "&formaPagoId=" + formaPagoId.Value : "");
            return Respuesta(await cont.GetAsync(q));
        }

        [HttpGet]
        public async Task<ActionResult> CategoriasAsync(int? anio) =>
            Respuesta(await cont.GetAsync("CategoriasIngresoListarAsync" + (anio.HasValue ? "?anio=" + anio.Value : "")));

        [HttpGet]
        public async Task<ActionResult> HistorialAsync(int id) =>
            id <= 0 ? Rechazo("Elija el ingreso.") : Respuesta(await cont.GetAsync("OtroIngresoHistorialAsync?id=" + id));

        // ───────────── Escrituras ─────────────

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarAsync([FromBody] JObject model)
        {
            if (!Puede(PantallaRegistrar)) return Rechazo("No tiene permiso para registrar ingresos.", 403);
            if (model == null) return Rechazo("No llegó el ingreso.");
            model.Remove("UsuarioId");   // lo pone la API con el usuario firmado
            bool nuevo = ((int?)model["Id"] ?? 0) == 0;
            return Respuesta(await cont.PostAsync("OtroIngresoGuardarAsync", model), nuevo ? "Se registró el ingreso." : "Se guardó la corrección.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> AnularAsync([FromBody] JObject model)
        {
            if (!Puede(PantallaRegistrar)) return Rechazo("No tiene permiso para anular ingresos.", 403);
            if (model == null) return Rechazo("No llegó el ingreso.");
            model.Remove("UsuarioId");
            return Respuesta(await cont.PostAsync("OtroIngresoAnularAsync", model), "Se anuló el ingreso.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarCategoriaAsync([FromBody] JObject model)
        {
            if (!Puede(PantallaRegistrar)) return Rechazo("No tiene permiso para cambiar las categorías.", 403);
            if (model == null) return Rechazo("No llegó la categoría.");
            model.Remove("UsuarioId");
            return Respuesta(await cont.PostAsync("CategoriaIngresoGuardarAsync", model), "Se guardó la categoría.");
        }
    }
}
