using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services.ModuloFinanzas;
using Newtonsoft.Json;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Base de las pantallas de caja y cobros que hablan con la API de CajaCobros:
    /// convierte su respuesta { Access, Message, Data } en { success, message, data } para el navegador.
    /// </summary>
    public abstract class CajaBaseController : BaseController
    {
        protected readonly CajaCobrosService caja = new CajaCobrosService();

        protected ActionResult RespuestaCaja(RespuestaDatos r)
        {
            if (r == null || r.Access)
            {
                Response.StatusCode = 400;
                return Json(new { success = false, message = string.IsNullOrWhiteSpace(r?.Message) ? "No se pudo completar la operación." : r.Message });
            }
            return Content(JsonConvert.SerializeObject(new { success = true, message = r.Message, data = r.Data }), "application/json");
        }

        protected ActionResult RechazoCaja(string mensaje, int codigo = 400)
        {
            Response.StatusCode = codigo;
            return Json(new { success = false, message = mensaje });
        }
    }
}
