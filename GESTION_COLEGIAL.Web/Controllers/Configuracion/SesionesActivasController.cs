using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Services;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    [SessionManager("Sesiones Activas")]
    public class SesionesActivasController : BaseController
    {
        private readonly SesionesActivasService _service = new SesionesActivasService();

        private readonly CuentasService _cuentas = new CuentasService();

        private bool EsAdmin => string.Equals(Session[SesionUsuario.RoleName] as string, "admin", StringComparison.OrdinalIgnoreCase);

        public ActionResult Index()
        {
            ViewBag.PuedeCerrar = EsAdmin;
            ViewBag.MiSesion = int.TryParse(User.FindFirst(SesionUsuario.SesionId)?.Value, out int id) ? id : 0;
            return View();
        }

        /// <summary>
        /// Cierra la sesión de otra persona (solo admin): su siguiente petición lo manda al inicio de sesión.
        /// </summary>
        [HttpPost]
        public async Task<ActionResult> CerrarAsync(int id)
        {
            if (!EsAdmin) { Response.StatusCode = 403; return Json(new { success = false, message = "Solo el administrador puede cerrar sesiones de otras personas." }); }
            if (int.TryParse(User.FindFirst(SesionUsuario.SesionId)?.Value, out int mia) && mia == id)
                return Json(new { success = false, message = "Esa es su propia sesión: use «Salir» del menú." });

            var r = await _cuentas.CerrarSesionAjenaAsync(id, AccountController.IpCliente(HttpContext));
            if (r == null || !r.Ok) return Json(new { success = false, message = "No se pudo cerrar la sesión (quizá ya estaba cerrada)." });
            ValidadorSesion.Olvidar(r.UsuId); // su próxima petición vuelve a preguntar a la API y sale
            return Json(new { success = true, message = "Sesión cerrada." });
        }

        public async Task<ActionResult> ListAsync()
        {
            var result = await _service.ListAsync();
            return AjaxResult(result);
        }
    }
}
