using GESTION_COLEGIAL.UI.Filters;
using Newtonsoft.Json.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Pagos masivos: el mismo pago o crédito (beca, pago de empresa, convenio) para varios alumnos
    /// elegidos por nivel, grado o sección. Cada alumno recibe un pago normal con su recibo.
    /// </summary>
    [SessionManager("Pagos masivos")]
    public class PagosMasivosController : CajaBaseController
    {
        public ActionResult Index() => View();

        /// <summary>Quiénes recibirían el pago y cuánto se aplicaría a su deuda.</summary>
        [HttpPost]
        public async Task<ActionResult> PrevisualizarAsync([FromBody] JObject filtros)
        {
            if (filtros == null) return RechazoCaja("No llegaron datos.");
            return RespuestaCaja(await caja.PostAsync("PagosMasivosPrevisualizarAsync", filtros));
        }

        /// <summary>Aplica el pago a los alumnos marcados. Quién cobra lo fija la sesión (la API lo vuelve a poner).</summary>
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> AplicarAsync([FromBody] JObject datos)
        {
            if (datos == null) return RechazoCaja("No llegaron datos.");
            datos["UsuarioId"] = GetUsuarioId();
            return RespuestaCaja(await caja.PostAsync("PagosMasivosAplicarAsync", datos));
        }

        public async Task<ActionResult> HistorialAsync() => RespuestaCaja(await caja.GetAsync("PagosMasivosListarAsync"));
    }
}
