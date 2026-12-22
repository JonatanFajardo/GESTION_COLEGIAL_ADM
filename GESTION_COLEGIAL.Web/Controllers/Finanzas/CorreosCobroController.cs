using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services.ModuloFinanzas;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Services;
using Microsoft.AspNetCore.Mvc;
using Newtonsoft.Json.Linq;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Text;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Enviar por correo el recibo de un pago o el estado de cuenta de un alumno a sus encargados.
    /// Solo se manda a los correos que los encargados del alumno tienen registrados (nunca a una dirección
    /// escrita a mano). Sin servidor de correo configurado, el correo queda en Seguridad › Bandeja de correos
    /// con estado «En prueba» (ver docs/correo-y-adjuntos.md).
    /// </summary>
    [SessionManager("Crear pagos|Comprobante de pago|Estado de cuenta alumno|Listado de pagos|Listado de cuentas por cobrar")]
    public class CorreosCobroController : ContabilidadBaseController
    {
        private readonly ServicioCorreo _correo;
        private readonly PagosService _pagos = new PagosService();

        public CorreosCobroController(ServicioCorreo correo) { _correo = correo; }

        public class EnvioViewModel
        {
            public int PagoId { get; set; }
            public int AlumnoId { get; set; }
            public List<int> Encargados { get; set; } = new List<int>();
        }

        private static string H(object v) => WebUtility.HtmlEncode(Convert.ToString(v) ?? "");
        private static string L(decimal v) => "L " + v.ToString("N2", System.Globalization.CultureInfo.GetCultureInfo("es-HN"));
        private static string Fecha(DateTime d) => d.ToString("dd/MM/yyyy");

        /// <summary>Encargados del alumno con correo registrado (para elegir a quién se envía).</summary>
        [HttpGet]
        public async Task<ActionResult> DestinatariosAsync(int alumnoId = 0, int pagoId = 0)
        {
            if (alumnoId <= 0 && pagoId <= 0) return Rechazo("Elija el alumno.");
            return Respuesta(await cont.GetAsync($"DatosCorreoCobroAsync?alumnoId={alumnoId}&pagoId={pagoId}"));
        }

        private async Task<(JObject datos, List<(int id, string nombre, string correo)> para, string error)> Resolver(int alumnoId, int pagoId, List<int> encargados)
        {
            var r = await cont.GetAsync($"DatosCorreoCobroAsync?alumnoId={alumnoId}&pagoId={pagoId}");
            if (r == null || r.Access) return (null, null, r?.Message ?? "No se pudieron cargar los datos del alumno.");
            var datos = r.Data as JObject;
            var todos = ((datos?["correos"] as JArray) ?? new JArray())
                .Select(c => (id: (int)c["Enc_Id"], nombre: (string)c["Nombre"], correo: ((string)c["Correo"] ?? "").Trim())).ToList();
            if (todos.Count == 0)
                return (datos, null, "Ningún encargado de este alumno tiene correo registrado. Agregue el correo en la ficha del encargado.");
            var elegidos = (encargados == null || encargados.Count == 0) ? todos : todos.Where(t => encargados.Contains(t.id)).ToList();
            if (elegidos.Count == 0) return (datos, null, "Elija al menos un encargado.");
            return (datos, elegidos, null);
        }

        private ActionResult Resumen(List<(string correo, ResultadoCorreo res)> envios)
        {
            int ok = envios.Count(e => !string.Equals(e.res.Estado, "Error", StringComparison.OrdinalIgnoreCase));
            int prueba = envios.Count(e => e.res.EnPrueba);
            var fallos = envios.Where(e => string.Equals(e.res.Estado, "Error", StringComparison.OrdinalIgnoreCase)).ToList();
            string msg;
            if (ok == 0) return Rechazo("No se pudo enviar: " + (fallos.FirstOrDefault().res?.Error ?? "error desconocido") + ". Quedó en la Bandeja de correos para reintentar.");
            msg = prueba > 0
                ? $"Listo: {prueba} correo(s) quedaron en la Bandeja de correos en modo prueba (el servidor de correo todavía no está configurado, no salió ninguno)."
                : $"Listo: se envió a {ok} destinatario(s).";
            if (fallos.Count > 0) msg += $" No se pudo enviar a {fallos.Count} (queda en la Bandeja para reintentar).";
            return Json(new { success = true, message = msg, enviados = ok - prueba, enPrueba = prueba, fallidos = fallos.Count });
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> EnviarReciboAsync([FromBody] EnvioViewModel model)
        {
            if (model == null || model.PagoId <= 0) return Rechazo("Elija el pago.");
            var recibo = await _pagos.GetReciboAsync(model.PagoId);
            if (recibo == null || recibo.PagoId <= 0) return Rechazo("No se encontró el pago.");
            if (recibo.EsAnulado) return Rechazo("El pago está anulado: no se envía su recibo.");
            PagosController.AplicarDatosColegio(recibo);

            var (datos, para, error) = await Resolver(0, model.PagoId, model.Encargados);
            if (error != null) return Rechazo(error);

            var sb = new StringBuilder();
            sb.Append($"<p>Le enviamos el recibo del pago de <strong>{H(recibo.AlumnoNombre)}</strong>.</p>");
            sb.Append("<table role=\"presentation\" width=\"100%\" cellpadding=\"6\" cellspacing=\"0\" style=\"border-collapse:collapse;font-size:14px;\">");
            sb.Append($"<tr><td style=\"color:#888ea8;\">Recibo</td><td><strong>{H(recibo.NumeroRecibo)}</strong></td></tr>");
            sb.Append($"<tr><td style=\"color:#888ea8;\">Fecha de pago</td><td>{Fecha(recibo.FechaPago)}</td></tr>");
            sb.Append($"<tr><td style=\"color:#888ea8;\">Forma de pago</td><td>{H(string.IsNullOrWhiteSpace(recibo.FormaPago) ? recibo.FormaPagoDescripcion : recibo.FormaPago)}</td></tr>");
            if (!string.IsNullOrWhiteSpace(recibo.NumeroReferencia)) sb.Append($"<tr><td style=\"color:#888ea8;\">Referencia</td><td>{H(recibo.NumeroReferencia)}</td></tr>");
            sb.Append("</table>");
            if (recibo.Lineas != null && recibo.Lineas.Count > 0)
            {
                sb.Append("<table role=\"presentation\" width=\"100%\" cellpadding=\"6\" cellspacing=\"0\" style=\"border-collapse:collapse;font-size:14px;margin-top:12px;border-top:1px solid #e0e6ed;\">");
                foreach (var l in recibo.Lineas)
                {
                    string periodo = l.Mes.HasValue && l.Anio.HasValue ? $" ({l.Mes:00}/{l.Anio})" : "";
                    sb.Append($"<tr style=\"border-bottom:1px solid #e0e6ed;\"><td>{H(l.Concepto)}{H(periodo)}</td><td align=\"right\">{L(l.Monto)}</td></tr>");
                }
                sb.Append("</table>");
            }
            sb.Append($"<p style=\"font-size:18px;margin:16px 0 4px;\"><strong>Total pagado: {L(recibo.MontoTotal)}</strong></p>");
            if (recibo.Excedente > 0) sb.Append($"<p style=\"margin:0;\">Lo que sobró pasó a saldo a favor: {L(recibo.Excedente)}.</p>");
            sb.Append($"<p style=\"margin:4px 0;\">Saldo pendiente del alumno: <strong>{L(recibo.SaldoPendiente)}</strong></p>");
            sb.Append("<p style=\"font-size:12px;color:#888ea8;\">Este mensaje es un aviso del recibo; el comprobante oficial es el impreso en caja.</p>");

            string asunto = "Recibo de pago " + recibo.NumeroRecibo + (string.IsNullOrWhiteSpace(recibo.ColegioNombre) ? "" : " — " + recibo.ColegioNombre);
            var envios = new List<(string, ResultadoCorreo)>();
            foreach (var p in para)
                envios.Add((p.correo, await _correo.EnviarAsync(p.correo, asunto, sb.ToString(), "Recibo de pago", GetUsuarioId())));
            return Resumen(envios);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> EnviarEstadoCuentaAsync([FromBody] EnvioViewModel model)
        {
            if (model == null || model.AlumnoId <= 0) return Rechazo("Elija el alumno.");
            var (datos, para, error) = await Resolver(model.AlumnoId, 0, model.Encargados);
            if (error != null) return Rechazo(error);

            string alumno = (string)datos["alumno"]?["Nombre"] ?? "el alumno";
            var res = datos["resumen"] as JObject;
            decimal pendiente = (decimal?)res?["Pendiente"] ?? 0, vencido = (decimal?)res?["Vencido"] ?? 0, mora = (decimal?)res?["Mora"] ?? 0;
            var cargos = (datos["cargos"] as JArray) ?? new JArray();
            var pagos = (datos["pagos"] as JArray) ?? new JArray();

            var sb = new StringBuilder();
            sb.Append($"<p>Estado de cuenta de <strong>{H(alumno)}</strong> al {Fecha(DateTime.Now)}.</p>");
            if (cargos.Count == 0)
            {
                sb.Append("<p style=\"color:#047857;\"><strong>No tiene saldo pendiente. ¡Gracias!</strong></p>");
            }
            else
            {
                sb.Append($"<p style=\"font-size:18px;margin:8px 0;\"><strong>Saldo pendiente: {L(pendiente)}</strong></p>");
                if (vencido > 0) sb.Append($"<p style=\"margin:0;color:#b91c1c;\">De ese saldo, ya vencido: {L(vencido)}{(mora > 0 ? " (incluye mora de " + L(mora) + ")" : "")}.</p>");
                sb.Append("<table role=\"presentation\" width=\"100%\" cellpadding=\"6\" cellspacing=\"0\" style=\"border-collapse:collapse;font-size:13px;margin-top:12px;\">");
                sb.Append("<tr style=\"background:#f1f2f3;\"><th align=\"left\">Concepto</th><th align=\"left\">Vence</th><th align=\"right\">Pendiente</th></tr>");
                foreach (var c in cargos)
                {
                    string per = (c["Mes"]?.Type != JTokenType.Null && c["Anio"]?.Type != JTokenType.Null) ? $" ({(int)c["Mes"]:00}/{(int)c["Anio"]})" : "";
                    int dias = (int?)c["DiasAtraso"] ?? 0;
                    string vence = DateTime.TryParse((string)c["Vence"], out var dv) ? Fecha(dv) : "";
                    sb.Append($"<tr style=\"border-bottom:1px solid #e0e6ed;\"><td>{H((string)c["Concepto"])}{H(per)}</td><td>{vence}{(dias > 0 ? $" <span style=\"color:#b91c1c;\">({dias} días de atraso)</span>" : "")}</td><td align=\"right\">{L((decimal)c["Pendiente"])}</td></tr>");
                }
                sb.Append("</table>");
                sb.Append("<p style=\"margin-top:14px;\">Puede acercarse a caja o comunicarse con administración. Si ya realizó el pago, ignore este mensaje.</p>");
            }
            if (pagos.Count > 0)
            {
                sb.Append("<p style=\"margin:16px 0 4px;\"><strong>Últimos pagos</strong></p><table role=\"presentation\" width=\"100%\" cellpadding=\"4\" cellspacing=\"0\" style=\"font-size:13px;\">");
                foreach (var p in pagos)
                {
                    string f = DateTime.TryParse((string)p["Fecha"], out var dp) ? Fecha(dp) : "";
                    sb.Append($"<tr><td>{f}</td><td>{H((string)p["FormaPago"])}</td><td align=\"right\">{L((decimal)p["Monto"])}</td></tr>");
                }
                sb.Append("</table>");
            }

            string asunto = "Estado de cuenta de " + alumno;
            var envios = new List<(string, ResultadoCorreo)>();
            foreach (var p in para)
                envios.Add((p.correo, await _correo.EnviarAsync(p.correo, asunto, sb.ToString(), "Estado de cuenta", GetUsuarioId())));
            return Resumen(envios);
        }
    }
}
