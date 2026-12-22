using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Models;
using System;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Altas y bajas de alumnos (RosarioSIS: Students/AddDrop.php y EnrollmentCodes.php): reporte por período, sección y motivo,
    /// y las acciones Retirar / Reingresar (que también se usan desde la ficha del alumno).
    /// Permisos: "Altas y bajas de alumnos" (ver el reporte) y "Retirar alumnos" (retirar y reingresar).
    /// </summary>
    [SessionManager("Altas y bajas de alumnos|Retirar alumnos")]
    public class MovimientosAlumnoController : BaseController
    {
        private const string PantallaRetirar = "Retirar alumnos";
        private readonly EstudiantesApiService _api = new EstudiantesApiService();

        private bool EsAdmin() =>
            (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", StringComparison.OrdinalIgnoreCase);
        private bool Puede(string pantalla) => EsAdmin() || TienePantalla(pantalla);

        public ActionResult Index()
        {
            ViewBag.PuedeRetirar = Puede(PantallaRetirar);
            ViewBag.Hoy = HoraHonduras.Ahora;
            return View();
        }

        private static string Fecha(string valor) =>
            DateTime.TryParse(valor, out var f) ? f.ToString("yyyy-MM-dd") : "";

        private static string Filtros(string desde, string hasta, int? nivId, int? cunId, int? secId)
        {
            string q = "";
            if (!string.IsNullOrWhiteSpace(Fecha(desde))) q += "&desde=" + Fecha(desde);
            if (!string.IsNullOrWhiteSpace(Fecha(hasta))) q += "&hasta=" + Fecha(hasta);
            if (nivId > 0) q += "&nivId=" + nivId;
            if (cunId > 0) q += "&cunId=" + cunId;
            if (secId > 0) q += "&secId=" + secId;
            return q;
        }

        public async Task<ActionResult> FiltrosAsync() =>
            Json(new { data = await _api.ListaAsync("MovimientosAlumno/FiltrosAsync") });

        public async Task<ActionResult> MovimientosAsync(string desde, string hasta, int? nivId, int? cunId, int? secId, string tipo, string motivo)
        {
            string url = "MovimientosAlumno/MovimientosAsync?x=1" + Filtros(desde, hasta, nivId, cunId, secId)
                + (string.IsNullOrWhiteSpace(tipo) ? "" : "&tipo=" + EstudiantesApiService.Q(tipo))
                + (string.IsNullOrWhiteSpace(motivo) ? "" : "&motivo=" + EstudiantesApiService.Q(motivo));
            return Json(new { data = await _api.ListaAsync(url) });
        }

        /// <summary>por = seccion | motivo | mes</summary>
        public async Task<ActionResult> ResumenAsync(string por, string desde, string hasta, int? nivId, int? cunId, int? secId)
        {
            string url = "MovimientosAlumno/ResumenAsync?por=" + EstudiantesApiService.Q(por ?? "seccion") + Filtros(desde, hasta, nivId, cunId, secId);
            return Json(new { data = await _api.ListaAsync(url) });
        }

        public class RetiroModelo { public int Alu_Id { get; set; } public string Fecha { get; set; } public string Motivo { get; set; } public string Observacion { get; set; } }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> RetirarAsync([FromBody] RetiroModelo m)
        {
            if (!Puede(PantallaRetirar)) return Json(new { success = false, message = "No tiene permiso para retirar alumnos." });
            if (m == null || m.Alu_Id <= 0) return Json(new { success = false, message = "No llegaron datos." });
            if (!DateTime.TryParse(m.Fecha, out var fecha)) return Json(new { success = false, field = "fecha", message = "Indique la fecha del retiro." });
            if (string.IsNullOrWhiteSpace(m.Motivo)) return Json(new { success = false, field = "motivo", message = "Elija el motivo del retiro." });
            if (m.Motivo == "otro" && string.IsNullOrWhiteSpace(m.Observacion))
                return Json(new { success = false, field = "observacion", message = "Con el motivo \"Otro\" escriba una observación." });
            if ((m.Observacion ?? "").Trim().Length > 500)
                return Json(new { success = false, field = "observacion", message = "La observación admite hasta 500 caracteres." });

            var r = await _api.PostAsync("MovimientosAlumno/RetirarAsync", new { m.Alu_Id, Fecha = fecha, m.Motivo, m.Observacion, Usuario = GetUsuarioId() });
            return r.Error
                ? Json(new { success = false, message = r.Mensaje })
                : Json(new { success = true, message = "El alumno quedó retirado. Su historial se conserva." });
        }

        public class ReingresoModelo { public int Alu_Id { get; set; } public string Fecha { get; set; } public string Observacion { get; set; } }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> ReingresarAsync([FromBody] ReingresoModelo m)
        {
            if (!Puede(PantallaRetirar)) return Json(new { success = false, message = "No tiene permiso para reingresar alumnos." });
            if (m == null || m.Alu_Id <= 0) return Json(new { success = false, message = "No llegaron datos." });
            if (!DateTime.TryParse(m.Fecha, out var fecha)) return Json(new { success = false, field = "fecha", message = "Indique la fecha del reingreso." });
            if ((m.Observacion ?? "").Trim().Length > 500)
                return Json(new { success = false, field = "observacion", message = "La observación admite hasta 500 caracteres." });

            var r = await _api.PostAsync("MovimientosAlumno/ReingresarAsync", new { m.Alu_Id, Fecha = fecha, m.Observacion, Usuario = GetUsuarioId() });
            if (r.Error) return Json(new { success = false, message = r.Mensaje });
            string aviso = string.IsNullOrWhiteSpace(r.Mensaje) ? null : r.Mensaje;
            return Json(new { success = true, aviso, message = "El alumno volvió a estar activo." + (aviso == null ? "" : " " + aviso) });
        }
    }
}
