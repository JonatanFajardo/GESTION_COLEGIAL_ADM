using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Filters;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>Bitácora de actividad con filtros (fechas, usuario, acción) y la pestaña de accesos (inicios de sesión).</summary>
    [SessionManager("Bitácora de actividad")]
    public class BitacoraController : BaseController
    {
        private readonly CuentasService _cuentas = new CuentasService();
        private readonly UsuariosService _usuarios = new UsuariosService();

        public ActionResult Index() => View();

        public async Task<ActionResult> ListAsync(string desde = null, string hasta = null, string usuId = null, string accion = null)
        {
            var result = await _cuentas.BitacoraBuscarAsync(desde, hasta, usuId, accion);
            return AjaxResult(result ?? new List<dynamic>());
        }

        /// <summary>Opciones de los filtros: acciones que existen en la bitácora y usuarios.</summary>
        public async Task<ActionResult> FiltrosAsync()
        {
            var acciones = await _cuentas.BitacoraAccionesAsync();
            var usuarios = (await _usuarios.ListAsync())?.Select(u => new { u.Usu_Id, u.Usu_Name }) ?? Enumerable.Empty<object>();
            return Json(new { acciones = acciones ?? new List<dynamic>(), usuarios });
        }

        public async Task<ActionResult> AccesosAsync(string desde = null, string hasta = null, string usuario = null, string resultado = null)
        {
            var result = await _cuentas.AccesosAsync(desde, hasta, usuario, resultado);
            return AjaxResult(result ?? new List<dynamic>());
        }
    }
}
