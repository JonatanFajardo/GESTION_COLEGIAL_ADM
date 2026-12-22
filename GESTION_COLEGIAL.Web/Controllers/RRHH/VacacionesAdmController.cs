using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Extensions;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Services;
using System;
using System.Linq;
using System.Net;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    [SessionManager("Control de vacaciones")]
    public class VacacionesAdmController : BaseController
    {
        private readonly VacacionesAdmService _service   = new VacacionesAdmService();
        private readonly EmpleadosService     _empleados = new EmpleadosService();
        private readonly CargosService        _cargos    = new CargosService();
        private readonly RrhhService          _rrhh      = new RrhhService();
        private readonly ServicioCorreo       _correo;

        public VacacionesAdmController(ServicioCorreo correo) { _correo = correo; }

        public ActionResult Index() => View();

        public async Task<ActionResult> DropdownsAsync()
        {
            var empleados = await _empleados.ListAsync();
            var cargos = await _cargos.ListAsync();
            return Json(new
            {
                empleados = empleados.Select(e => new {
                    id    = e.Emp_Id,
                    texto = e.Emp_Nombre
                }),
                cargos = cargos.Select(c => new { id = c.Car_Id, texto = c.Car_Descripcion })
            });
        }

        public async Task<ActionResult> ListAsync(string Emp_Id = null)
        {
            var result = await _service.ListAsync(Emp_Id);
            return AjaxResult(result);
        }

        public async Task<ActionResult> SaldoAsync(int Emp_Id)
        {
            var result = await _service.SaldoAsync(Emp_Id);
            return AjaxResult(result);
        }

        /// <summary>Calendario mensual de quién está ausente (vacaciones y permisos aprobados), filtrable por cargo.</summary>
        public async Task<ActionResult> CalendarioAsync(int? anio, int? mes, int? carId)
        {
            var hoy = DateTime.Today;
            int a = anio ?? hoy.Year, m = mes ?? hoy.Month;
            if (m < 1 || m > 12 || a < 2000 || a > 2100) return BadRequest();
            string json = await _rrhh.AusenciasRawAsync(a, m, carId);
            return Content("{\"data\":" + json + "}", "application/json");
        }

        [HttpPost]
        public async Task<ActionResult> CreateAsync(int Emp_Id, string Vac_FechaInicio, string Vac_FechaFin, string Vac_Tipo, string Vac_Motivo)
        {
            bool err = await _service.CreateAsync(new { Emp_Id, Vac_FechaInicio, Vac_FechaFin, Vac_Tipo, Vac_Motivo, UsuarioRegistra = GetUsuarioId() });
            return err ? AjaxResult(false, AlertMessage.AlertMessageCustomType.Error)
                       : AjaxResult(true,  AlertMessage.AlertMessageCustomType.SuccessInsert);
        }

        /// <summary>Aprueba o rechaza. Si el empleado tiene correo, se le avisa con el resultado.</summary>
        [HttpPost]
        public async Task<ActionResult> ApproveAsync(int Vac_Id, string Vac_Estado)
        {
            bool err = await _service.ApproveAsync(new { Vac_Id, Vac_Estado, UsuarioModifica = GetUsuarioId() });
            if (err) return AjaxResult(false, AlertMessage.AlertMessageCustomType.Error);

            string aviso = await AvisarAsync(Vac_Id, Vac_Estado);
            return Json(new { success = true, aviso });
        }

        /// <summary>Devuelve el texto del aviso para el usuario (a quién se escribió, o por qué no).</summary>
        private async Task<string> AvisarAsync(int vacId, string estado)
        {
            try
            {
                bool aprobado = (estado ?? "").StartsWith("A", StringComparison.OrdinalIgnoreCase);
                bool rechazado = (estado ?? "").StartsWith("R", StringComparison.OrdinalIgnoreCase);
                if (!aprobado && !rechazado) return null;

                var d = await _rrhh.VacacionDatosAsync(vacId);
                string correo = d?["Correo"]?.ToString();
                if (string.IsNullOrWhiteSpace(correo)) return "El empleado no tiene correo registrado: no se le pudo avisar.";

                string tipo = (d["Vac_Tipo"]?.ToString() ?? "").StartsWith("V") ? "vacaciones"
                            : (d["Vac_Tipo"]?.ToString() ?? "").StartsWith("I") ? "incapacidad" : "permiso";
                string ini = Fecha(d["Vac_FechaInicio"]?.ToString()), fin = Fecha(d["Vac_FechaFin"]?.ToString());
                string nombre = WebUtility.HtmlEncode(d["Nombre"]?.ToString() ?? "");
                string resultado = aprobado ? "aprobada" : "rechazada";
                string rango = ini == fin ? $"el {ini}" : $"del {ini} al {fin}";
                string html = $"<p>Hola {nombre},</p><p>Su solicitud de <strong>{tipo}</strong> {rango} fue <strong>{resultado}</strong>.</p>"
                            + (rechazado ? "<p>Si tiene dudas, consulte con Recursos Humanos.</p>" : "<p>Que lo disfrute. Recuerde coordinar sus pendientes antes de ausentarse.</p>");

                var r = await _correo.EnviarAsync(correo, $"Su solicitud de {tipo} fue {resultado}", html, "Vacaciones y permisos", GetUsuarioId());
                if (r.Enviado) return "Se avisó por correo al empleado.";
                if (r.EnPrueba) return "Correo guardado en la bandeja (el envío está en modo prueba).";
                return "No se pudo enviar el correo al empleado: " + r.Error;
            }
            catch { return "No se pudo avisar por correo al empleado."; }
        }

        private static string Fecha(string iso) =>
            DateTime.TryParse(iso, out var f) ? f.ToString("dd/MM/yyyy") : iso;
    }
}
