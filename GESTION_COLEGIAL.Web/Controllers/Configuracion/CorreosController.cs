using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Services;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Bandeja de correos (Configuración › Seguridad): lo enviado, lo que quedó en prueba (sin SMTP configurado)
    /// y lo que falló, con reintento. Solo admin (la pantalla "Bandeja de correos" solo la tiene ese rol).
    /// </summary>
    [SessionManager("Bandeja de correos")]
    public class CorreosController : BaseController
    {
        private readonly CuentasService _cuentas = new CuentasService();
        private readonly ServicioCorreo _correo;

        public CorreosController(ServicioCorreo correo) { _correo = correo; }

        public ActionResult Index()
        {
            ViewBag.SmtpConfigurado = _correo.Configurado;
            return View();
        }

        public async Task<ActionResult> ListAsync(string estado = null)
        {
            var lista = await _cuentas.ListarCorreosAsync(estado);
            return Json(new { data = lista ?? new() });
        }

        /// <summary>Un correo completo (para verlo en el modal). Los que tenían un enlace personal ya enviados no guardan el cuerpo.</summary>
        public async Task<ActionResult> DetailAsync(int id)
        {
            var c = await _cuentas.BuscarCorreoAsync(id);
            return c == null ? NotFound() : Json(new { data = c });
        }

        [HttpPost]
        public async Task<ActionResult> ReintentarAsync(int id)
        {
            var r = await _correo.ReintentarAsync(id);
            string mensaje = r.Enviado ? "Correo enviado."
                : r.EnPrueba ? "Sigue en prueba: no hay un servidor de correo configurado (GC_SMTP_HOST)."
                : "No se pudo enviar: " + r.Error;
            return Json(new { success = r.Enviado || r.EnPrueba, estado = r.Estado, message = mensaje });
        }
    }
}
