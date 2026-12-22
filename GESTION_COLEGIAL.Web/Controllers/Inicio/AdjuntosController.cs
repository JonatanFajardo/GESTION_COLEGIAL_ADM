using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Services;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Adjuntos genéricos (pieza compartida; ver docs/correo-y-adjuntos.md). Exige sesión; el permiso depende
    /// del tipo de registro y se decide aquí con <see cref="AlmacenAdjuntos.Permisos"/>:
    /// ver/descargar = permiso de ver el registro; subir/quitar = permiso de editarlo.
    /// </summary>
    [SessionManager]
    public class AdjuntosController : BaseController
    {
        private readonly CuentasService _cuentas = new CuentasService();

        private ActionResult Denegado(string mensaje = "No tiene permiso para esta acción.")
        {
            Response.StatusCode = 403;
            return Json(new { success = false, message = mensaje });
        }

        /// <summary>
        /// Regla por registro además del permiso por pantalla: una tarea solo la ve y toca su docente
        /// (o quien ve todas las tareas). Los demás tipos no tienen regla por registro.
        /// </summary>
        private Task<bool> RegistroPermitido(string entidad, int id) =>
            string.Equals(entidad, "Tarea", StringComparison.OrdinalIgnoreCase)
                ? TareasAcceso.PuedeAsync(HttpContext, id)
                : Task.FromResult(true);

        /// <summary>Lista los adjuntos de un registro.</summary>
        public async Task<ActionResult> ListAsync(string entidad, int id)
        {
            entidad = AlmacenAdjuntos.Normalizar(entidad);
            if (entidad == null) return Denegado("Tipo de registro desconocido.");
            var permisos = AlmacenAdjuntos.Permisos[entidad];
            if (!AlmacenAdjuntos.Puede(HttpContext, permisos.Ver)) return Denegado();
            if (id > 0 && !await RegistroPermitido(entidad, id)) return Denegado();

            var lista = id > 0 ? await _cuentas.ListarAdjuntosAsync(entidad, id) : new();
            return Json(new
            {
                success = true,
                puedeEditar = AlmacenAdjuntos.Puede(HttpContext, permisos.Editar),
                data = (lista ?? new()).Select(a => new
                {
                    a.Adj_Id,
                    a.Adj_Nombre,
                    a.Adj_Tamano,
                    a.Adj_Tipo,
                    Adj_Fecha = a.Adj_Fecha.ToString("dd/MM/yyyy HH:mm"),
                    a.Usu_Nombre,
                    Url = Url.Action("DescargarAsync", "Adjuntos", new { id = a.Adj_Id })
                })
            });
        }

        /// <summary>Sube un archivo (multipart: entidad, id, archivo). Máximo 5 MB; pdf, jpg, png, docx o xlsx.</summary>
        [HttpPost]
        [RequestSizeLimit(AlmacenAdjuntos.MaxBytes + 512 * 1024)]
        public async Task<ActionResult> SubirAsync(string entidad, int id, IFormFile archivo)
        {
            entidad = AlmacenAdjuntos.Normalizar(entidad);
            if (entidad == null) return Denegado("Tipo de registro desconocido.");
            if (!AlmacenAdjuntos.Puede(HttpContext, AlmacenAdjuntos.Permisos[entidad].Editar)) return Denegado();
            if (id <= 0) return Rechazo("Guarde primero el registro y luego adjunte los archivos.");
            if (!await RegistroPermitido(entidad, id)) return Denegado();
            if (archivo == null || archivo.Length == 0) return Rechazo("Elija un archivo.");
            if (archivo.Length > AlmacenAdjuntos.MaxBytes) return Rechazo("El archivo pesa más de 5 MB.");

            string ext = Path.GetExtension(archivo.FileName ?? "").ToLowerInvariant();
            if (!AlmacenAdjuntos.Tipos.TryGetValue(ext, out string mime))
                return Rechazo("Solo se permiten archivos PDF, JPG, PNG, DOCX o XLSX.");

            byte[] inicio = new byte[8];
            using (var lectura = archivo.OpenReadStream())
            {
                int leidos = await lectura.ReadAsync(inicio, 0, inicio.Length);
                if (leidos < 4 || !AlmacenAdjuntos.ContenidoCorresponde(ext, inicio))
                    return Rechazo("El contenido del archivo no coincide con su tipo (" + ext + ").");
            }

            string relativa = entidad.ToLowerInvariant() + "/" + Guid.NewGuid().ToString("N") + ext;
            string fisica = AlmacenAdjuntos.RutaFisica(relativa);
            Directory.CreateDirectory(Path.GetDirectoryName(fisica));
            using (var destino = new FileStream(fisica, FileMode.CreateNew))
            {
                await archivo.CopyToAsync(destino);
            }

            var r = await _cuentas.RegistrarAdjuntoAsync(entidad, id, AlmacenAdjuntos.NombreSeguro(archivo.FileName), relativa, mime, (int)archivo.Length);
            if (r == null || !r.Ok)
            {
                System.IO.File.Delete(fisica);
                return Rechazo("No se pudo guardar el archivo. Intente de nuevo.");
            }
            return Json(new { success = true, adjId = r.AdjId, message = "Archivo adjuntado." });
        }

        /// <summary>Descarga. Siempre como archivo adjunto (nunca se abre dentro de la página).</summary>
        public async Task<ActionResult> DescargarAsync(int id)
        {
            var adj = await _cuentas.BuscarAdjuntoAsync(id);
            if (adj == null) return NotFound();
            // El permiso sale del tipo de registro guardado, no de lo que mande el navegador.
            var permisos = AlmacenAdjuntos.Normalizar(adj.Adj_Entidad) is string e ? AlmacenAdjuntos.Permisos[e] : default;
            if (permisos.Ver == null || !AlmacenAdjuntos.Puede(HttpContext, permisos.Ver)) return Forbid();
            if (!await RegistroPermitido(adj.Adj_Entidad, adj.Adj_EntidadId)) return Forbid();

            string fisica = AlmacenAdjuntos.RutaFisica(adj.Adj_Ruta);
            if (fisica == null || !System.IO.File.Exists(fisica)) return NotFound();
            Response.Headers["X-Content-Type-Options"] = "nosniff";
            return PhysicalFile(fisica, adj.Adj_Tipo ?? "application/octet-stream", adj.Adj_Nombre);
        }

        /// <summary>Quita un adjunto (borrado lógico: el archivo queda en disco).</summary>
        [HttpPost]
        public async Task<ActionResult> QuitarAsync(int id)
        {
            var adj = await _cuentas.BuscarAdjuntoAsync(id);
            if (adj == null) return Rechazo("No se encontró el archivo.");
            var permisos = AlmacenAdjuntos.Normalizar(adj.Adj_Entidad) is string e ? AlmacenAdjuntos.Permisos[e] : default;
            if (permisos.Editar == null || !AlmacenAdjuntos.Puede(HttpContext, permisos.Editar)) return Denegado();
            if (!await RegistroPermitido(adj.Adj_Entidad, adj.Adj_EntidadId)) return Denegado();

            var r = await _cuentas.QuitarAdjuntoAsync(id);
            return r != null && r.Ok ? Json(new { success = true, message = "Archivo quitado." }) : Rechazo("No se pudo quitar el archivo.");
        }

        private ActionResult Rechazo(string mensaje)
        {
            Response.StatusCode = 400;
            return Json(new { success = false, message = mensaje });
        }
    }
}
