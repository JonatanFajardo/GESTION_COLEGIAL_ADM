using System.Net;
using System.Net.Mail;
using System.Net.Security;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;

namespace GESTION_COLEGIAL.UI.Services
{
    /// <summary>Qué pasó con el correo. Nunca lanza error: el que lo pide no debe caerse si el correo falla.</summary>
    public record ResultadoCorreo(string Estado, string Error, int CorId)
    {
        public bool Enviado => Estado == "Enviado";
        /// <summary>True si quedó solo en la bandeja (no hay SMTP configurado).</summary>
        public bool EnPrueba => Estado == "En prueba";
    }

    /// <summary>
    /// Correo saliente del sistema (pieza compartida). Cualquier pantalla puede mandar un correo así:
    ///   await correo.EnviarAsync(para, asunto, "<p>Contenido</p>", "Recibo de pago", usuId);
    /// Con SMTP configurado (GC_SMTP_HOST, GC_SMTP_PORT, GC_SMTP_USER, GC_SMTP_PASS, GC_SMTP_FROM, GC_SMTP_SSL)
    /// lo manda; sin él queda en la bandeja con estado "En prueba". Siempre deja registro en app.tbCorreosSalida
    /// (Configuración › Seguridad › Bandeja de correos). El envío vive aquí, en el ADM, porque la API no guarda
    /// credenciales de correo y esta capa ya sabe el nombre del colegio (Ajustes › Institución).
    /// </summary>
    public class ServicioCorreo
    {
        private readonly IConfiguration _config;
        private readonly CuentasService _cuentas = new CuentasService();
        private readonly ILogger<ServicioCorreo> _log;

        public ServicioCorreo(IConfiguration config, ILogger<ServicioCorreo> log)
        {
            _config = config;
            _log = log;
        }

        private string Host => _config["GC_SMTP_HOST"];
        public bool Configurado => !string.IsNullOrWhiteSpace(Host);

        /// <summary>
        /// Manda (o deja en prueba) un correo con el diseño del colegio.
        /// "sensible" = lleva un enlace personal (el cuerpo se borra de la bandeja al enviarse).
        /// </summary>
        public async Task<ResultadoCorreo> EnviarAsync(string para, string asunto, string contenidoHtml, string origen, int usuId = 0, bool sensible = false)
        {
            string html = PlantillaCorreo.Envolver(asunto, contenidoHtml);
            string estado, error = null;

            if (!Configurado)
            {
                estado = "En prueba";
            }
            else
            {
                (estado, error) = await EnviarPorSmtp(para, asunto, html);
            }

            int corId = 0;
            try
            {
                var r = await _cuentas.RegistrarCorreoAsync(para, asunto, html, estado, error, origen, usuId, sensible);
                corId = r?.CorId ?? 0;
            }
            catch (Exception e) { _log.LogWarning(e, "No se pudo guardar el correo en la bandeja."); }
            return new ResultadoCorreo(estado, error, corId);
        }

        /// <summary>Reintenta un correo de la bandeja (En prueba o con Error) y actualiza su estado.</summary>
        public async Task<ResultadoCorreo> ReintentarAsync(int corId)
        {
            var c = await _cuentas.BuscarCorreoAsync(corId);
            if (c == null) return new ResultadoCorreo("Error", "No se encontró el correo.", corId);
            if (c.Cor_Estado == "Enviado") return new ResultadoCorreo("Enviado", null, corId);

            string estado, error = null;
            if (!Configurado) estado = "En prueba";
            else (estado, error) = await EnviarPorSmtp(c.Cor_Para, c.Cor_Asunto, c.Cor_Cuerpo ?? "");
            await _cuentas.ActualizarCorreoAsync(corId, estado, error);
            return new ResultadoCorreo(estado, error, corId);
        }

        private async Task<(string estado, string error)> EnviarPorSmtp(string para, string asunto, string html)
        {
            try
            {
                string desde = _config["GC_SMTP_FROM"];
                string usuario = _config["GC_SMTP_USER"];
                if (string.IsNullOrWhiteSpace(desde)) desde = usuario;
                if (string.IsNullOrWhiteSpace(desde)) return ("Error", "Falta GC_SMTP_FROM (el remitente).");

                int puerto = int.TryParse(_config["GC_SMTP_PORT"], out int p) && p > 0 ? p : 587;
                // SSL: GC_SMTP_SSL=false lo apaga; por omisión va encendido (587 con STARTTLS y 465 también).
                bool ssl = !string.Equals(_config["GC_SMTP_SSL"], "false", StringComparison.OrdinalIgnoreCase);

                using var mensaje = new MailMessage { From = new MailAddress(desde), Subject = asunto, Body = html, IsBodyHtml = true };
                foreach (var dir in para.Split(new[] { ',', ';' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
                    mensaje.To.Add(dir);
                if (mensaje.To.Count == 0) return ("Error", "El correo no tiene destinatario.");

                using var cliente = new SmtpClient(Host, puerto) { EnableSsl = ssl, Timeout = 15000 };
                if (!string.IsNullOrWhiteSpace(usuario))
                    cliente.Credentials = new NetworkCredential(usuario, _config["GC_SMTP_PASS"] ?? "");
                await cliente.SendMailAsync(mensaje);
                return ("Enviado", null);
            }
            catch (Exception e)
            {
                _log.LogWarning(e, "Falló el envío del correo a {Para}", para);
                string msg = e.InnerException?.Message ?? e.Message;
                return ("Error", msg.Length > 900 ? msg.Substring(0, 900) : msg);
            }
        }
    }

    /// <summary>Plantilla HTML simple con el nombre del colegio (Ajustes › Institución).</summary>
    public static class PlantillaCorreo
    {
        public static string Envolver(string titulo, string contenidoHtml)
        {
            string colegio;
            try { colegio = new InstitutoConfigService().Load(RutasApp.MapPath("~/App_Data/instituto-config.json")).Nombre; }
            catch { colegio = "Gestión Colegial"; }
            colegio = WebUtility.HtmlEncode(colegio ?? "Gestión Colegial");
            titulo = WebUtility.HtmlEncode(titulo ?? "");

            return $@"<!DOCTYPE html><html lang=""es""><head><meta charset=""utf-8""><title>{titulo}</title></head>
<body style=""margin:0;padding:0;background:#f1f2f3;font-family:Segoe UI,Arial,sans-serif;color:#3b3f5c;"">
<table role=""presentation"" width=""100%"" cellpadding=""0"" cellspacing=""0"" style=""background:#f1f2f3;padding:24px 0;""><tr><td align=""center"">
<table role=""presentation"" width=""560"" cellpadding=""0"" cellspacing=""0"" style=""max-width:560px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden;"">
<tr><td style=""background:#4361ee;color:#ffffff;padding:18px 24px;font-size:18px;font-weight:600;"">{colegio}</td></tr>
<tr><td style=""padding:24px;font-size:15px;line-height:1.55;"">
<h2 style=""margin:0 0 12px;font-size:18px;color:#3b3f5c;"">{titulo}</h2>
{contenidoHtml}
</td></tr>
<tr><td style=""padding:14px 24px;background:#fafafa;color:#888ea8;font-size:12px;"">Este mensaje lo envió el sistema de {colegio}. Si no lo esperaba, puede ignorarlo.</td></tr>
</table></td></tr></table></body></html>";
        }

        /// <summary>Botón de enlace para el contenido del correo.</summary>
        public static string Boton(string url, string texto) =>
            $@"<p style=""margin:20px 0;""><a href=""{WebUtility.HtmlEncode(url)}"" style=""background:#4361ee;color:#ffffff;text-decoration:none;padding:11px 22px;border-radius:6px;display:inline-block;font-weight:600;"">{WebUtility.HtmlEncode(texto)}</a></p>
<p style=""font-size:12px;color:#888ea8;word-break:break-all;"">Si el botón no funciona, copie esta dirección en el navegador:<br>{WebUtility.HtmlEncode(url)}</p>";
    }
}
