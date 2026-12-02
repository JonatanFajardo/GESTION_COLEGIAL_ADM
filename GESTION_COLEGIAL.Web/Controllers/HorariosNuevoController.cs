using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Extensions;
using GESTION_COLEGIAL.UI.Filters;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    [SessionManager("Horario semanal")]
    [BloquearRol("docente")] // Armar/editar horarios es tarea administrativa; el docente solo consulta (VisorHorarios).
    public class HorariosNuevoController : BaseController
    {
        private readonly HorariosService _service = new HorariosService();
        private readonly HorarioElementosService _elementos = new HorarioElementosService();

        public ActionResult Index()
        {
            ViewBag.PuedeCrear    = TienePantalla("Crear horario");
            ViewBag.PuedeEditar   = TienePantalla("Editar horario");
            ViewBag.PuedeEliminar = TienePantalla("Eliminar horario");
            ViewBag.PuedeEditarElementos = (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", System.StringComparison.OrdinalIgnoreCase)
                                           || TienePantalla("Editar elementos del horario");
            return View();
        }

        public async Task<ActionResult> ListAsync()
        {
            var result = await _service.ListAsync();
            return AjaxResult(result);
        }

        public async Task<ActionResult> FindAsync(int id)
        {
            var result = await _service.Find(id);
            return AjaxResult(result, true);
        }

        [HttpPost]
        [SessionManager("Crear horario")]
        public async Task<ActionResult> CreateAsync(HorarioViewModel model)
        {
            // Una clase no puede quedar encima de un recreo, almuerzo, formación o acto de su sección.
            string choque = await ChoqueConElementosAsync(model);
            if (choque != null)
                return AjaxResult(false, AlertMessage.AlertMessageType.Error, choque);

            model.Hor_UsuarioRegistra = GetUsuarioId();
            if (model.Hor_Id == 0)
            {
                bool err = await _service.Create(model);
                return err ? AjaxResult(false, AlertMessage.AlertMessageCustomType.Error)
                           : AjaxResult(true,  AlertMessage.AlertMessageCustomType.SuccessInsert);
            }
            model.Hor_UsuarioModifica = GetUsuarioId();
            bool err2 = await _service.Edit(model);
            return err2 ? AjaxResult(false, AlertMessage.AlertMessageCustomType.Error)
                        : AjaxResult(true,  AlertMessage.AlertMessageCustomType.SuccessUpdate);
        }

        /// <summary>Mensaje si la clase se cruza con un elemento fijo del horario; null si no hay choque.</summary>
        private async Task<string> ChoqueConElementosAsync(HorarioViewModel m)
        {
            if (!int.TryParse(m.Hor_HoraInicio, out int ini) || !int.TryParse(m.Hor_HoraFinaliza, out int fin)) return null;
            if (m.Cun_Id <= 0 || m.Sec_Id <= 0 || m.Dia_Id <= 0 || m.Hor_Año <= 0) return null;
            if (m.Hor_Id > 0)
            {
                // Al corregir una clase que ya existía (aula, docente...) sin mover su día ni su hora, no se revisa.
                var antes = await _service.Find(m.Hor_Id);
                if (antes != null && antes.Dia_Id == m.Dia_Id && antes.Hor_HoraInicio == m.Hor_HoraInicio
                    && antes.Hor_HoraFinaliza == m.Hor_HoraFinaliza && antes.Cun_Id == m.Cun_Id
                    && antes.Sec_Id == m.Sec_Id && antes.Mda_Id == m.Mda_Id && antes.Hor_Año == m.Hor_Año)
                    return null;
            }
            var choques = await _elementos.ChoqueAsync(m.Cun_Id, m.Sec_Id, m.Mda_Id, m.Hor_Año, m.Dia_Id, ini, fin);
            if (choques == null || choques.Count == 0) return null;
            var c = choques[0];
            return $"La clase se cruza con «{c.Hel_Nombre}» ({c.Hel_HoraInicio} a {c.Hel_HoraFin}), un elemento fijo del horario. Cambie la hora o el día de la clase.";
        }

        [HttpPost]
        [SessionManager("Eliminar horario")]
        public async Task<ActionResult> DeleteAsync(HorarioRemoveViewModel model)
        {
            bool err = await _service.Delete(model.Hor_Id);
            return err ? AjaxResult(false, AlertMessage.AlertMessageCustomType.Error)
                       : AjaxResult(true,  AlertMessage.AlertMessageCustomType.SuccessDelete);
        }
    }
}
