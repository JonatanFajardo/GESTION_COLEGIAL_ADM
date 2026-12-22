using System.Security.Claims;
using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Services;
using System.Net;

namespace GESTION_COLEGIAL.UI.Controllers
{
    public class AccountController : Controller
    {
        private readonly AccountService _accountService;
        private readonly CuentasService _cuentas = new CuentasService();
        private readonly ServicioCorreo _correo;

        public AccountController(ServicioCorreo correo)
        {
            _accountService = new AccountService();
            _correo = correo;
        }

        [AllowAnonymous]
        public IActionResult Login()
        {
            ViewBag.Aviso = TempData["LoginAviso"] as string;
            // Si ya está logueado (y su rol tiene pantallas), ir al inicio.
            // Sin pantallas se queda aquí para no entrar en un ciclo Login ↔ Home.
            var pantallas = new SesionUsuario(HttpContext)[SesionUsuario.Pantallas] as string;
            if (User.Identity?.IsAuthenticated == true && !string.IsNullOrEmpty(pantallas))
            {
                return RedirectToAction("Index", "Home");
            }

            return View();
        }

        [HttpPost]
        [AllowAnonymous]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Login(LoginViewModel model, string returnUrl)
        {
            if (!ModelState.IsValid)
            {
                return View(model);
            }

            try
            {
                var result = await _accountService.LoginAsync(model, IpCliente(HttpContext), Request.Headers.UserAgent.ToString());

                if (result != null && result.Success)
                {
                    await IniciarSesionAsync(HttpContext, result, model.RememberMe);

                    // El encargado (portal de padres) siempre entra a su portal.
                    if (SoloPortalEncargadoFilter.RolEncargado.Equals((result.User.Rol_Nombre ?? "").Trim(), StringComparison.OrdinalIgnoreCase))
                    {
                        return RedirectToAction("Index", "Portal");
                    }

                    if (!string.IsNullOrEmpty(returnUrl) && Url.IsLocalUrl(returnUrl))
                    {
                        return Redirect(returnUrl);
                    }

                    return RedirectToAction("Index", "Home");
                }

                // Mensaje genérico de la API: no dice si el usuario existe.
                ModelState.AddModelError("", string.IsNullOrWhiteSpace(result?.Message) ? "Usuario o contraseña incorrectos." : result.Message);
                return View(model);
            }
            catch (Exception)
            {
                ModelState.AddModelError("", "No se pudo conectar con el servidor. Intente de nuevo en un momento.");
                return View(model);
            }
        }

        /// <summary>
        /// Crea la cookie de login con los datos del usuario (también la usa la activación del portal de padres).
        /// </summary>
        internal static async Task IniciarSesionAsync(HttpContext contexto, LoginResponseViewModel result, bool recordar)
        {
            string pantallas = result.Pantallas != null
                ? String.Join(",", result.Pantallas)
                : "";

            // Los datos del usuario viajan cifrados en la cookie de login
            // (antes: Session + ticket de FormsAuthentication).
            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.Name, result.User.Usu_Name ?? ""),
                new Claim(ClaimTypes.Role, result.User.Rol_Nombre ?? ""),
                new Claim(SesionUsuario.UserId, result.User.Usu_Id.ToString()),
                new Claim(SesionUsuario.EmpId, result.User.Emp_Id.ToString()),
                new Claim(SesionUsuario.RolId, result.User.Rol_Id.ToString()),
                new Claim(SesionUsuario.RoleName, result.User.Rol_Nombre ?? ""),
                new Claim(SesionUsuario.Username, result.User.Usu_Name ?? ""),
                new Claim(SesionUsuario.Token, result.Token ?? ""),
                new Claim(SesionUsuario.Pantallas, pantallas),
                new Claim(ValidadorSesion.ClaimSello, result.User.Sello ?? ""),
                new Claim(SesionUsuario.SesionId, result.User.SesionId.ToString())
            };

            var identidad = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
            var propiedades = new AuthenticationProperties
            {
                // "Recordarme": 7 días aunque se cierre el navegador; si no, 60 minutos de inactividad.
                IsPersistent = recordar,
                ExpiresUtc = recordar ? DateTimeOffset.UtcNow.AddDays(7) : (DateTimeOffset?)null
            };

            // La API acaba de comprobar la cuenta: ese es el estado vigente (evita usar uno guardado de antes).
            ValidadorSesion.Recordar(result.User.Usu_Id, new EstadoSesionViewModel { Habilitado = 1, Sello = result.User.Sello }, result.User.SesionId);

            // Descarta datos de una sesión anterior (ej. "ver como rol").
            contexto.Session.Clear();
            await contexto.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identidad), propiedades);
        }

        /// <summary>IP del navegador (la que ve el ADM), para el límite de intentos de la API.</summary>
        internal static string IpCliente(HttpContext contexto)
        {
            var ip = contexto.Connection.RemoteIpAddress;
            if (ip == null) return null;
            return (ip.IsIPv4MappedToIPv6 ? ip.MapToIPv4() : ip).ToString();
        }

        // ───────────── Recuperar contraseña ─────────────

        [AllowAnonymous]
        public IActionResult OlvideContrasena() => View();

        /// <summary>
        /// Siempre responde lo mismo, exista o no el usuario o el correo (no se revela quién tiene cuenta).
        /// El correo sale en segundo plano para que el tiempo de respuesta tampoco delate nada.
        /// </summary>
        [HttpPost]
        [AllowAnonymous]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> OlvideContrasena(string identificador)
        {
            try
            {
                var enlaces = await _cuentas.SolicitarRecuperacionAsync(identificador);
                foreach (var e in enlaces)
                {
                    string enlace = Url.Action("Restablecer", "Account", new { token = e.Token }, Request.Scheme);
                    string html = $"<p>Hola {WebUtility.HtmlEncode(e.Nombre ?? e.Usuario)},</p>" +
                        $"<p>Recibimos una solicitud para cambiar la contraseña del usuario <strong>{WebUtility.HtmlEncode(e.Usuario)}</strong>. " +
                        "Use el botón para elegir una contraseña nueva. El enlace sirve <strong>una sola vez</strong> y vence en 1 hora.</p>" +
                        PlantillaCorreo.Boton(enlace, "Elegir contraseña nueva") +
                        "<p>Si usted no lo pidió, ignore este mensaje: su contraseña no cambia.</p>";
                    var destino = e.Correo; var uid = e.UsuId;
                    _ = Task.Run(() => _correo.EnviarAsync(destino, "Recuperar su contraseña", html, "Recuperar contraseña", uid, sensible: true));
                }
            }
            catch (Exception) { /* igual se muestra la respuesta neutra */ }
            ViewBag.Enviado = true;
            return View();
        }

        [AllowAnonymous]
        public async Task<IActionResult> Restablecer(string token)
        {
            var info = await _cuentas.ValidarEnlaceAsync(token ?? "");
            ViewBag.Token = token;
            ViewBag.Valido = info != null && info.Valido && info.Tipo == "Recuperar";
            ViewBag.Usuario = info?.Usuario;
            return View();
        }

        [HttpPost]
        [AllowAnonymous]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Restablecer(string token, string contrasena, string confirmar)
        {
            ViewBag.Token = token;
            ViewBag.Valido = true;
            var info = await _cuentas.ValidarEnlaceAsync(token ?? "");
            ViewBag.Usuario = info?.Usuario;
            if (info == null || !info.Valido || info.Tipo != "Recuperar") { ViewBag.Valido = false; return View(); }
            if (string.IsNullOrEmpty(contrasena) || contrasena.Length < 8) { ViewBag.Error = "La contraseña debe tener al menos 8 caracteres."; return View(); }
            if (contrasena != confirmar) { ViewBag.Error = "La confirmación no coincide con la contraseña."; return View(); }

            var r = await _cuentas.RestablecerConEnlaceAsync(token, contrasena, IpCliente(HttpContext));
            if (r == null || !r.Ok) { ViewBag.Error = string.IsNullOrWhiteSpace(r?.Mensaje) ? "No se pudo cambiar la contraseña." : r.Mensaje; return View(); }
            TempData["LoginAviso"] = "Listo: su contraseña se cambió. Ya puede iniciar sesión con la nueva.";
            return RedirectToAction("Login");
        }

        // ───────────── Invitación: crear la propia cuenta ─────────────

        [AllowAnonymous]
        public async Task<IActionResult> Activar(string token)
        {
            var info = await _cuentas.ValidarEnlaceAsync(token ?? "");
            ViewBag.Token = token;
            ViewBag.Valido = info != null && info.Valido && info.Tipo == "Invitacion";
            return View();
        }

        [HttpPost]
        [AllowAnonymous]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Activar(string token, string usuario, string contrasena, string confirmar)
        {
            ViewBag.Token = token;
            ViewBag.Valido = true;
            ViewBag.UsuarioEscrito = usuario;
            var info = await _cuentas.ValidarEnlaceAsync(token ?? "");
            if (info == null || !info.Valido || info.Tipo != "Invitacion") { ViewBag.Valido = false; return View(); }
            if (string.IsNullOrEmpty(contrasena) || contrasena.Length < 8) { ViewBag.Error = "La contraseña debe tener al menos 8 caracteres."; return View(); }
            if (contrasena != confirmar) { ViewBag.Error = "La confirmación no coincide con la contraseña."; return View(); }

            var r = await _cuentas.ActivarInvitacionAsync(token, usuario, contrasena);
            if (r == null || !r.Ok) { ViewBag.Error = string.IsNullOrWhiteSpace(r?.Mensaje) ? "No se pudo crear la cuenta." : r.Mensaje; return View(); }
            TempData["LoginAviso"] = "Su cuenta está lista. Inicie sesión con el usuario y la contraseña que acaba de elegir.";
            return RedirectToAction("Login");
        }

        [AllowAnonymous]
        public IActionResult SinAcceso()
        {
            return View();
        }

        /// <summary>
        /// Página de error genérica (antes: HandleErrorAttribute global de MVC 5).
        /// Vive aquí porque este controller no exige login.
        /// </summary>
        [AllowAnonymous]
        public IActionResult Error()
        {
            return View("Error");
        }

        public async Task<IActionResult> Logout()
        {
            if (new SesionUsuario(HttpContext)[SesionUsuario.UserId] is int usuId)
            {
                await _accountService.LogoutAsync(usuId);
                // La sesión sale de la lista de sesiones activas.
                if (int.TryParse(User.FindFirst(SesionUsuario.SesionId)?.Value, out int sesId) && sesId > 0)
                {
                    try { await _cuentas.CerrarMiSesionAsync(sesId); } catch { }
                }
            }

            HttpContext.Session.Clear();
            await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);

            return RedirectToAction("Login", "Account");
        }
    }
}
