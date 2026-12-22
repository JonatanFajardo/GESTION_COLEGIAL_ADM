using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Models;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Sustitución de docente (espejo de Skuul "cover"): Dirección ve cada mañana qué docentes faltan,
    /// qué clases quedan sin profesor y asigna un suplente libre a esa hora; RRHH consulta las horas
    /// que cubrió cada suplente; el docente ve las clases que le toca cubrir y quién cubre las suyas.
    /// Permisos:
    ///   "Sustituciones de docentes"    ver la pantalla. Sin "Ver todas" solo se ve lo propio (donde el
    ///                                  empleado de la sesión es el ausente o el suplente), sin acciones.
    ///   "Ver todas las sustituciones"  todos los ausentes, todas las clases y el historial completo.
    ///   "Asignar sustituciones"        marcar/quitar ausencias, asignar y cancelar suplentes.
    /// La API recibe el alcance y el permiso, y su procedimiento vuelve a validar todo.
    /// </summary>
    [SessionManager("Sustituciones de docentes")]
    public class SustitucionesController : BaseController
    {
        public const string PantallaVerTodas = "Ver todas las sustituciones";
        public const string PantallaAsignar = "Asignar sustituciones";

        private readonly SustitucionesService _service = new SustitucionesService();
        private readonly AniosLectivosService _anios = new AniosLectivosService();
        private readonly CalendarioEscolarService _calendario = new CalendarioEscolarService();

        private bool EsAdmin() =>
            (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", StringComparison.OrdinalIgnoreCase);

        private bool PuedeAsignar() => EsAdmin() || TienePantalla(PantallaAsignar);
        private bool VerTodas() => PuedeAsignar() || TienePantalla(PantallaVerTodas);

        private int? UsuId() =>
            int.TryParse(Session[SesionUsuario.UserId]?.ToString(), out int v) && v > 0 ? v : (int?)null;

        private int? EmpId() =>
            int.TryParse(Session[SesionUsuario.EmpId]?.ToString(), out int v) && v > 0 ? v : (int?)null;

        /// <summary>Alcance de lectura: null = todo; si no, el empleado de la sesión (-1 si no tiene: no ve nada).</summary>
        private int? Alcance() => VerTodas() ? (int?)null : (EmpId() ?? -1);

        private static readonly CultureInfo Cultura = new CultureInfo("es-HN");

        private static DateTime? LeerFecha(string valor) =>
            DateTime.TryParseExact((valor ?? "").Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateTime d)
            && d.Year >= 2000 && d.Year <= 2100 ? d.Date : (DateTime?)null;

        private static object Error(string mensaje) => new { success = false, message = mensaje };

        private T Escritor<T>(T model) where T : SustitucionEscritorViewModel
        {
            model.Usuario = UsuId();
            model.PuedeAsignar = PuedeAsignar();
            return model;
        }

        // ───────────────────────────── Días sin clases ─────────────────────────────

        /// <summary>Fechas de clase de cada año lectivo (sin borradores).</summary>
        private async Task<List<(DateTime Inicio, DateTime Fin)>> CiclosAsync()
        {
            var anios = await _anios.ListAsync(incluirArchivados: true) ?? Enumerable.Empty<AnioLectivoViewModel>();
            return anios.Where(a => a.Ani_Estado != 1 && a.Ani_FechaInicio.HasValue && a.Ani_FechaFin.HasValue)
                        .Select(a => (a.Ani_FechaInicio.Value.Date, a.Ani_FechaFin.Value.Date))
                        .ToList();
        }

        private static bool EnCiclo(DateTime dia, List<(DateTime Inicio, DateTime Fin)> ciclos) =>
            ciclos.Any(c => dia >= c.Inicio && dia <= c.Fin);

        /// <summary>
        /// Por qué no hay clases ese día (vacaciones o cierre del calendario escolar); null = día de clases.
        /// El fin de semana lo avisa la pantalla aparte.
        /// </summary>
        private async Task<string> SinClasesAsync(DateTime dia, List<(DateTime Inicio, DateTime Fin)> ciclos)
        {
            if (!EnCiclo(dia, ciclos)) return "Vacaciones: no hay clases este día (está fuera del año lectivo).";
            var cierre = await _calendario.CierreEnFechaAsync(dia, null, null);
            if (cierre != null && cierre.Cerrado)
                return "No hay clases este día: el colegio cierra" + (string.IsNullOrWhiteSpace(cierre.Eve_Titulo) ? "" : " por " + cierre.Eve_Titulo.Trim()) + ".";
            return null;
        }

        /// <summary>Último día de clases antes de esa fecha (salta fines de semana, vacaciones y cierres).</summary>
        private async Task<DateTime?> UltimoDiaDeClasesAsync(DateTime dia, List<(DateTime Inicio, DateTime Fin)> ciclos)
        {
            DateTime d = dia.AddDays(-1);
            for (int i = 0; i < 20; i++)
            {
                if (!EnCiclo(d, ciclos))
                {
                    var previos = ciclos.Where(c => c.Fin < d).ToList();
                    if (previos.Count == 0) return null;
                    d = previos.Max(c => c.Fin);
                    continue;
                }
                if (d.DayOfWeek == DayOfWeek.Saturday || d.DayOfWeek == DayOfWeek.Sunday) { d = d.AddDays(-1); continue; }
                var cierre = await _calendario.CierreEnFechaAsync(d, null, null);
                if (cierre != null && cierre.Cerrado) { d = d.AddDays(-1); continue; }
                return d;
            }
            return null;
        }

        private static string FechaLarga(DateTime d) => d.ToString("dddd d 'de' MMMM", Cultura);

        // ───────────────────────────── Pantalla ─────────────────────────────

        /// <summary>/sustituciones?fecha=2026-11-23 (hoy por defecto)</summary>
        /// Sin fecha y si hoy no hay clases (vacaciones o cierre), abre en el último día de clases.
        public async Task<ActionResult> Index(string fecha)
        {
            DateTime hoy = HoraHonduras.Ahora.Date;
            DateTime dia = LeerFecha(fecha) ?? hoy;
            string avisoInicio = null;
            if (LeerFecha(fecha) == null)
            {
                var ciclos = await CiclosAsync();
                if (await SinClasesAsync(hoy, ciclos) != null && await UltimoDiaDeClasesAsync(hoy, ciclos) is DateTime ultimo)
                {
                    dia = ultimo;
                    avisoInicio = "Hoy no hay clases: se muestra el último día de clases (" + FechaLarga(ultimo) + ").";
                }
            }
            return View(new SustitucionesIndexViewModel
            {
                PuedeAsignar = PuedeAsignar(),
                VerTodas = VerTodas(),
                TieneEmpleado = EmpId().HasValue,
                Hoy = hoy.ToString("yyyy-MM-dd"),
                Fecha = dia.ToString("yyyy-MM-dd"),
                InicioMes = new DateTime(hoy.Year, hoy.Month, 1).ToString("yyyy-MM-dd"),
                AvisoInicio = avisoInicio
            });
        }

        // ───────────────────────────── Lecturas ─────────────────────────────

        /// <summary>
        /// Todo lo de un día: ausentes con sus clases, indicadores del mes y, para quien solo ve lo
        /// suyo, las clases que cubre ese día y las próximas dos semanas.
        /// </summary>
        [HttpGet]
        public async Task<ActionResult> DiaAsync(string fecha)
        {
            DateTime? dia = LeerFecha(fecha);
            if (!dia.HasValue) return Json(Error("La fecha no es válida."));
            DateTime hoy = HoraHonduras.Ahora.Date;
            int? alcance = Alcance();
            bool todas = alcance == null;

            var filasTask = _service.DiaAsync(dia.Value, alcance);
            var mesTask = _service.MesAsync(dia.Value, alcance);
            Task<List<SustitucionHistorialViewModel>> propiasTask = todas
                ? Task.FromResult(new List<SustitucionHistorialViewModel>())
                : _service.HistorialAsync(dia.Value < hoy ? dia.Value : hoy, (dia.Value > hoy ? dia.Value : hoy).AddDays(14), alcance);
            var ciclosTask = CiclosAsync();
            await Task.WhenAll(filasTask, mesTask, propiasTask, ciclosTask);

            string sinClases = await SinClasesAsync(dia.Value, ciclosTask.Result);
            DateTime? ultimoDia = sinClases == null ? null : await UltimoDiaDeClasesAsync(dia.Value, ciclosTask.Result);

            List<SustitucionHistorialViewModel> propias = propiasTask.Result
                .Where(s => s.Sus_Estado == "asignada" && s.Emp_IdSuplente == alcance).ToList();

            return Json(new
            {
                success = true,
                fecha = dia.Value.ToString("yyyy-MM-dd"),
                titulo = Cultura.TextInfo.ToTitleCase(dia.Value.ToString("dddd", Cultura)) + " " + dia.Value.ToString("d 'de' MMMM 'de' yyyy", Cultura),
                mesNombre = dia.Value.ToString("MMMM", Cultura),
                esFinDeSemana = dia.Value.DayOfWeek == DayOfWeek.Saturday || dia.Value.DayOfWeek == DayOfWeek.Sunday,
                esPasado = dia.Value < hoy,
                sinClases,
                ultimoDiaClases = ultimoDia?.ToString("yyyy-MM-dd"),
                ultimoDiaTexto = ultimoDia.HasValue ? FechaLarga(ultimoDia.Value) : null,
                filas = filasTask.Result,
                mes = mesTask.Result,
                cubro = propias.Where(s => s.Sus_Fecha.Date == dia.Value).OrderBy(s => s.MinInicio),
                proximas = propias.Where(s => s.Sus_Fecha.Date >= hoy && s.Sus_Fecha.Date != dia.Value)
                                  .OrderBy(s => s.Sus_Fecha).ThenBy(s => s.MinInicio).Take(20)
            });
        }

        /// <summary>
        /// La semana (lunes a domingo) de una fecha para la tira de días: por día, docentes ausentes, clases
        /// sin cubrir y cubiertas. Fines de semana, vacaciones y cierres salen como "sin clases" sin consultar.
        /// </summary>
        [HttpGet]
        public async Task<ActionResult> SemanaAsync(string fecha)
        {
            DateTime? dia = LeerFecha(fecha);
            if (!dia.HasValue) return Json(Error("La fecha no es válida."));
            int? alcance = Alcance();
            DateTime lunes = dia.Value.AddDays(-(((int)dia.Value.DayOfWeek + 6) % 7));
            var ciclos = await CiclosAsync();

            async Task<object> UnDia(DateTime d)
            {
                bool finDeSemana = d.DayOfWeek == DayOfWeek.Saturday || d.DayOfWeek == DayOfWeek.Sunday;
                if (finDeSemana || !EnCiclo(d, ciclos))
                    return new { fecha = d.ToString("yyyy-MM-dd"), sinClases = true, ausentes = 0, sinCubrir = 0, cubiertas = 0 };
                var cierreTask = _calendario.CierreEnFechaAsync(d, null, null);
                var filasTask = _service.DiaAsync(d, alcance);
                await Task.WhenAll(cierreTask, filasTask);
                if (cierreTask.Result != null && cierreTask.Result.Cerrado)
                    return new { fecha = d.ToString("yyyy-MM-dd"), sinClases = true, ausentes = 0, sinCubrir = 0, cubiertas = 0 };
                var filas = filasTask.Result ?? new List<SustitucionDiaViewModel>();
                var clases = filas.Where(f => f.Hor_Id.HasValue).ToList();
                return new
                {
                    fecha = d.ToString("yyyy-MM-dd"),
                    sinClases = false,
                    ausentes = filas.Select(f => f.Emp_IdAusente).Distinct().Count(),
                    sinCubrir = clases.Count(c => !c.Sus_Id.HasValue && string.IsNullOrEmpty(c.Cierre)),
                    cubiertas = clases.Count(c => c.Sus_Id.HasValue)
                };
            }

            object[] dias = await Task.WhenAll(Enumerable.Range(0, 7).Select(i => UnDia(lunes.AddDays(i))));
            return Json(new { success = true, lunes = lunes.ToString("yyyy-MM-dd"), dias });
        }

        /// <summary>Suplentes posibles para una clase en una fecha (solo quien asigna).</summary>
        [HttpGet]
        public async Task<ActionResult> SugerenciasAsync(int horId, string fecha)
        {
            DateTime? dia = LeerFecha(fecha);
            if (!PuedeAsignar() || horId <= 0 || !dia.HasValue) return AjaxResult(new object[0]);
            return AjaxResult(await _service.SugerenciasAsync(horId, dia.Value));
        }

        /// <summary>Docentes para "Marcar docente ausente" (solo quien asigna).</summary>
        [HttpGet]
        public async Task<ActionResult> DocentesAsync(string fecha)
        {
            DateTime? dia = LeerFecha(fecha);
            if (!PuedeAsignar() || !dia.HasValue) return AjaxResult(new object[0]);
            return AjaxResult(await _service.DocentesAsync(dia.Value));
        }

        /// <summary>Historial de un rango (hasta 400 días), con el alcance de la sesión.</summary>
        [HttpGet]
        public async Task<ActionResult> HistorialAsync(string desde, string hasta)
        {
            DateTime? d = LeerFecha(desde), h = LeerFecha(hasta);
            if (!d.HasValue || !h.HasValue || h.Value < d.Value || (h.Value - d.Value).TotalDays > 400)
                return AjaxResult(new object[0]);
            return AjaxResult(await _service.HistorialAsync(d.Value, h.Value, Alcance()));
        }

        /// <summary>
        /// Reporte por docente en un rango (hasta 400 días): horas que cubrió y que le cubrieron, y quién cubrió a quién.
        /// Con el alcance de la sesión. Devuelve { success, total, docentes[], pares[] }.
        /// </summary>
        [HttpGet]
        public async Task<ActionResult> ReporteAsync(string desde, string hasta)
        {
            DateTime? d = LeerFecha(desde), h = LeerFecha(hasta);
            if (!d.HasValue || !h.HasValue || h.Value < d.Value || (h.Value - d.Value).TotalDays > 400)
                return Json(Error("Elija un rango de fechas válido (hasta 400 días)."));
            int? alcance = Alcance();
            var r = await new DocenteCalendarioService().LeerObjetoAsync(
                $"Sustituciones/ReporteDocentesAsync?desde={d.Value:yyyy-MM-dd}&hasta={h.Value:yyyy-MM-dd}" + (alcance.HasValue ? "&empId=" + alcance.Value : ""));
            // Un rango sin sustituciones llega vacío desde la API: se muestra en ceros, no como error.
            if (r?["Docentes"] == null)
            {
                if (!string.IsNullOrEmpty((string)r?["Mensaje"])) return Json(Error((string)r["Mensaje"]));
                return Json(new { success = true, total = new { Clases = 0, Minutos = 0, Horas = 0.0 }, docentes = new object[0], pares = new object[0] });
            }
            return Content(Newtonsoft.Json.JsonConvert.SerializeObject(new { success = true, total = r["Total"], docentes = r["Docentes"], pares = r["Pares"] }), "application/json");
        }

        // ───────────────────────────── Escrituras ─────────────────────────────

        private ActionResult Respuesta(SustitucionResultadoViewModel r, string general, string aviso) =>
            r == null || !r.Ok ? Json(Error(r?.Mensaje ?? general)) : Json(new { success = true, id = r.Id, message = aviso });

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> AsignarAsync([FromBody] SustitucionAsignarViewModel model)
        {
            if (!PuedeAsignar()) return Json(Error("No tiene permiso para asignar sustituciones."));
            if (model == null || model.Hor_Id <= 0) return Json(Error("Elija la clase."));
            if (!model.Sus_Fecha.HasValue) return Json(Error("Indique la fecha de la clase."));
            if (model.Emp_IdSuplente <= 0) return Json(Error("Elija al suplente."));
            if ((model.Sus_Notas ?? "").Trim().Length > 500) return Json(Error("Las notas admiten hasta 500 caracteres."));
            string sinClasesAsig = await SinClasesAsync(model.Sus_Fecha.Value.Date, await CiclosAsync());
            if (sinClasesAsig != null) return Json(Error(sinClasesAsig));
            return Respuesta(await _service.AsignarAsync(Escritor(model)), "No se pudo asignar el suplente.", "Se asignó el suplente.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> CancelarAsync([FromBody] SustitucionCancelarViewModel model)
        {
            if (!PuedeAsignar()) return Json(Error("No tiene permiso para cancelar sustituciones."));
            if (model == null || model.Sus_Id <= 0) return Json(Error("No llegó la sustitución."));
            if ((model.Motivo ?? "").Trim().Length > 300) return Json(Error("El motivo admite hasta 300 caracteres."));
            return Respuesta(await _service.CancelarAsync(Escritor(model)), "No se pudo cancelar la sustitución.", "Se canceló la sustitución.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> MarcarAusenciaAsync([FromBody] AusenciaDocenteMarcarViewModel model)
        {
            if (!PuedeAsignar()) return Json(Error("No tiene permiso para marcar ausencias de docentes."));
            if (model == null || model.Emp_Id <= 0) return Json(Error("Elija al docente."));
            if (!model.Aud_Fecha.HasValue) return Json(Error("Indique la fecha de la ausencia."));
            if (string.IsNullOrWhiteSpace(model.Aud_Motivo)) return Json(Error("Escriba el motivo de la ausencia."));
            if (model.Aud_Motivo.Trim().Length > 300) return Json(Error("El motivo admite hasta 300 caracteres."));
            string sinClasesAus = await SinClasesAsync(model.Aud_Fecha.Value.Date, await CiclosAsync());
            if (sinClasesAus != null) return Json(Error(sinClasesAus));
            return Respuesta(await _service.MarcarAusenciaAsync(Escritor(model)), "No se pudo marcar la ausencia.", "Se marcó al docente ausente.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> QuitarAusenciaAsync([FromBody] AusenciaDocenteQuitarViewModel model)
        {
            if (!PuedeAsignar()) return Json(Error("No tiene permiso para quitar ausencias de docentes."));
            if (model == null || model.Aud_Id <= 0) return Json(Error("No llegó la ausencia."));
            return Respuesta(await _service.QuitarAusenciaAsync(Escritor(model)), "No se pudo quitar la ausencia.", "Se quitó la ausencia.");
        }
    }
}
