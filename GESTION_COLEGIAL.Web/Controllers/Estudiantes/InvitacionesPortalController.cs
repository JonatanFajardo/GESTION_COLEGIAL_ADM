using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Models;
using GESTION_COLEGIAL.UI.Services;
using System.Net;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Invitaciones al portal de padres (espejo de Skuul "users/invitations"): Secretaría genera el enlace
    /// de cada encargado, ve si ya lo usó, lo detiene o suspende la cuenta. Al invitar, el enlace también se manda
    /// por correo al encargado (si tiene correo); además se muestra para copiarlo y mandarlo por otro medio.
    /// Permiso "Invitaciones al portal" (admin, secretaria); la API lo vuelve a exigir.
    /// </summary>
    [SessionManager("Invitaciones al portal")]
    public class InvitacionesPortalController : BaseController
    {
        private readonly PortalPadresService _service = new PortalPadresService();
        private readonly EstudiantesApiService _api = new EstudiantesApiService();
        private readonly ServicioCorreo _correo;

        public InvitacionesPortalController(ServicioCorreo correo) { _correo = correo; }

        private int UsuId() => int.TryParse(Session[SesionUsuario.UserId]?.ToString(), out int v) && v > 0 ? v : 0;

        public async Task<IActionResult> Index(string texto, string estado, bool todos = false)
        {
            var modelo = new InvitacionesPortalIndexViewModel
            {
                Texto = texto,
                Estado = estado,
                Todos = todos,
                Filas = await _service.InvitacionesAsync(texto, estado, !todos),
                Resumen = await _service.InvitacionesResumenAsync(),
                Aviso = TempData["InvAviso"] as string,
                Error = TempData["InvError"] as string,
                Enlace = TempData["InvEnlace"] as string,
                EnlaceNombre = TempData["InvNombre"] as string,
                EnlaceVence = TempData["InvVence"] as string
            };
            return View(modelo);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Invitar(int encId, string texto, string estado, bool todos = false)
        {
            var r = await _service.InvitarAsync(new PortalInvitacionAccionViewModel { Usuario = UsuId(), Enc_Id = encId });
            if (r.Ok && !string.IsNullOrEmpty(r.Codigo))
            {
                TempData["InvEnlace"] = Url.Action("Index", "Invitacion", new { codigo = r.Codigo }, Request.Scheme);
                TempData["InvNombre"] = r.Nombre;
                TempData["InvVence"] = r.Vence?.ToString("dd/MM/yyyy");
                TempData["InvAviso"] = await EnviarCorreoAsync(encId, (string)TempData.Peek("InvEnlace"), r.Nombre, r.Vence?.ToString("dd/MM/yyyy"));
            }
            else
            {
                TempData["InvError"] = r.Mensaje ?? "No se pudo generar la invitación.";
            }
            return RedirectToAction("Index", new { texto, estado, todos });
        }

        /// <summary>Manda la invitación por correo al encargado. Devuelve el texto para mostrar a Secretaría.</summary>
        private async Task<string> EnviarCorreoAsync(int encId, string enlace, string nombre, string vence)
        {
            try
            {
                var enc = await _api.UnoAsync("InvitacionesCorreo/EncargadoAsync?encId=" + encId);
                string correo = EstudiantesApiService.Texto(enc, "Correo");
                if (string.IsNullOrWhiteSpace(correo)) return "La invitación se generó, pero el encargado no tiene correo registrado: copie el enlace y envíelo por otro medio.";
                string html = $"<p>Estimado(a) {WebUtility.HtmlEncode(nombre ?? "encargado(a)")}:</p>"
                    + "<p>El colegio le invita a crear su cuenta en el <strong>portal de padres</strong>, donde podrá ver las notas, la asistencia, los avisos y los pagos de sus hijos.</p>"
                    + PlantillaCorreo.Boton(enlace, "Crear mi cuenta")
                    + $"<p style=\"font-size:13px;color:#888ea8;\">El enlace sirve una sola vez{(string.IsNullOrEmpty(vence) ? "" : " y vence el " + vence)}.</p>";
                var c = await _correo.EnviarAsync(correo, "Invitación al portal de padres", html, "Invitación al portal", UsuId(), sensible: true);
                if (c.Enviado) return $"Invitación enviada por correo a {correo}.";
                if (c.EnPrueba) return $"Invitación guardada en la Bandeja de correos (modo prueba) para {correo}.";
                return "La invitación se generó, pero el correo no se pudo enviar: copie el enlace y envíelo por otro medio.";
            }
            catch { return "La invitación se generó, pero no se pudo mandar el correo."; }
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Revocar(int encId, string texto, string estado, bool todos = false)
        {
            var r = await _service.RevocarAsync(new PortalInvitacionAccionViewModel { Usuario = UsuId(), Enc_Id = encId });
            TempData[r.Ok ? "InvAviso" : "InvError"] = r.Ok ? "La invitación quedó detenida: el enlace ya no sirve." : r.Mensaje;
            return RedirectToAction("Index", new { texto, estado, todos });
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Acceso(int encId, bool suspender, string texto, string estado, bool todos = false)
        {
            var r = await _service.AccesoAsync(new PortalInvitacionAccionViewModel { Usuario = UsuId(), Enc_Id = encId, Suspender = suspender });
            TempData[r.Ok ? "InvAviso" : "InvError"] = r.Ok
                ? (suspender ? "La cuenta quedó suspendida: ya no puede entrar al portal." : "La cuenta volvió a tener acceso al portal.")
                : r.Mensaje;
            return RedirectToAction("Index", new { texto, estado, todos });
        }
    }
}
