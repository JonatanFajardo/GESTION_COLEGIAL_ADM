using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Plan de clases por semana de cada grupo (materia + sección). El docente crea, copia a otra sección o al año
    /// siguiente (con vista previa) e imprime su plan. Alcance: el docente solo ve y edita sus grupos (según su
    /// horario del año); el admin y quien tenga "Ver todos los planes de clases" ven todos. La API valida el alcance.
    /// </summary>
    [SessionManager("Plan de clases")]
    public class PlanClasesAdmController : BaseController
    {
        private readonly DocenteCalendarioService _svc = new DocenteCalendarioService();

        private int? UsuId() =>
            int.TryParse(Session[SesionUsuario.UserId]?.ToString(), out int v) && v > 0 ? v : (int?)null;

        private bool VerTodos() =>
            (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", System.StringComparison.OrdinalIgnoreCase)
            || TienePantalla("Ver todos los planes de clases");

        private ActionResult Salida(object datos) => Content(JsonConvert.SerializeObject(datos), "application/json");

        private ActionResult Respuesta(JObject r, string exito, string general)
        {
            bool ok = r != null && (bool?)r["Ok"] == true;
            return ok ? Salida(new { success = true, message = exito, datos = r })
                      : Salida(new { success = false, message = (string)r?["Mensaje"] ?? general });
        }

        public ActionResult Index()
        {
            ViewBag.VerTodos = VerTodos();
            ViewBag.TieneEmpleado = int.TryParse(Session[SesionUsuario.EmpId]?.ToString(), out int e) && e > 0;
            return View();
        }

        /// <summary>Grupos del año: { Anio, Anios[], Grupos[] }.</summary>
        [HttpGet]
        public async Task<ActionResult> GruposAsync(int? anio) =>
            Content(await _svc.LeerAsync("PlanClases/GruposAsync" + (anio.HasValue ? "?anio=" + anio.Value : "")), "application/json");

        /// <summary>El plan de todo el grupo: { success, grupo, planes[] }.</summary>
        [HttpGet]
        public async Task<ActionResult> GrupoAsync(int horId)
        {
            if (horId <= 0) return Salida(new { success = false, message = "Elija el grupo." });
            JObject r = await _svc.LeerObjetoAsync("PlanClases/GrupoAsync?horId=" + horId);
            if (r == null || r["Planes"] == null && r["Grupo"] == null)
                return Salida(new { success = false, message = (string)r?["Mensaje"] ?? "No se pudo cargar el plan." });
            return Salida(new { success = true, grupo = r["Grupo"], planes = r["Planes"] ?? new JArray() });
        }

        /// <summary>
        /// Temas del temario de la materia (mismo grado, curso, semestre y año del horario) para una semana:
        /// la ventana del plan los ofrece para llenar tema, objetivos y recursos. El alcance lo decide la API.
        /// </summary>
        public async Task<ActionResult> TemasDelTemarioAsync(int horId, int semana)
        {
            if (horId <= 0 || semana < 1 || semana > 30) return AjaxResult(new object[0]);
            int usu = GetUsuarioId();
            var temas = await new TemariosService().TemasDeHorarioAsync(horId, semana, usu);
            return AjaxResult(temas.Select(t => new { t.Tet_Id, t.Tem_Nombre, t.Tet_Titulo, t.Tet_Objetivos, t.Tet_Contenido, t.Tet_Recursos }));
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarAsync([FromBody] PlanGuardarViewModel model)
        {
            if (model == null || (model.Pla_Id <= 0 && model.Hor_Id <= 0)) return Salida(new { success = false, message = "Elija el grupo." });
            if (string.IsNullOrWhiteSpace(model.Pla_Tema)) return Salida(new { success = false, message = "Escriba el tema de la semana." });
            model.Usuario = UsuId();
            return Respuesta(await _svc.EscribirAsync("PlanClases/GuardarAsync", model), "Semana guardada.", "No se pudo guardar la semana.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> QuitarAsync([FromBody] PlanQuitarViewModel model)
        {
            if (model == null || model.Pla_Id <= 0) return Salida(new { success = false, message = "Elija la semana." });
            model.Usuario = UsuId();
            return Respuesta(await _svc.EscribirAsync("PlanClases/QuitarAsync", model), "Semana quitada.", "No se pudo quitar la semana.");
        }

        /// <summary>Grupos de la misma materia a donde copiar el plan.</summary>
        [HttpGet]
        public async Task<ActionResult> DestinosAsync(int horId) =>
            horId <= 0 ? Salida(new object[0]) : Content(await _svc.LeerAsync("PlanClases/DestinosAsync?horId=" + horId), "application/json");

        /// <summary>Confirmar = false devuelve la vista previa por destino; true copia las semanas.</summary>
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> CopiarAsync([FromBody] PlanCopiarViewModel model)
        {
            if (model == null || model.Hor_Id <= 0) return Salida(new { success = false, message = "Elija el plan que quiere copiar." });
            if (model.Destinos == null || model.Destinos.Count == 0) return Salida(new { success = false, message = "Elija a dónde copiar el plan." });
            model.Usuario = UsuId();
            if (!model.Confirmar) return Salida(new { success = true, vista = await _svc.EscribirTokenAsync("PlanClases/CopiarAsync", model) });
            JObject r = await _svc.EscribirAsync("PlanClases/CopiarAsync", model);
            int copiadas = (int?)r["Copiadas"] ?? 0, omitidas = (int?)r["Omitidas"] ?? 0, reemp = (int?)r["Reemplazadas"] ?? 0;
            string texto = "Se copiaron " + copiadas + " semana(s)" + (reemp > 0 ? ", " + reemp + " reemplazada(s)" : "") + (omitidas > 0 ? " y se omitieron " + omitidas + " que ya tenían plan" : "") + ".";
            return Respuesta(r, texto, "No se pudo copiar el plan.");
        }

        /// <summary>Vista lista para imprimir: el plan del grupo con sus semanas.</summary>
        public async Task<ActionResult> Imprimir(int horId)
        {
            JObject r = horId > 0 ? await _svc.LeerObjetoAsync("PlanClases/GrupoAsync?horId=" + horId) : null;
            if (r == null || r["Grupo"] == null) return RedirectToAction("Index");
            ViewBag.Grupo = r["Grupo"];
            ViewBag.Planes = r["Planes"] ?? new JArray();
            ViewBag.Hoy = HoraHonduras.Hoy;
            return View();
        }
    }
}
