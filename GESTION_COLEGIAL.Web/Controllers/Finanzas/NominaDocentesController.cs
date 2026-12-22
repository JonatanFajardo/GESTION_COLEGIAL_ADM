using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Extensions;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.Business.Helpers;
using Microsoft.AspNetCore.Mvc;
using Newtonsoft.Json.Linq;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    // ============================================================================
    //  Nómina de docentes: el cálculo sigue siendo en vivo desde los horarios, pero ya se puede
    //  CERRAR la planilla de un mes (foto que no cambia aunque luego se editen horarios) y registrar
    //  los pagos por docente (parciales, anulables con motivo), con saldo pendiente e historial.
    //  Eso vive en la API (Contabilidad/Nomina...). Las horas que un docente cubrió como suplente
    //  (Sustituciones/HorasPorDocenteAsync) se muestran como dato informativo y se guardan en la foto;
    //  no cambian el sueldo solas: RRHH decide si se pagan como horas extra.
    //  Permisos: "Nomina Docentes" ver · "Pagar nómina docentes" cerrar planilla, pagar y anular pagos.
    //  Pendiente: firma de conformidad y exportación a la nómina final.
    // ============================================================================
    [SessionManager("Nomina Docentes")]
    public class NominaDocentesController : ContabilidadBaseController
    {
        private readonly NominaDocentesService _service = new NominaDocentesService();

        public ActionResult Index()
        {
            ViewBag.PuedePagar = Puede(PantallaPagar);
            ViewBag.MesActual = HoraHonduras.Ahora.Month;
            ViewBag.AnioActual = HoraHonduras.Ahora.Year;
            return View();
        }

        public async Task<ActionResult> ListAsync(int? anio, int? semestre)
        {
            var a = anio ?? 2026;
            var s = semestre ?? 1;
            var result = await _service.ListMesAsync(a, s);
            return AjaxResult(result);
        }

        public async Task<ActionResult> DetalleAsync(int empId, int? anio, int? semestre)
        {
            var a = anio ?? 2026;
            var s = semestre ?? 1;
            var result = await _service.DetalleAsync(empId, a, s);
            return AjaxResult(result, true);
        }

        /// <summary>
        /// Vista imprimible de la planilla de nómina (membrete + detalle + totales).
        /// Reutiliza el mismo cálculo que ListAsync; sin Layout, pensada para
        /// abrirse en una pestaña nueva e imprimirse con window.print().
        /// </summary>
        public async Task<ActionResult> PlanillaAsync(int? anio, int? semestre)
        {
            var a = anio ?? 2026;
            var s = semestre ?? 1;
            var result = await _service.ListMesAsync(a, s);
            ViewBag.Anio = a;
            ViewBag.Semestre = s;
            return View("Planilla", result);
        }

        // ───────────── Planilla cerrada y pagos ─────────────

        public const string PantallaPagar = "Pagar nómina docentes";

        private static bool MesValido(int anio, int mes) =>
            anio >= 2000 && anio <= 2100 && mes >= 1 && mes <= 12;

        /// <summary>Formas de pago para registrar un pago de nómina (quien paga no necesita el permiso de Gastos).</summary>
        [HttpGet]
        public async Task<ActionResult> FormasPagoAsync()
        {
            string json = await new GESTION_COLEGIAL.Business.Services.ModuloFinanzas.EgresosService().FormasPagoAsync();
            return Content(string.IsNullOrWhiteSpace(json) ? "[]" : json, "application/json");
        }

        /// <summary>La planilla cerrada de un mes con lo pagado y el saldo de cada docente (planilla = null si todavía no se cierra).</summary>
        [HttpGet]
        public async Task<ActionResult> PlanillaCerradaAsync(int anio, int semestre, int mes)
        {
            if (!MesValido(anio, mes) || semestre < 1 || semestre > 2) return Rechazo("Elija año, semestre y mes válidos.");
            return Respuesta(await cont.GetAsync($"NominaPlanillaAsync?anio={anio}&semestre={semestre}&mes={mes}"));
        }

        [HttpGet]
        public async Task<ActionResult> PlanillasAsync(int anio) =>
            anio < 2000 || anio > 2100 ? Rechazo("Elija un año válido.") : Respuesta(await cont.GetAsync("NominaPlanillasAsync?anio=" + anio));

        [HttpGet]
        public async Task<ActionResult> SaldosAsync(int anio) =>
            anio < 2000 || anio > 2100 ? Rechazo("Elija un año válido.") : Respuesta(await cont.GetAsync("NominaSaldosAsync?anio=" + anio));

        [HttpGet]
        public async Task<ActionResult> HistorialPagosAsync(int? detalleId, int? empId, int? anio)
        {
            if (!detalleId.HasValue && !empId.HasValue) return Rechazo("Elija el docente.");
            string q = "NominaPagoHistorialAsync?" + (detalleId.HasValue ? "detalleId=" + detalleId.Value + "&" : "")
                + (empId.HasValue ? "empId=" + empId.Value + "&" : "") + (anio.HasValue ? "anio=" + anio.Value : "");
            return Respuesta(await cont.GetAsync(q.TrimEnd('&', '?')));
        }

        /// <summary>
        /// Horas que cada docente cubrió como suplente en el mes (dato informativo para RRHH):
        /// [{ Emp_Id, Docente, Clases, Minutos, Horas }].
        /// </summary>
        [HttpGet]
        public async Task<ActionResult> HorasSustituidasAsync(int anio, int mes)
        {
            if (!MesValido(anio, mes)) return Rechazo("Elija año y mes válidos.");
            var filas = await HorasDelMes(anio, mes);
            return Content(Newtonsoft.Json.JsonConvert.SerializeObject(new { success = true, data = filas }), "application/json");
        }

        private static async Task<JArray> HorasDelMes(int anio, int mes)
        {
            var desde = new DateTime(anio, mes, 1);
            var hasta = desde.AddMonths(1).AddDays(-1);
            try
            {
                string json = await new GESTION_COLEGIAL.Business.Services.DocenteCalendarioService()
                    .LeerAsync($"Sustituciones/HorasPorDocenteAsync?desde={desde:yyyy-MM-dd}&hasta={hasta:yyyy-MM-dd}");
                return JToken.Parse(string.IsNullOrWhiteSpace(json) ? "[]" : json) as JArray ?? new JArray();
            }
            catch { return new JArray(); }
        }

        /// <summary>
        /// Cierra la planilla del mes: el servidor vuelve a calcular la nómina (nunca confía en los montos del navegador)
        /// y guarda la foto con las horas sustituidas del mes. No se puede cerrar dos veces el mismo mes.
        /// </summary>
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> CerrarPlanillaAsync([FromBody] JObject model)
        {
            if (!Puede(PantallaPagar)) return Rechazo("No tiene permiso para cerrar la planilla.", 403);
            int anio = (int?)model?["Anio"] ?? 0, semestre = (int?)model?["Semestre"] ?? 0, mes = (int?)model?["Mes"] ?? 0;
            if (!MesValido(anio, mes) || semestre < 1 || semestre > 2) return Rechazo("Elija año, semestre y mes válidos.");
            var hoy = HoraHonduras.Ahora;
            if (new DateTime(anio, mes, 1) > new DateTime(hoy.Year, hoy.Month, 1))
                return Rechazo("Solo se cierra la planilla de un mes que ya empezó.");

            var nomina = (await _service.ListMesAsync(anio, semestre))?.ToList();
            if (nomina == null || nomina.Count == 0) return Rechazo("No hay nómina calculada para ese año y semestre (revise los horarios).");
            var horas = (await HorasDelMes(anio, mes)).ToDictionary(h => (int)h["Emp_Id"], h => (decimal?)h["Horas"]);

            var payload = new JObject
            {
                ["Anio"] = anio, ["Semestre"] = semestre, ["Mes"] = mes,
                ["Nota"] = (string)model["Nota"],
                ["Lineas"] = new JArray(nomina.Select(n => new JObject
                {
                    ["EmpId"] = n.Emp_Id,
                    ["Nombre"] = n.NombreCompleto,
                    ["Periodos"] = n.PeriodosMensuales,
                    ["Bruto"] = n.TotalBruto,
                    ["Deducciones"] = n.TotalDeducciones,
                    ["Neto"] = n.NetoAPagar,
                    ["Horas"] = horas.TryGetValue(n.Emp_Id, out var h) ? (JToken)h : JValue.CreateNull()
                }))
            };
            return Respuesta(await cont.PostAsync("NominaCerrarAsync", payload), "Se cerró la planilla. Ya se pueden registrar los pagos.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> RegistrarPagoAsync([FromBody] JObject model)
        {
            if (!Puede(PantallaPagar)) return Rechazo("No tiene permiso para registrar pagos de nómina.", 403);
            if (model == null) return Rechazo("No llegó el pago.");
            model.Remove("UsuarioId");
            return Respuesta(await cont.PostAsync("NominaPagoRegistrarAsync", model), "Se registró el pago.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> PagarPlanillaAsync([FromBody] JObject model)
        {
            if (!Puede(PantallaPagar)) return Rechazo("No tiene permiso para registrar pagos de nómina.", 403);
            if (model == null) return Rechazo("No llegó el pago.");
            model.Remove("UsuarioId");
            return Respuesta(await cont.PostAsync("NominaPagoLoteAsync", model), "Se registraron los pagos.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> AnularPagoAsync([FromBody] JObject model)
        {
            if (!Puede(PantallaPagar)) return Rechazo("No tiene permiso para anular pagos de nómina.", 403);
            if (model == null) return Rechazo("No llegó el pago.");
            model.Remove("UsuarioId");
            return Respuesta(await cont.PostAsync("NominaPagoAnularAsync", model), "Se anuló el pago.");
        }
    }
}
