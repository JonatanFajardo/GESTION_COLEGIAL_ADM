using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Grupos y actividades (espejo de Skuul "cohorts" y de RosarioSIS "Eligibility"): clubes, equipos,
    /// bandas y comités del año con su responsable, sus miembros y la elegibilidad de cada alumno
    /// (reglas por grupo) para decidir quién puede salir a una actividad.
    /// Permisos:
    ///   "Grupos y actividades"          ver la pantalla. Sin los dos permisos de abajo solo se ven (y se
    ///                                   gestionan) los grupos que dirige el empleado de la sesión.
    ///   "Editar grupos y actividades"   crear, editar, cerrar, borrar y copiar grupos.
    ///   "Gestionar miembros de grupos"  agregar y quitar alumnos de cualquier grupo.
    ///   "Ver grupos restringidos"       leer los grupos reservados (el responsable ve los suyos).
    /// La API recibe el alcance y los permisos, y su procedimiento vuelve a validar todo.
    /// </summary>
    [SessionManager("Grupos y actividades")]
    public class GruposActividadesController : BaseController
    {
        public const string PantallaEditar = "Editar grupos y actividades";
        public const string PantallaMiembros = "Gestionar miembros de grupos";
        public const string PantallaRestringidos = "Ver grupos restringidos";

        private readonly GruposActividadesService _service = new GruposActividadesService();

        private bool EsAdmin() =>
            (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", StringComparison.OrdinalIgnoreCase);

        private bool PuedeEditar() => EsAdmin() || TienePantalla(PantallaEditar);
        private bool PuedeMiembros() => PuedeEditar() || TienePantalla(PantallaMiembros);
        private bool VerRestringidos() => PuedeEditar() || TienePantalla(PantallaRestringidos);

        private int? UsuId() =>
            int.TryParse(Session[SesionUsuario.UserId]?.ToString(), out int v) && v > 0 ? v : (int?)null;

        private int? EmpId() =>
            int.TryParse(Session[SesionUsuario.EmpId]?.ToString(), out int v) && v > 0 ? v : (int?)null;

        private static object Error(string mensaje) => new { success = false, message = mensaje };

        private T Escritor<T>(T model) where T : GrupoEscritorViewModel
        {
            model.UsuId = UsuId();
            model.EmpId = EmpId();
            model.PuedeEditar = PuedeEditar();
            model.PuedeMiembros = PuedeMiembros();
            model.VerRestringidos = VerRestringidos();
            return model;
        }

        private static readonly string[] Tipos = { "club", "deporte", "arte", "comite", "otro" };
        private static readonly string[] Papeles = { "miembro", "capitan", "suplente", "otro" };

        // ───────────────────────────── Pantalla ─────────────────────────────

        public async Task<ActionResult> Index()
        {
            var anios = (await _service.AniosAsync()).Where(a => a.Ani_Estado < 6).ToList();
            var activo = anios.FirstOrDefault(a => a.EsActivo) ?? anios.FirstOrDefault(a => a.Ani_Estado == 3) ?? anios.FirstOrDefault();
            return View(new GruposActividadesIndexViewModel
            {
                PuedeEditar = PuedeEditar(),
                PuedeMiembros = PuedeMiembros(),
                VerRestringidos = VerRestringidos(),
                TieneEmpleado = EmpId().HasValue,
                SoloLosSuyos = !PuedeMiembros(),
                AnioInicial = activo?.Ani_Id ?? 0,
                Anios = anios
            });
        }

        // ───────────────────────────── Lecturas ─────────────────────────────

        [HttpGet]
        public async Task<ActionResult> ListAsync(int aniId, bool soloMios, string tipo)
        {
            if (aniId <= 0) return AjaxResult(new object[0]);
            return AjaxResult(await _service.ListAsync(aniId, soloMios, tipo, EmpId(), PuedeEditar(), PuedeMiembros(), VerRestringidos()));
        }

        /// <summary>El grupo, sus miembros activos y su historial (quienes ya salieron), de una sola vez.</summary>
        [HttpGet]
        public async Task<ActionResult> DetalleAsync(int id)
        {
            var grupo = await _service.FindAsync(id, EmpId(), PuedeEditar(), PuedeMiembros(), VerRestringidos());
            if (grupo == null || grupo.Gru_Id <= 0) return Json(Error("No se encontró el grupo o no tiene permiso para verlo."));
            var miembros = await _service.MiembrosAsync(id, true, EmpId(), PuedeEditar(), PuedeMiembros(), VerRestringidos());
            return Json(new
            {
                success = true,
                grupo,
                miembros = miembros.Where(m => m.Gmi_FechaBaja == null),
                historial = miembros.Where(m => m.Gmi_FechaBaja != null).OrderByDescending(m => m.Gmi_FechaBaja)
            });
        }

        [HttpGet]
        public async Task<ActionResult> BuscarAlumnosAsync(int id, string texto)
        {
            if (id <= 0 || (texto ?? "").Trim().Length < 2) return AjaxResult(new object[0]);
            return AjaxResult(await _service.BuscarAlumnosAsync(id, texto, EmpId(), PuedeEditar(), PuedeMiembros(), VerRestringidos()));
        }

        /// <summary>Empleados para elegir al responsable (solo quien edita grupos).</summary>
        [HttpGet]
        public async Task<ActionResult> EmpleadosAsync()
        {
            if (!PuedeEditar()) return AjaxResult(new object[0]);
            return AjaxResult(await _service.EmpleadosAsync());
        }

        /// <summary>Pestaña "Grupos" de la ficha 360 del alumno.</summary>
        public async Task<ActionResult> TabAsync(int id)
        {
            var grupos = id > 0
                ? await _service.DeAlumnoAsync(id, EmpId(), PuedeEditar(), PuedeMiembros(), VerRestringidos())
                : new List<GrupoDeAlumnoViewModel>();
            return PartialView("_TabGrupos", grupos);
        }

        // ───────────────────────────── Escrituras ─────────────────────────────

        private ActionResult Respuesta(GrupoResultadoViewModel r, string general, string aviso) =>
            r == null || !r.Ok ? Json(Error(r?.Mensaje ?? general)) : Json(new { success = true, id = r.Id, omitidos = r.Omitidos, message = aviso });

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarAsync([FromBody] GrupoGuardarViewModel model)
        {
            if (!PuedeEditar()) return Json(Error("No tiene permiso para crear o editar grupos."));
            if (model == null) return Json(Error("No llegaron datos."));
            if (string.IsNullOrWhiteSpace(model.Gru_Nombre)) return Json(Error("Escriba el nombre del grupo."));
            if (model.Gru_Nombre.Trim().Length > 100) return Json(Error("El nombre admite hasta 100 caracteres."));
            if (!Tipos.Contains(model.Gru_Tipo ?? "")) return Json(Error("Elija el tipo de grupo."));
            if (!(model.Gru_Id > 0) && model.Ani_Id <= 0) return Json(Error("Elija el año lectivo."));
            if ((model.Gru_Descripcion ?? "").Trim().Length > 500) return Json(Error("La descripción admite hasta 500 caracteres."));
            if ((model.Gru_Horario ?? "").Trim().Length > 150) return Json(Error("Los días y la hora admiten hasta 150 caracteres."));
            if ((model.Gru_Lugar ?? "").Trim().Length > 100) return Json(Error("El lugar admite hasta 100 caracteres."));
            if (model.Gru_Cupo.HasValue && model.Gru_Cupo.Value <= 0) return Json(Error("El cupo debe ser mayor que cero (o déjelo vacío si no hay límite)."));
            if (model.Gru_ReglaPromedioMin.HasValue && (model.Gru_ReglaPromedioMin.Value <= 0 || model.Gru_ReglaPromedioMin.Value > 100))
                return Json(Error("El promedio mínimo debe estar entre 1 y 100."));
            return Respuesta(await _service.GuardarAsync(Escritor(model)), "No se pudo guardar el grupo.", "Se guardó el grupo.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> EliminarAsync([FromBody] GrupoEliminarViewModel model)
        {
            if (!PuedeEditar()) return Json(Error("No tiene permiso para borrar grupos."));
            if (model == null || model.Gru_Id <= 0) return Json(Error("No llegó el grupo."));
            return Respuesta(await _service.EliminarAsync(Escritor(model)), "No se pudo borrar el grupo.", "Se borró el grupo.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> CopiarAsync([FromBody] GrupoCopiarViewModel model)
        {
            if (!PuedeEditar()) return Json(Error("No tiene permiso para copiar grupos."));
            if (model == null || model.Ani_Origen <= 0 || model.Ani_Destino <= 0) return Json(Error("Elija el año al que se copian los grupos."));
            if (model.Ani_Origen == model.Ani_Destino) return Json(Error("Elija un año distinto al de origen."));
            return Respuesta(await _service.CopiarAsync(Escritor(model)), "No se pudieron copiar los grupos.", "Se copiaron los grupos.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> AgregarMiembroAsync([FromBody] GrupoMiembroAgregarViewModel model)
        {
            if (model == null || model.Gru_Id <= 0) return Json(Error("No llegó el grupo."));
            if (model.Alu_Id <= 0) return Json(Error("Elija al alumno."));
            if (!Papeles.Contains(model.Gmi_Papel ?? "miembro")) return Json(Error("Elija el papel del alumno."));
            if (model.Gmi_FechaAlta.HasValue && model.Gmi_FechaAlta.Value.Date > HoraHonduras.Ahora.Date)
                return Json(Error("El alumno no puede entrar a un grupo en una fecha que todavía no llega."));
            return Respuesta(await _service.AgregarMiembroAsync(Escritor(model)), "No se pudo agregar al alumno.", "Se agregó al alumno al grupo.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> CambiarPapelAsync([FromBody] GrupoMiembroPapelViewModel model)
        {
            if (model == null || model.Gmi_Id <= 0) return Json(Error("No llegó el miembro."));
            if (!Papeles.Contains(model.Gmi_Papel ?? "")) return Json(Error("Elija el papel del alumno."));
            return Respuesta(await _service.CambiarPapelAsync(Escritor(model)), "No se pudo cambiar el papel.", "Se cambió el papel.");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> QuitarMiembroAsync([FromBody] GrupoMiembroQuitarViewModel model)
        {
            if (model == null || model.Gmi_Id <= 0) return Json(Error("No llegó el miembro."));
            if ((model.Motivo ?? "").Trim().Length > 300) return Json(Error("El motivo admite hasta 300 caracteres."));
            if (model.Gmi_FechaBaja.HasValue && model.Gmi_FechaBaja.Value.Date > HoraHonduras.Ahora.Date)
                return Json(Error("La baja no puede ser en una fecha que todavía no llega."));
            return Respuesta(await _service.QuitarMiembroAsync(Escritor(model)), "No se pudo quitar al alumno.", "El alumno salió del grupo.");
        }
    }
}
