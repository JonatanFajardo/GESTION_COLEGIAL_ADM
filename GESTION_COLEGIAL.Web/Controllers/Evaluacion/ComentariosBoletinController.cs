using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Extensions;
using GESTION_COLEGIAL.UI.Filters;
using Newtonsoft.Json.Linq;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Comentarios del docente en el boletín (espejo de RosarioSIS "Report Card Comments").
    /// Vive dentro de "Notas y boletín" (NotasAdm):
    ///   - Cuaderno: comentario por alumno × materia × parcial (códigos del banco + texto libre).
    ///   - Comentario del guía: comentario general por alumno × parcial (docente guía de la sección).
    ///   - Banco de comentarios: lo ven quienes capturan; lo cambia quien tiene "Editar banco de comentarios".
    /// El boletín (pantalla, ficha del alumno, portal y boletín emitido) muestra lo guardado.
    /// La API y los procedimientos repiten el alcance (docente: solo sus horarios; general: solo el guía)
    /// y el bloqueo por parcial cerrado.
    /// </summary>
    public class ComentariosBoletinController : BaseController
    {
        public const string Captura = "Cuaderno de notas";
        public const string EditarBanco = "Editar banco de comentarios";
        private const string VerBoletin = "Boletín de calificaciones|Constancias y expediente";

        private readonly ComentariosBoletinService _service = new ComentariosBoletinService();
        private readonly CierresParcialService _cierres = new CierresParcialService();

        private bool EsAdmin() => (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", System.StringComparison.OrdinalIgnoreCase);
        private bool PuedeEditarBanco() => EsAdmin() || TienePantalla(EditarBanco);

        private ActionResult Resultado(ComentarioResultadoViewModel r) =>
            Json(new { success = r.Ok, id = r.Id, estado = r.Estado, message = r.Mensaje });

        private static string MensajeCerrado(CierreParcialPeriodoViewModel p) =>
            $"El {p.Parcial?.ToLower()} del {p.Semestre?.ToLower()} de {p.Anio} está cerrado: ya no se pueden escribir ni cambiar comentarios. "
            + "Si hace falta una corrección, pida a Dirección que lo reabra.";

        /// <summary>Respuesta cruda de la API: lista o { Error, Message } con el motivo.</summary>
        private ActionResult ListaCruda(string json)
        {
            JToken token;
            try { token = JToken.Parse(json ?? ""); }
            catch { return Json(new { success = false, message = "No se pudo leer la lista de alumnos." }); }
            if (token is JObject obj)
                return Json(new { success = false, message = (string)obj["Message"] ?? (string)obj["message"] ?? "No se pudo cargar la lista de alumnos." });
            return Content(json, "application/json");
        }

        // ── Banco (lo ven quienes capturan; lo cambia Dirección) ──

        // GET: ComentariosBoletin/BancoAsync -> códigos, categorías, máximo de códigos y si puede editar.
        [SessionManager(Captura + "|" + EditarBanco)]
        public async Task<ActionResult> BancoAsync()
        {
            var editar = PuedeEditarBanco();
            var banco = _service.BancoAsync(false);
            var categorias = _service.CategoriasAsync();
            var config = _service.ConfigAsync();
            await Task.WhenAll(banco, categorias, config);
            return Content(Newtonsoft.Json.JsonConvert.SerializeObject(new
            {
                data = editar ? banco.Result : banco.Result.Where(b => b.Cbo_EsActivo).ToList(),
                categorias = categorias.Result,
                config = config.Result,
                puedeEditar = editar
            }), "application/json");
        }

        [HttpPost]
        [SessionManager(EditarBanco)]
        public async Task<ActionResult> BancoGuardar(int? Cbo_Id, int Cca_Id, string Codigo, string Texto, bool EsActivo = true)
            => Resultado(await _service.BancoGuardarAsync(Cbo_Id, Cca_Id, Codigo, Texto, EsActivo, GetUsuarioId()));

        [HttpPost]
        [SessionManager(EditarBanco)]
        public async Task<ActionResult> BancoEliminar(int Cbo_Id)
            => Resultado(await _service.BancoEliminarAsync(Cbo_Id, GetUsuarioId()));

        [HttpPost]
        [SessionManager(EditarBanco)]
        public async Task<ActionResult> CategoriaGuardar(int? Cca_Id, string Nombre, int Orden = 0)
            => Resultado(await _service.CategoriaGuardarAsync(Cca_Id, Nombre, Orden, GetUsuarioId()));

        [HttpPost]
        [SessionManager(EditarBanco)]
        public async Task<ActionResult> CategoriaEliminar(int Cca_Id)
            => Resultado(await _service.CategoriaEliminarAsync(Cca_Id, GetUsuarioId()));

        [HttpPost]
        [SessionManager(EditarBanco)]
        public async Task<ActionResult> ConfigGuardar(int MaxCodigos)
        {
            if (MaxCodigos < 0 || MaxCodigos > 6)
                return Json(new { success = false, message = "La cantidad debe estar entre 0 y 6." });
            return Resultado(await _service.ConfigGuardarAsync(MaxCodigos, GetUsuarioId()));
        }

        // ── Captura ──

        // GET: ComentariosBoletin/MateriaAsync?Hor_Id=&Par_Id= -> alumnos de la sección con su comentario de la materia.
        [SessionManager(Captura)]
        public async Task<ActionResult> MateriaAsync(int Hor_Id, int Par_Id)
            => ListaCruda(await _service.MateriaRawAsync(Hor_Id, Par_Id, GetUsuarioId()));

        // GET: ComentariosBoletin/SeccionesAsync -> secciones del año en las que escribe el comentario general.
        [SessionManager(Captura)]
        public async Task<ActionResult> SeccionesAsync()
            => AjaxResult(await _service.SeccionesAsync(GetUsuarioId()));

        // GET: ComentariosBoletin/GeneralAsync?Sea_Id=&Sem_Id=&Par_Id= -> alumnos de la sección con su comentario general.
        [SessionManager(Captura)]
        public async Task<ActionResult> GeneralAsync(int Sea_Id, int Sem_Id, int Par_Id)
            => ListaCruda(await _service.GeneralRawAsync(Sea_Id, Sem_Id, Par_Id, GetUsuarioId()));

        // GET: ComentariosBoletin/PeriodoAsync?anio=&semId=&pacId= -> ¿el parcial está cerrado?
        [SessionManager(Captura)]
        public async Task<ActionResult> PeriodoAsync(int anio, int semId, int pacId)
        {
            var p = await _cierres.PeriodoAsync(anio, semId, pacId);
            bool cerrado = p != null && p.EstaCerrado;
            return Json(new { cerrado, mensaje = cerrado ? MensajeCerrado(p) : null });
        }

        /// <summary>
        /// Guarda el comentario de un alumno: con Hor_Id el de la materia; con Sea_Id el general.
        /// Sin códigos ni texto, el comentario se quita.
        /// </summary>
        [HttpPost]
        [SessionManager(Captura)]
        public async Task<ActionResult> Guardar(int Alu_Id, int? Hor_Id, int? Sea_Id, int? Sem_Id, int Par_Id, int Anio, string Codigos, string Texto)
        {
            if ((Hor_Id ?? 0) <= 0 && (Sea_Id ?? 0) <= 0)
                return Json(new { success = false, message = "Falta indicar la materia o la sección del comentario." });
            if ((Texto ?? "").Trim().Length > 250)
                return Json(new { success = false, message = "El texto libre del comentario admite hasta 250 letras." });

            // Parcial cerrado: se rechaza aquí con el motivo (la API y el procedimiento lo vuelven a revisar).
            if (Sem_Id > 0 && Anio > 0)
            {
                var periodo = await _cierres.PeriodoAsync(Anio, Sem_Id.Value, Par_Id);
                if (periodo != null && periodo.EstaCerrado)
                    return Json(new { success = false, cerrado = true, message = MensajeCerrado(periodo) });
            }

            var r = await _service.GuardarAsync(Alu_Id, Hor_Id, Sea_Id, Sem_Id, Par_Id, Codigos ?? "", Texto ?? "", GetUsuarioId());
            bool cerradoApi = !r.Ok && (r.Mensaje ?? "").Contains("está cerrado");
            return Json(new
            {
                success = r.Ok,
                estado = r.Estado,
                cerrado = cerradoApi,
                message = cerradoApi ? "El parcial está cerrado: ya no se pueden escribir ni cambiar comentarios. Si hace falta una corrección, pida a Dirección que lo reabra." : r.Mensaje
            });
        }

        // ── Consulta (boletín y ficha del alumno) ──

        // GET: ComentariosBoletin/AlumnoAsync?Alu_Id=&Anio= -> comentarios del alumno en el año.
        [SessionManager(VerBoletin)]
        public async Task<ActionResult> AlumnoAsync(int Alu_Id, int Anio)
            => AjaxResult(await _service.AlumnoAsync(Alu_Id, Anio));
    }
}
