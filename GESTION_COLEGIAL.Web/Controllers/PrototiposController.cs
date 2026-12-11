using GESTION_COLEGIAL.UI.Filters;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Prototipos: pantallas de muestra para revisar una propuesta antes de construirla.
    /// No guardan nada ni cambian la API.
    /// "Prototipos" no está en seguridad.tbPantallas, así que solo entra el administrador.
    /// </summary>
    [SessionManager("Prototipos")]
    public class PrototiposController : BaseController
    {
        public ActionResult Index() => View();

        /// <summary>Comparación de candidatos para el nombre del sistema.</summary>
        public ActionResult NombreSistema() => View();
    }
}
