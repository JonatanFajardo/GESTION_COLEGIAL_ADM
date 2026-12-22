using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services.ModuloFinanzas;
using GESTION_COLEGIAL.UI.Compat;
using Newtonsoft.Json;
using System;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Base de las pantallas de contabilidad que hablan con la API de Contabilidad:
    /// convierte su respuesta { Access, Message, Data } en { success, message, data } para el navegador.
    /// El permiso de cada acción se vuelve a exigir en la API.
    /// </summary>
    public abstract class ContabilidadBaseController : BaseController
    {
        protected readonly ContabilidadService cont = new ContabilidadService();

        protected bool EsAdmin() =>
            (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", StringComparison.OrdinalIgnoreCase);

        protected bool Puede(string pantalla) => EsAdmin() || TienePantalla(pantalla);

        protected ActionResult Respuesta(RespuestaDatos r, string aviso = null)
        {
            if (r == null || r.Access)
            {
                Response.StatusCode = 400;
                return Json(new { success = false, message = string.IsNullOrWhiteSpace(r?.Message) ? "No se pudo completar la operación." : r.Message });
            }
            return Content(JsonConvert.SerializeObject(new { success = true, message = aviso ?? r.Message, data = r.Data }), "application/json");
        }

        protected ActionResult Rechazo(string mensaje, int codigo = 400)
        {
            Response.StatusCode = codigo;
            return Json(new { success = false, message = mensaje });
        }

        protected static string Iso(DateTime d) => d.ToString("yyyy-MM-dd");
    }
}
