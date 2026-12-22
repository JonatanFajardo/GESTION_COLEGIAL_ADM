using GESTION_COLEGIAL.UI.Filters;
using Newtonsoft.Json.Linq;
using System;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Planes de pago en cuotas y promesas de pago: la forma de negociar la deuda de un alumno.
    /// Ver: "Planes y promesas de pago". Crear y cancelar: "Editar planes y promesas".
    /// </summary>
    [SessionManager("Planes y promesas de pago")]
    public class PlanesPagoController : CajaBaseController
    {
        private const string PermisoEditar = "Editar planes y promesas";

        private bool PuedeEditar() =>
            string.Equals(Session[SesionUsuario.RoleName] as string, "admin", StringComparison.OrdinalIgnoreCase) || TienePantalla(PermisoEditar);

        public ActionResult Index(int? alumnoId = null)
        {
            ViewBag.PuedeEditar = PuedeEditar();
            ViewBag.AlumnoId = alumnoId ?? 0;
            return View();
        }

        public async Task<ActionResult> PlanesAsync(int? alumnoId = null) =>
            RespuestaCaja(await caja.GetAsync("PlanesListarAsync" + (alumnoId > 0 ? "?alumnoId=" + alumnoId : "")));

        public async Task<ActionResult> PromesasAsync(int? alumnoId = null) =>
            RespuestaCaja(await caja.GetAsync("PromesasListarAsync" + (alumnoId > 0 ? "?alumnoId=" + alumnoId : "")));

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> CrearPlanAsync([FromBody] JObject datos)
        {
            if (!PuedeEditar()) return RechazoCaja("No tiene permiso para crear planes de pago.", 403);
            if (datos == null) return RechazoCaja("No llegaron datos.");
            datos["UsuarioId"] = GetUsuarioId();
            return RespuestaCaja(await caja.PostAsync("PlanCrearAsync", datos));
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> CancelarPlanAsync([FromBody] JObject datos)
        {
            if (!PuedeEditar()) return RechazoCaja("No tiene permiso para cancelar planes de pago.", 403);
            if (datos == null) return RechazoCaja("No llegaron datos.");
            datos["UsuarioId"] = GetUsuarioId();
            return RespuestaCaja(await caja.PostAsync("PlanCancelarAsync", datos));
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> CrearPromesaAsync([FromBody] JObject datos)
        {
            if (!PuedeEditar()) return RechazoCaja("No tiene permiso para registrar promesas de pago.", 403);
            if (datos == null) return RechazoCaja("No llegaron datos.");
            datos["UsuarioId"] = GetUsuarioId();
            return RespuestaCaja(await caja.PostAsync("PromesaCrearAsync", datos));
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> CancelarPromesaAsync([FromBody] JObject datos)
        {
            if (!PuedeEditar()) return RechazoCaja("No tiene permiso para cancelar promesas de pago.", 403);
            if (datos == null) return RechazoCaja("No llegaron datos.");
            datos["UsuarioId"] = GetUsuarioId();
            return RespuestaCaja(await caja.PostAsync("PromesaCancelarAsync", datos));
        }
    }
}
