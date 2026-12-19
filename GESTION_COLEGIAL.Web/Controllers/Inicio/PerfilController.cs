using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Compat;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    [SessionManager("Mi Perfil")]
    public class PerfilController : BaseController
    {
        private readonly PerfilService _service = new PerfilService();
        private readonly AccountService _cuenta = new AccountService();
        private readonly PreferenciasAvisosService _avisos = new PreferenciasAvisosService();
        private readonly CuentasService _cuentasApi = new CuentasService();

        private static string CarpetaFotos => RutasApp.MapPath("~/App_Data/fotos");
        private const int MaxFotoBytes = 2 * 1024 * 1024;

        /// <summary>
        /// Sube o cambia la foto propia (JPG o PNG, hasta 2 MB). Se guarda en App_Data/fotos y la dirección
        /// queda en Per_Imagen de la persona ligada a la cuenta (la misma foto se ve en los listados).
        /// </summary>
        [HttpPost]
        [RequestSizeLimit(MaxFotoBytes + 256 * 1024)]
        public async Task<ActionResult> SubirFoto(IFormFile foto)
        {
            if (foto == null || foto.Length == 0) return Rechazo("Elija una imagen.");
            if (foto.Length > MaxFotoBytes) return Rechazo("La imagen pesa más de 2 MB.");
            string ext = Path.GetExtension(foto.FileName ?? "").ToLowerInvariant();
            if (ext == ".jpeg") ext = ".jpg";
            if (ext != ".jpg" && ext != ".png") return Rechazo("Solo se permiten imágenes JPG o PNG.");

            var inicio = new byte[4];
            using (var l = foto.OpenReadStream()) { await l.ReadAsync(inicio, 0, 4); }
            bool ok = ext == ".png" ? inicio[0] == 0x89 && inicio[1] == 0x50 && inicio[2] == 0x4E && inicio[3] == 0x47
                                    : inicio[0] == 0xFF && inicio[1] == 0xD8 && inicio[2] == 0xFF;
            if (!ok) return Rechazo("El archivo no es una imagen " + ext.TrimStart('.').ToUpperInvariant() + " válida.");

            int usuId = GetUsuarioId();
            int perId = await _cuentasApi.PerIdAsync(usuId);
            if (perId <= 0) return Rechazo("Su cuenta no está ligada a una persona (empleado): no se puede guardar la foto.");

            Directory.CreateDirectory(CarpetaFotos);
            foreach (var vieja in Directory.GetFiles(CarpetaFotos, "perfil-" + perId + ".*")) System.IO.File.Delete(vieja);
            using (var destino = new FileStream(Path.Combine(CarpetaFotos, "perfil-" + perId + ext), FileMode.Create))
            {
                await foto.CopyToAsync(destino);
            }

            string direccion = Url.Action("Foto", "Perfil", new { id = perId, v = DateTimeOffset.UtcNow.ToUnixTimeSeconds() });
            var r = await _cuentasApi.GuardarImagenPerfilAsync(usuId, direccion);
            if (r == null || !r.Ok) return Rechazo(r?.Mensaje ?? "No se pudo guardar la foto.");
            return Json(new { success = true, url = direccion, message = "Foto actualizada." });
        }

        /// <summary>Muestra la foto de una persona (cualquier usuario con sesión).</summary>
        public ActionResult Foto(int id)
        {
            foreach (var ext in new[] { ".jpg", ".png" })
            {
                string ruta = Path.Combine(CarpetaFotos, "perfil-" + id + ext);
                if (System.IO.File.Exists(ruta)) return PhysicalFile(ruta, ext == ".png" ? "image/png" : "image/jpeg");
            }
            return NotFound();
        }

        public async Task<ActionResult> Index()
        {
            int usuId = GetUsuarioId();
            var perfil = await _service.FindAsync(usuId);
            ViewBag.Preferencias = await _avisos.ListAsync(usuId);
            ViewBag.AvisoGuardado = TempData["PerfilAviso"] as string;
            ViewBag.AvisoError = TempData["PerfilError"] as string;
            return View(perfil);
        }

        /// <summary>Guarda qué tipos de aviso quiere ver el usuario en sesión (solo las suyas).</summary>
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarAvisos(string[] recibir)
        {
            var r = await _avisos.GuardarDesdeFormularioAsync(GetUsuarioId(), recibir);
            if (r.Ok) TempData["PerfilAviso"] = "Listo, guardamos sus preferencias de avisos.";
            else TempData["PerfilError"] = r.Mensaje ?? "No se pudieron guardar sus preferencias.";
            return Redirect(Url.Action("Index", "Perfil") + "#avisos");
        }

        /// <summary>
        /// Cambia la contraseña del usuario en sesión. La API vuelve a validar todo (contraseña actual,
        /// reglas, bloqueo por intentos); aquí solo se revisa lo básico para responder rápido.
        /// </summary>
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> CambiarContrasena(string contrasenaActual, string contrasenaNueva, string confirmarContrasena)
        {
            if (string.IsNullOrEmpty(contrasenaActual)) return Rechazo("Escriba su contraseña actual.");
            if (string.IsNullOrEmpty(contrasenaNueva) || contrasenaNueva.Length < 8) return Rechazo("La contraseña nueva debe tener al menos 8 caracteres.");
            if (contrasenaNueva != confirmarContrasena) return Rechazo("La confirmación no coincide con la contraseña nueva.");

            var r = await _cuenta.CambiarContrasenaAsync(GetUsuarioId(), contrasenaActual, contrasenaNueva, AccountController.IpCliente(HttpContext));
            if (r == null || r.Error)
            {
                return Rechazo(string.IsNullOrWhiteSpace(r?.Mensaje) ? "No se pudo cambiar la contraseña." : r.Mensaje);
            }
            // Esta sesión sigue abierta; las demás sesiones de la cuenta se cierran.
            await ValidadorSesion.RenovarAsync(HttpContext);
            return Json(new { success = true, message = "Contraseña actualizada. Úsela la próxima vez que inicie sesión." });
        }

        private ActionResult Rechazo(string mensaje)
        {
            Response.StatusCode = 400;
            return Json(new { success = false, message = mensaje });
        }
    }
}
