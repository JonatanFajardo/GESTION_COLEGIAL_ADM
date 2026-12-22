using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Services;
using Microsoft.AspNetCore.Authorization;
using System.Linq;
using System.Net;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Formulario público de pre-inscripción (RosarioSIS Custom/Registration.php): un padre llena los datos del aspirante y de
    /// su encargado sin iniciar sesión y la solicitud cae a la Lista de espera como "Solicitud en línea". Protección: campo
    /// trampa oculto, límite por dirección (IP) cada 24 horas y tope general (los aplica la API).
    /// </summary>
    [AllowAnonymous]
    public class PreinscripcionController : Controller
    {
        private readonly EstudiantesApiService _api = new EstudiantesApiService();
        private readonly ServicioCorreo _correo;

        public PreinscripcionController(ServicioCorreo correo) { _correo = correo; }

        private async Task<PreinscripcionVista> Opciones()
        {
            var filas = await _api.ListaAsync("Preinscripcion/OpcionesAsync");
            return new PreinscripcionVista { Opciones = filas };
        }

        public class PreinscripcionVista
        {
            public Newtonsoft.Json.Linq.JArray Opciones { get; set; }
            public string Error { get; set; }
            public string Exito { get; set; }
            public System.Collections.Generic.Dictionary<string, string> Valores { get; set; } = new();
        }

        [HttpGet("preinscripcion")]
        public async Task<IActionResult> Index() => View(await Opciones());

        [HttpPost("preinscripcion")]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Enviar()
        {
            string ip = AccountController.IpCliente(HttpContext);
            var f = Request.Form;

            // Campo trampa: una persona no lo ve ni lo llena. Se responde "bien" sin guardar nada.
            if (!string.IsNullOrWhiteSpace(f["sitio_web"]))
            {
                await _api.PostAsync("Preinscripcion/TrampaAsync", new { Ip = ip });
                return RedirectToAction("Gracias");
            }

            string V(string k) => (f[k].ToString() ?? "").Trim();
            DateTime.TryParse(V("nacimiento"), out var nac);
            int.TryParse(V("anio"), out int anio);
            int.TryParse(V("grado"), out int grado);
            int.TryParse(V("parentesco"), out int par);

            var r = await _api.PostAsync("Preinscripcion/EnviarAsync", new
            {
                Ip = ip, Ani_Id = anio, Cun_Id = grado,
                Asp_Nombres = V("nombres"), Asp_Apellidos = V("apellidos"), Asp_Identidad = V("identidad"),
                Asp_FechaNacimiento = nac == default ? (DateTime?)null : nac, Asp_Sexo = V("sexo"), Asp_EscuelaProcedencia = V("escuela"),
                Asp_EncargadoNombre = V("encargado"), Par_Id = par > 0 ? par : (int?)null, Asp_EncargadoTelefono = V("telefono"),
                Asp_EncargadoCorreo = V("correo"), Asp_Notas = V("notas")
            });

            if (r.Error)
            {
                var vista = await Opciones();
                vista.Error = string.IsNullOrWhiteSpace(r.Mensaje) ? "No pudimos recibir su solicitud. Intente de nuevo." : r.Mensaje;
                foreach (var k in f.Keys) if (k != "__RequestVerificationToken" && k != "sitio_web") vista.Valores[k] = f[k].ToString();
                return View("Index", vista);
            }

            // Confirmación por correo (si falla, la solicitud ya quedó guardada).
            try
            {
                string html = $"<p>Estimado(a) {WebUtility.HtmlEncode(V("encargado"))}:</p>"
                    + $"<p>Recibimos la solicitud de ingreso de <strong>{WebUtility.HtmlEncode(V("nombres") + " " + V("apellidos"))}</strong>. "
                    + "La secretaría del colegio la revisará y se comunicará con usted al teléfono o correo que nos dejó.</p>"
                    + "<p>Este mensaje no significa que el cupo esté asegurado.</p>";
                await _correo.EnviarAsync(V("correo"), "Recibimos su solicitud de ingreso", html, "Pre-inscripción en línea");
            }
            catch { }
            return RedirectToAction("Gracias");
        }

        [HttpGet("preinscripcion/gracias")]
        public IActionResult Gracias() => View();
    }
}
