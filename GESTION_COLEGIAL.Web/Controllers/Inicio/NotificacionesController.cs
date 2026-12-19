using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Filters;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    [SessionManager("Notificaciones")]
    public class NotificacionesController : BaseController
    {
        private readonly NotificacionesService _service = new NotificacionesService();

        public ActionResult Index() => View();

        public async Task<ActionResult> ListAsync(bool soloNoLeidas = false, bool incluirSilenciados = false)
        {
            int usuId = GetUsuarioId();
            var result = await _service.ListAsync(usuId, soloNoLeidas, incluirSilenciados);
            return AjaxResult(result);
        }

        /// <summary>Marca como leídas todas las notificaciones del usuario en sesión.</summary>
        [HttpPost]
        public async Task<ActionResult> MarcarTodasAsync()
        {
            bool error = await new CuentasService().MarcarTodasLeidasAsync(GetUsuarioId()); // true = error (boolean invertido)
            return Json(new { success = !error });
        }

        [HttpPost]
        public async Task<ActionResult> MarcarLeidaAsync(int notId)
        {
            var result = await _service.MarcarLeidaAsync(notId);
            return AjaxResult(result);
        }
    }
}
