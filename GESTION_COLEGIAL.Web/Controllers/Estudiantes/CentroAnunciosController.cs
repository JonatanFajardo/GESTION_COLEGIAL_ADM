using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Extensions;
using GESTION_COLEGIAL.UI.Filters;
using System;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    [SessionManager("Centro de anuncios")]
    public class CentroAnunciosController : BaseController
    {
        private readonly CentroAnunciosService _service = new CentroAnunciosService();

        // Alcance de la sesión sobre grupos (la API lo vuelve a validar con el usuario firmado).
        private bool EsAdmin() =>
            (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", StringComparison.OrdinalIgnoreCase);
        private bool PuedeEditarGrupos() => EsAdmin() || TienePantalla("Editar grupos y actividades");
        private bool PuedeMiembrosGrupos() => PuedeEditarGrupos() || TienePantalla("Gestionar miembros de grupos");
        private bool VerGruposRestringidos() => PuedeEditarGrupos() || TienePantalla("Ver grupos restringidos");
        private int? EmpId() =>
            int.TryParse(Session[SesionUsuario.EmpId]?.ToString(), out int v) && v > 0 ? v : (int?)null;

        public ActionResult Index() => View();

        public async Task<ActionResult> ListAsync()
        {
            var result = await _service.ListAsync();
            return AjaxResult(result);
        }

        [HttpPost]
        public async Task<ActionResult> CreateAsync(string Anu_Titulo, string Anu_Contenido, string Anu_FechaExpiracion,
            string Anu_Publico, int? Anu_NivId, int? Anu_CunId, int? Anu_SecId, string Anu_Tipo, bool Anu_EsUrgente = false, int? Anu_GruId = null)
        {
            var (err, mensaje) = await _service.CreateConMensajeAsync(new
            {
                Anu_Titulo,
                Anu_Contenido,
                Anu_FechaExpiracion,
                Anu_Publico = string.IsNullOrWhiteSpace(Anu_Publico) ? "personal" : Anu_Publico,
                Anu_NivId,
                Anu_CunId,
                Anu_SecId,
                Anu_Tipo = string.IsNullOrWhiteSpace(Anu_Tipo) ? "general" : Anu_Tipo,
                Anu_EsUrgente,
                Anu_GruId = Anu_Publico == "grupo" ? Anu_GruId : null,
                UsuarioRegistra = GetUsuarioId(),
                EmpId = EmpId(),
                PuedeEditar = PuedeEditarGrupos(),
                PuedeMiembros = PuedeMiembrosGrupos(),
                VerRestringidos = VerGruposRestringidos()
            });
            if (err && !string.IsNullOrWhiteSpace(mensaje))
                return Json(new { success = false, message = mensaje });
            return err ? AjaxResult(false, AlertMessage.AlertMessageCustomType.Error)
                       : AjaxResult(true,  AlertMessage.AlertMessageCustomType.SuccessInsert);
        }

        // Cuántas personas silenciaron cada tipo de aviso (para saber si un aviso no les llegará)
        public async Task<ActionResult> ResumenAsync()
        {
            var result = await new PreferenciasAvisosService().ResumenAsync();
            return AjaxResult(result);
        }

        // Opciones de la cascada del público: nivel > grado > sección
        public async Task<ActionResult> OpcionesAsync(string tipo, int? padre)
        {
            var result = await _service.OpcionesAsync(tipo, padre, EmpId(), PuedeEditarGrupos(), PuedeMiembrosGrupos(), VerGruposRestringidos());
            return AjaxResult(result);
        }

        [HttpPost]
        public async Task<ActionResult> DeleteAsync(int Anu_Id)
        {
            bool err = await _service.DeleteAsync(new
            {
                Anu_Id,
                UsuarioModifica = GetUsuarioId()
            });
            return err ? AjaxResult(false, AlertMessage.AlertMessageCustomType.Error)
                       : AjaxResult(true,  AlertMessage.AlertMessageCustomType.SuccessDelete);
        }
    }
}
