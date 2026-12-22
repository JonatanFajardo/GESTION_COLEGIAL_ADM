using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Services;
using System.Linq;
using System.Net;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Mensajes a encargados con hilo: el colegio escribe, la familia lo lee en su portal (y recibe un aviso por correo)
    /// y puede responder; el colegio responde dentro del mismo hilo. Cada mensaje puede llevar adjuntos (entidad "Mensaje").
    /// Permiso "Mensajes a Encargados".
    /// </summary>
    [SessionManager("Mensajes a Encargados")]
    public class MensajesController : BaseController
    {
        private readonly EstudiantesApiService _api = new EstudiantesApiService();
        private readonly AlumnosService _alumnos = new AlumnosService();
        private readonly ServicioCorreo _correo;

        public MensajesController(ServicioCorreo correo) { _correo = correo; }

        public ActionResult Index() => View();

        /// <summary>Alumnos activos para el selector del mensaje nuevo.</summary>
        public async Task<ActionResult> AlumnosAsync()
        {
            var lista = await _alumnos.ListAsync();
            return Json(new
            {
                data = lista.Where(a => a.Est_Descripcion == "Activo")
                    .Select(a => new { id = a.Alu_Id, texto = a.Alu_Nombre + (string.IsNullOrWhiteSpace(a.Cno_Descripcion) ? "" : " · " + a.Cno_Descripcion + (string.IsNullOrWhiteSpace(a.Sec_Descripcion) ? "" : " " + a.Sec_Descripcion)) })
            });
        }

        public async Task<ActionResult> HilosAsync(bool soloSinLeer = false) =>
            Json(new { data = await _api.ListaAsync("MensajesHilo/HilosAsync?soloSinLeer=" + (soloSinLeer ? "true" : "false")) });

        /// <summary>/mensajes/hilo/5 — la conversación completa (deja leídas las respuestas de la familia).</summary>
        public async Task<ActionResult> Hilo(int id)
        {
            var filas = await _api.ListaAsync("MensajesHilo/HiloAsync?msgId=" + id);
            if (filas.Count == 0) return RedirectToAction("Index");
            ViewData["Mensajes"] = filas;
            return View();
        }

        public class NuevoModelo { public int AluId { get; set; } public string Asunto { get; set; } public string Contenido { get; set; } }
        public class RespuestaModelo { public int MsgId { get; set; } public string Contenido { get; set; } }
        public class QuitarModelo { public int MsgId { get; set; } }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> NuevoAsync([FromBody] NuevoModelo m)
        {
            if (m == null) return Json(new { success = false, message = "No llegaron datos." });
            if (m.AluId <= 0) return Json(new { success = false, field = "alumno", message = "Elija el alumno." });
            if (string.IsNullOrWhiteSpace(m.Asunto)) return Json(new { success = false, field = "asunto", message = "Escriba el asunto." });
            if (string.IsNullOrWhiteSpace(m.Contenido)) return Json(new { success = false, field = "contenido", message = "Escriba el mensaje." });

            var r = await _api.PostAsync("MensajesHilo/NuevoAsync", new { Alu_Id = m.AluId, m.Asunto, m.Contenido, Usuario = GetUsuarioId() });
            if (r.Error) return Json(new { success = false, message = r.Mensaje });
            int.TryParse(r.Mensaje, out int msgId);
            string aviso = await AvisarFamiliaAsync(m.AluId, m.Asunto);
            return Json(new { success = true, msgId, redirect = Url.Action("Hilo", new { id = msgId }), message = "Mensaje enviado." + aviso });
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> ResponderAsync([FromBody] RespuestaModelo m)
        {
            if (m == null || m.MsgId <= 0) return Json(new { success = false, message = "No llegaron datos." });
            if (string.IsNullOrWhiteSpace(m.Contenido)) return Json(new { success = false, field = "contenido", message = "Escriba la respuesta." });

            var r = await _api.PostAsync("MensajesHilo/ResponderAsync", new { Msg_Id = m.MsgId, m.Contenido, Usuario = GetUsuarioId() });
            if (r.Error) return Json(new { success = false, message = r.Mensaje });
            int.TryParse(r.Mensaje, out int msgId);
            var hilo = await _api.ListaAsync("MensajesHilo/HiloAsync?msgId=" + m.MsgId);
            string aviso = "";
            if (hilo.Count > 0)
                aviso = await AvisarFamiliaAsync(EstudiantesApiService.Entero(hilo[0], "Alu_Id"), EstudiantesApiService.Texto(hilo[0], "Msg_Asunto"));
            return Json(new { success = true, msgId, message = "Respuesta enviada." + aviso });
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> QuitarAsync([FromBody] QuitarModelo m)
        {
            if (m == null || m.MsgId <= 0) return Json(new { success = false, message = "No llegaron datos." });
            var r = await _api.PostAsync("MensajesHilo/QuitarAsync", new { Msg_Id = m.MsgId, Usuario = GetUsuarioId() });
            return r.Error ? Json(new { success = false, message = r.Mensaje }) : Json(new { success = true, message = "Conversación eliminada." });
        }

        /// <summary>
        /// Avisa por correo a los encargados del alumno que hay un mensaje en su portal. El correo no trae el texto del
        /// mensaje: invita a leerlo en el portal (así el contenido solo lo ve quien inicia sesión).
        /// </summary>
        private async Task<string> AvisarFamiliaAsync(int aluId, string asunto)
        {
            try
            {
                var dest = await _api.ListaAsync("MensajesHilo/DestinatariosAsync?aluId=" + aluId);
                string enlace = Url.Action("Index", "Portal", null, Request.Scheme);
                int ok = 0, sinPortal = 0;
                foreach (var d in dest)
                {
                    string correo = EstudiantesApiService.Texto(d, "Correo");
                    if (string.IsNullOrWhiteSpace(correo)) continue;
                    string alumno = WebUtility.HtmlEncode(EstudiantesApiService.Texto(d, "Alumno") ?? "su hijo(a)");
                    bool portal = d["TienePortal"]?.ToObject<bool>() == true;
                    if (!portal) sinPortal++;
                    string html = $"<p>Estimado(a) {WebUtility.HtmlEncode(EstudiantesApiService.Texto(d, "Encargado") ?? "encargado(a)")}:</p>"
                        + $"<p>El colegio le envió un mensaje sobre <strong>{alumno}</strong>: <em>{WebUtility.HtmlEncode(asunto ?? "")}</em>.</p>"
                        + (portal ? "<p>Léalo y responda desde el portal de padres.</p>" + PlantillaCorreo.Boton(enlace, "Abrir el portal de padres")
                                  : "<p>Para leerlo comuníquese con el colegio: su cuenta del portal todavía no está activa.</p>");
                    await _correo.EnviarAsync(correo, "Mensaje del colegio sobre " + (EstudiantesApiService.Texto(d, "Alumno") ?? "su hijo(a)"), html, "Mensaje a encargados", GetUsuarioId());
                    ok++;
                }
                if (dest.Count == 0) return " El alumno no tiene encargados ligados.";
                if (ok == 0) return " Ningún encargado tiene correo: no se mandó aviso.";
                return $" Se avisó por correo a {ok} encargado(s)" + (sinPortal > 0 ? $" ({sinPortal} sin cuenta del portal)" : "") + ".";
            }
            catch { return ""; }
        }
    }
}
