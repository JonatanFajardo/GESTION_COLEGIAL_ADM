using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Services;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Tareas y entregas (espejo de RosarioSIS "Assignments / Mass Create" y Skuul "Gradebook").
    /// El docente crea la misma tarea en varias de sus secciones a la vez, adjunta archivos, marca por alumno
    /// si entregó, entregó tarde o no entregó (con fecha y nota) y ve las tareas vencidas con entregas pendientes.
    /// Alcance: el docente solo ve y edita sus grupos (según su horario del año); el admin y quien tenga
    /// "Ver todas las tareas" ven todos. La API vuelve a validar el alcance con el usuario firmado.
    /// </summary>
    [SessionManager("Tareas y entregas")]
    public class TareasAdmController : BaseController
    {
        private readonly DocenteCalendarioService _svc = new DocenteCalendarioService();
        private readonly CuentasService _cuentas = new CuentasService();

        private int? UsuId() =>
            int.TryParse(Session[SesionUsuario.UserId]?.ToString(), out int v) && v > 0 ? v : (int?)null;

        private bool TieneEmpleado() =>
            int.TryParse(Session[SesionUsuario.EmpId]?.ToString(), out int v) && v > 0;

        private ActionResult Crudo(string json) => Content(string.IsNullOrWhiteSpace(json) ? "{}" : json, "application/json");

        private ActionResult Salida(object datos) => Content(JsonConvert.SerializeObject(datos), "application/json");

        private ActionResult Respuesta(JObject r, string exito, string general)
        {
            bool ok = r != null && (bool?)r["Ok"] == true;
            return ok
                ? Salida(new { success = true, message = exito, datos = r })
                : Salida(new { success = false, message = (string)r?["Mensaje"] ?? general });
        }

        public ActionResult Index()
        {
            ViewBag.VerTodas = TareasAcceso.VerTodas(HttpContext);
            ViewBag.TieneEmpleado = TieneEmpleado();
            ViewBag.Hoy = HoraHonduras.Hoy.ToString("yyyy-MM-dd");
            ViewBag.PuedeCuaderno = (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", System.StringComparison.OrdinalIgnoreCase)
                                    || TienePantalla("Cuaderno de notas");
            return View();
        }

        /// <summary>Parciales para pasar la nota de una tarea al cuaderno.</summary>
        [HttpGet]
        public async Task<ActionResult> ParcialesAsync()
        {
            var lista = await new ParcialesService().ListAsync();
            return Salida((lista ?? Enumerable.Empty<ParcialViewModel>()).Select(p => new { id = p.Pac_Id, texto = p.Pac_Descripcion }));
        }

        // ───────────── Lecturas ─────────────

        /// <summary>Grupos (materia + sección) del año con sus alumnos: para elegir dónde crear tareas y filtrar.</summary>
        [HttpGet]
        public async Task<ActionResult> GruposAsync(int? anio) =>
            Crudo(await _svc.LeerAsync("Tareas/GruposAsync" + (anio.HasValue ? "?anio=" + anio.Value : "")));

        /// <summary>Tareas del año con entregas, pendientes y bandera de vencida: { data, hoy, resumen }.</summary>
        [HttpGet]
        public async Task<ActionResult> PanelAsync(int? anio, int? horId)
        {
            string q = "?x=1" + (anio.HasValue ? "&anio=" + anio.Value : "") + (horId.HasValue ? "&horId=" + horId.Value : "");
            JObject r = await _svc.LeerObjetoAsync("Tareas/PanelAsync" + q);
            return Salida(new { data = r?["Tareas"] ?? new JArray(), hoy = r?["Hoy"], resumen = r?["Resumen"] });
        }

        /// <summary>Alumnos de la sección con el estado de su entrega.</summary>
        [HttpGet]
        public async Task<ActionResult> EntregasAsync(int tarId)
        {
            if (tarId <= 0) return Salida(new { success = false, message = "Elija la tarea." });
            JObject r = await _svc.LeerObjetoAsync("Tareas/EntregasAsync?tarId=" + tarId);
            if (r == null || r["Alumnos"] == null)
                return Salida(new { success = false, message = (string)r?["Mensaje"] ?? "No se pudieron cargar las entregas." });
            return Salida(new { success = true, tarea = r["Tarea"], alumnos = r["Alumnos"] });
        }

        // ───────────── Escrituras ─────────────

        /// <summary>Crea la misma tarea en cada grupo elegido. Los archivos se adjuntan después, ya con el Id de cada tarea.</summary>
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> CrearAsync([FromBody] TareaCrearViewModel model)
        {
            if (model == null) return Salida(new { success = false, message = "No llegaron datos." });
            if (string.IsNullOrWhiteSpace(model.Tar_Titulo)) return Salida(new { success = false, message = "Escriba el título de la tarea." });
            if (model.Tar_FechaEntrega == default) return Salida(new { success = false, message = "Indique la fecha de entrega." });
            if (model.Hor_Ids == null || model.Hor_Ids.Count == 0) return Salida(new { success = false, message = "Elija al menos un grupo." });
            model.Usuario = UsuId();
            JObject r = await _svc.EscribirAsync("Tareas/CrearVariasAsync", model);
            int n = (int?)r["Creadas"] ?? 0;
            return Respuesta(r, n > 1 ? "Tarea creada en " + n + " grupos." : "Tarea creada.", "No se pudo crear la tarea.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> EditarAsync([FromBody] TareaActualizarViewModel model)
        {
            if (model == null || model.Tar_Id <= 0) return Salida(new { success = false, message = "Elija la tarea." });
            if (string.IsNullOrWhiteSpace(model.Tar_Titulo)) return Salida(new { success = false, message = "Escriba el título de la tarea." });
            model.Usuario = UsuId();
            return Respuesta(await _svc.EscribirAsync("Tareas/ActualizarAsync", model), "Tarea guardada.", "No se pudo guardar la tarea.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> QuitarAsync([FromBody] TareaQuitarViewModel model)
        {
            if (model == null || model.Tar_Id <= 0) return Salida(new { success = false, message = "Elija la tarea." });
            model.Usuario = UsuId();
            return Respuesta(await _svc.EscribirAsync("Tareas/QuitarAsync", model), "Tarea quitada.", "No se pudo quitar la tarea.");
        }

        /// <summary>Guarda de una vez el estado, la fecha, la nota y la observación de las filas enviadas.</summary>
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarEntregasAsync([FromBody] EntregasGuardarViewModel model)
        {
            if (model == null || model.Tar_Id <= 0 || model.Items == null || model.Items.Count == 0)
                return Salida(new { success = false, message = "No hay cambios para guardar." });
            if (model.Items.Count > 500) return Salida(new { success = false, message = "Son demasiadas filas a la vez." });
            model.Usuario = UsuId();
            JObject r = await _svc.EscribirAsync("Tareas/GuardarEntregasAsync", model);
            int n = (int?)r["Guardadas"] ?? 0;
            return Respuesta(r, n == 1 ? "Se guardó 1 entrega." : "Se guardaron " + n + " entregas.", "No se pudieron guardar las entregas.");
        }

        /// <summary>Copia los adjuntos de una tarea a otras (las que se crearon en varios grupos a la vez).</summary>
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> CopiarAdjuntosAsync([FromBody] TareaAdjuntosCopiarViewModel model)
        {
            if (model == null || model.Origen <= 0 || model.Destinos == null || model.Destinos.Count == 0)
                return Salida(new { success = false, message = "Elija las tareas a donde copiar." });
            if (!await TareasAcceso.PuedeAsync(HttpContext, model.Origen)) return Salida(new { success = false, message = "Esa tarea no es de sus clases." });
            var lista = await _cuentas.ListarAdjuntosAsync("Tarea", model.Origen) ?? new System.Collections.Generic.List<AdjuntoViewModel>();
            int copiados = 0;
            foreach (int destino in model.Destinos.Distinct())
            {
                if (destino == model.Origen || !await TareasAcceso.PuedeAsync(HttpContext, destino)) continue;
                foreach (var adj in lista)
                {
                    var completo = string.IsNullOrEmpty(adj.Adj_Ruta) ? await _cuentas.BuscarAdjuntoAsync(adj.Adj_Id) : adj;
                    string origenFisico = AlmacenAdjuntos.RutaFisica(completo?.Adj_Ruta);
                    if (origenFisico == null || !System.IO.File.Exists(origenFisico)) continue;
                    string relativa = "tarea/" + System.Guid.NewGuid().ToString("N") + System.IO.Path.GetExtension(origenFisico).ToLowerInvariant();
                    string destinoFisico = AlmacenAdjuntos.RutaFisica(relativa);
                    System.IO.Directory.CreateDirectory(System.IO.Path.GetDirectoryName(destinoFisico));
                    System.IO.File.Copy(origenFisico, destinoFisico);
                    var ok = await _cuentas.RegistrarAdjuntoAsync("Tarea", destino, completo.Adj_Nombre, relativa, completo.Adj_Tipo, completo.Adj_Tamano);
                    if (ok != null && ok.Ok) copiados++; else System.IO.File.Delete(destinoFisico);
                }
            }
            return Salida(new { success = true, message = copiados == 0 ? "No había archivos para copiar." : "Se copiaron " + copiados + " archivo(s)." });
        }
    }
}
