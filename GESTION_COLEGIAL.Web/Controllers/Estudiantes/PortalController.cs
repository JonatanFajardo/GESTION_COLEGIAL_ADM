using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Models;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Portal de padres (espejo de Skuul "portal"): el encargado ve de cada hijo las notas publicadas,
    /// la asistencia, el estado de cuenta, el calendario y los anuncios, y hace solicitudes al colegio.
    /// Permiso "Portal de padres" (rol Encargado). Qué alumnos puede ver lo decide la API con el usuario
    /// firmado; aquí además se ignora un alumno que no sea hijo de la cuenta.
    /// </summary>
    [SessionManager("Portal de padres")]
    public class PortalController : BaseController
    {
        private readonly PortalPadresService _service = new PortalPadresService();
        private readonly PreferenciasAvisosService _avisos = new PreferenciasAvisosService();
        private readonly DocumentosEmitidosService _documentos = new DocumentosEmitidosService();
        private readonly EncuestasService _encuestas = new EncuestasService();
        private readonly EstudiantesApiService _api = new EstudiantesApiService();

        private int UsuId() => int.TryParse(Session[SesionUsuario.UserId]?.ToString(), out int v) && v > 0 ? v : 0;

        /// <summary>Encargado, hijos y el hijo elegido (el primero si no se pidió uno válido).</summary>
        private async Task<PortalPaginaViewModel> Pagina(string seccion, int? alumno)
        {
            int usuId = UsuId();
            var modelo = new PortalPaginaViewModel
            {
                Seccion = seccion,
                Encargado = await _service.EncargadoAsync(usuId),
                Hijos = await _service.HijosAsync(usuId),
                Aviso = TempData["PortalAviso"] as string,
                Error = TempData["PortalError"] as string
            };
            modelo.Hijo = alumno.HasValue ? modelo.Hijos.FirstOrDefault(h => h.Alu_Id == alumno.Value) : null;
            if (alumno.HasValue && modelo.Hijo == null && modelo.Hijos.Count > 0)
            {
                modelo.Error = "Ese alumno no está ligado a su cuenta.";
            }
            modelo.Hijo ??= modelo.Hijos.FirstOrDefault();
            return modelo;
        }

        public async Task<IActionResult> Index(int? alumno)
        {
            var modelo = await Pagina("inicio", alumno);
            // Lo urgente llega siempre; el resto según lo que la familia eligió en "Mis avisos"
            var todos = await _service.AnunciosAsync(UsuId(), true);
            modelo.AvisosOcultos = todos.Count(a => a.Silenciado);
            modelo.Anuncios = todos.Where(a => !a.Silenciado).Take(3).ToList();
            // Encuestas abiertas que faltan por responder (sin las de un tipo de aviso que la familia silenció)
            ViewData["EncuestasPendientes"] = (await _encuestas.PortalListaAsync(UsuId(), null, false))
                .Where(e => e.Abierta && e.Pendientes > 0).ToList();
            return View("Index", modelo);
        }

        public async Task<IActionResult> Notas(int? alumno)
        {
            var modelo = await Pagina("notas", alumno);
            if (modelo.Hijo != null)
                modelo.Notas = await _service.NotasAsync(UsuId(), modelo.Hijo.Alu_Id, modelo.Hijo.Anio);
            if (modelo.Hijo != null)
                ViewData["PortalComentarios"] = await new ComentariosBoletinService().PortalAsync(UsuId(), modelo.Hijo.Alu_Id, modelo.Hijo.Anio);
            return View("Index", modelo);
        }

        public async Task<IActionResult> Asistencia(int? alumno)
        {
            var modelo = await Pagina("asistencia", alumno);
            if (modelo.Hijo != null)
                modelo.Asistencia = await _service.AsistenciaAsync(UsuId(), modelo.Hijo.Alu_Id, null);
            return View("Index", modelo);
        }

        public async Task<IActionResult> Horario(int? alumno, int? dia)
        {
            var modelo = await Pagina("horario", alumno);
            int hoy = (int)DateTime.Today.DayOfWeek; // 0 = domingo
            modelo.Dia = dia is >= 1 and <= 7 ? dia.Value : (hoy is >= 1 and <= 5 ? hoy : 1);
            if (modelo.Hijo != null)
                modelo.Horario = await _service.HorarioAsync(UsuId(), modelo.Hijo.Alu_Id);
            return View("Index", modelo);
        }

        public async Task<IActionResult> Cuenta(int? alumno)
        {
            var modelo = await Pagina("cuenta", alumno);
            if (modelo.Hijo != null)
                modelo.Cargos = await _service.CuentaAsync(UsuId(), modelo.Hijo.Alu_Id, null);
            return View("Index", modelo);
        }

        /// <summary>Biblioteca: libros que tiene el hijo, fechas de devolución, atrasos y reservas.</summary>
        public async Task<IActionResult> Biblioteca(int? alumno)
        {
            var modelo = await Pagina("biblioteca", alumno);
            ViewData["Biblioteca"] = modelo.Hijo == null ? new List<BibliotecaMovimientoViewModel>()
                : await new BibliotecaService().PortalAsync(UsuId(), modelo.Hijo.Alu_Id);
            return View("Index", modelo);
        }

        public async Task<IActionResult> Calendario(int? alumno, string mes)
        {
            var modelo = await Pagina("calendario", alumno);
            var hoy = DateTime.Today;
            modelo.Mes = DateTime.TryParseExact(mes ?? "", "yyyy-MM", null, System.Globalization.DateTimeStyles.None, out var m)
                ? m : new DateTime(hoy.Year, hoy.Month, 1);
            if (modelo.Hijo != null)
                modelo.Eventos = await _service.CalendarioAsync(UsuId(), modelo.Hijo.Alu_Id, modelo.Mes, modelo.Mes.AddMonths(1).AddDays(-1));
            return View("Index", modelo);
        }

        public async Task<IActionResult> Actividades(int? alumno)
        {
            var modelo = await Pagina("actividades", alumno);
            if (modelo.Hijo != null)
                modelo.Actividades = await new GruposActividadesService().PortalAsync(UsuId(), modelo.Hijo.Alu_Id);
            return View("Index", modelo);
        }

        /// <summary>Temario: lo que cada materia del hijo enseña por semana y cuánto avanzó su sección (script 106).</summary>
        public async Task<IActionResult> Temario(int? alumno)
        {
            var modelo = await Pagina("temario", alumno);
            ViewData["PortalTemario"] = modelo.Hijo == null ? new List<TemarioPortalFilaViewModel>()
                : await new TemariosService().PortalAsync(UsuId(), modelo.Hijo.Alu_Id);
            return View("Index", modelo);
        }

        /// <summary>Avance de graduación del hijo (requisitos de su carrera, script 096).</summary>
        public async Task<IActionResult> Graduacion(int? alumno)
        {
            var modelo = await Pagina("graduacion", alumno);
            if (modelo.Hijo != null)
                ViewData["PortalGraduacion"] = await new RequisitosGraduacionService().PortalAsync(UsuId(), modelo.Hijo.Alu_Id);
            return View("Index", modelo);
        }

        /// <summary>
        /// Documentos ya emitidos del hijo (constancia de estudio, boletín, expediente). La API solo los
        /// entrega si el alumno es hijo de la cuenta y el colegio los deja ver a las familias.
        /// </summary>
        public async Task<IActionResult> Documentos(int? alumno)
        {
            var modelo = await Pagina("documentos", alumno);
            ViewData["PortalDocumentos"] = modelo.Hijo == null ? new List<DocumentoEmitidoViewModel>()
                : await _documentos.PortalListAsync(UsuId(), modelo.Hijo.Alu_Id);
            return View("Index", modelo);
        }

        /// <summary>Un documento emitido, en la misma hoja de Constancias, listo para imprimir.</summary>
        public async Task<IActionResult> Documento(int id)
        {
            var doc = await _documentos.PortalFindAsync(UsuId(), id);
            if (doc == null)
            {
                TempData["PortalError"] = "No encontramos ese documento entre los de sus hijos.";
                return RedirectToAction("Documentos");
            }
            var impreso = DocumentoImpreso.DesdeEmitido(doc, RutasApp.MapPath("~/App_Data/instituto-config.json"));

            // Si el colegio emitió una revisión más nueva, se avisa y se enlaza.
            int? ultimaId = null;
            if (!doc.Doc_EsUltima)
            {
                var lista = await _documentos.PortalListAsync(UsuId(), doc.Alu_Id);
                ultimaId = lista.FirstOrDefault(d => d.Doc_EsUltima && d.Doc_Tipo == doc.Doc_Tipo
                    && (d.Ani_Id ?? 0) == (doc.Ani_Id ?? 0) && (d.Pac_Id ?? 0) == (doc.Pac_Id ?? 0))?.Doc_Id;
            }
            ViewData["AluId"] = doc.Alu_Id;
            ViewData["UltimaId"] = ultimaId;
            ViewBag.Saludo = (await _service.EncargadoAsync(UsuId()))?.Enc_PrimerNombre;
            return View("Documento", impreso);
        }

        /// <summary>Encuestas del colegio para esta familia: responder (o cambiar la respuesta mientras esté abierta) y ver resultados si se permite.</summary>
        public async Task<IActionResult> Encuestas(int? alumno)
        {
            var modelo = await Pagina("encuestas", alumno);
            var lista = new List<PortalEncuestaCompletaViewModel>();
            if (modelo.Hijo != null)
            {
                foreach (var e in await _encuestas.PortalListaAsync(UsuId(), modelo.Hijo.Alu_Id, true))
                {
                    var filas = await _encuestas.PortalDetalleAsync(UsuId(), e.Enq_Id, modelo.Hijo.Alu_Id);
                    lista.Add(EncuestasService.Armar(e, filas, e.Enq_PorHijo ? modelo.Hijo.Alu_Id : 0, e.Enq_PorHijo ? modelo.Hijo.Alu_Nombre : null));
                }
            }
            ViewData["Encuestas"] = lista;
            return View("Index", modelo);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> ResponderEncuesta(int enqId, int? alumno)
        {
            var model = new EncuestaResponderViewModel { Usuario = UsuId(), Enq_Id = enqId, Alu_Id = alumno };
            foreach (var clave in Request.Form.Keys.Where(k => k.StartsWith("q_")))
            {
                if (!int.TryParse(clave.Substring(2), out int pregunta)) continue;
                foreach (var valor in Request.Form[clave])
                    if (int.TryParse(valor, out int opcion))
                        model.Respuestas.Add(new EncuestaRespuestaItemViewModel { Pregunta = pregunta, Opcion = opcion });
            }
            var r = await _encuestas.PortalResponderAsync(model);
            if (r.Ok)
                TempData["PortalAviso"] = "Listo, el colegio recibió su respuesta. Puede cambiarla mientras la encuesta siga abierta.";
            else
                TempData["PortalError"] = r.Mensaje ?? "No se pudo guardar su respuesta.";
            return RedirectToAction("Encuestas", new { alumno });
        }

        public async Task<IActionResult> Anuncios(int? alumno, bool todos = false)
        {
            var modelo = await Pagina("anuncios", alumno);
            var lista = await _service.AnunciosAsync(UsuId(), true);
            modelo.AvisosOcultos = lista.Count(a => a.Silenciado);
            modelo.VerTodos = todos;
            modelo.Anuncios = todos ? lista : lista.Where(a => !a.Silenciado).ToList();
            ViewData["AnunciosAdjuntos"] = await _api.ListaAsync($"PortalFamilia/AnunciosAdjuntosAsync?usuId={UsuId()}");
            return View("Index", modelo);
        }

        /// <summary>Mensajes del colegio sobre el hijo, en hilos; con ?hilo=ID se abre la conversación para leer y responder.</summary>
        public async Task<IActionResult> Mensajes(int? alumno, int? hilo)
        {
            var modelo = await Pagina("mensajes", alumno);
            if (modelo.Hijo != null)
            {
                ViewData["Hilos"] = await _api.ListaAsync($"PortalFamilia/MensajesAsync?usuId={UsuId()}&aluId={modelo.Hijo.Alu_Id}");
                if (hilo.HasValue)
                {
                    var msgs = await _api.ListaAsync($"PortalFamilia/MensajeHiloAsync?usuId={UsuId()}&msgId={hilo.Value}");
                    // Solo conversaciones del hijo elegido.
                    if (msgs.Count > 0 && EstudiantesApiService.Entero(msgs[0], "Alu_Id") == modelo.Hijo.Alu_Id)
                    {
                        ViewData["Hilo"] = msgs;
                        ViewData["HiloAdjuntos"] = await _api.ListaAsync($"PortalFamilia/MensajeAdjuntosAsync?usuId={UsuId()}&msgId={hilo.Value}");
                    }
                    else modelo.Error = "No encontramos esa conversación entre las de su hijo.";
                }
            }
            return View("Index", modelo);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        [RequestSizeLimit(GESTION_COLEGIAL.UI.Services.AlmacenAdjuntos.MaxBytes * 5 + 1024 * 1024)]
        public async Task<IActionResult> ResponderMensaje(int msgId, int? alumno, string contenido, List<IFormFile> archivos)
        {
            var r = await _api.PostAsync("PortalFamilia/MensajeResponderAsync", new { Msg_Id = msgId, Contenido = contenido, Usuario = UsuId() });
            if (r.Error)
            {
                TempData["PortalError"] = string.IsNullOrWhiteSpace(r.Mensaje) ? "No se pudo enviar su respuesta." : r.Mensaje;
                return RedirectToAction("Mensajes", new { alumno, hilo = msgId });
            }
            // La API ya comprobó que el hilo es de esta familia; los archivos se cuelgan de la respuesta nueva.
            var fallos = new List<string>();
            if (int.TryParse(r.Mensaje, out int nuevoId) && nuevoId > 0)
                foreach (var f in (archivos ?? new List<IFormFile>()).Where(a => a != null && a.Length > 0).Take(5))
                {
                    var error = await GuardarAdjuntoAsync(nuevoId, f);
                    if (error != null) fallos.Add(Path.GetFileName(f.FileName) + ": " + error);
                }
            TempData["PortalAviso"] = "Su respuesta fue enviada al colegio." + (fallos.Count > 0 ? " Algunos archivos no se pudieron adjuntar (" + string.Join("; ", fallos) + ")." : "");
            return RedirectToAction("Mensajes", new { alumno, hilo = msgId });
        }

        /// <summary>Guarda un archivo de la familia como adjunto de su respuesta (mismas reglas que el lado del colegio). Devuelve el error o null.</summary>
        private async Task<string> GuardarAdjuntoAsync(int msgId, IFormFile archivo)
        {
            if (archivo.Length > GESTION_COLEGIAL.UI.Services.AlmacenAdjuntos.MaxBytes) return "pesa más de 5 MB";
            string ext = Path.GetExtension(archivo.FileName ?? "").ToLowerInvariant();
            if (!GESTION_COLEGIAL.UI.Services.AlmacenAdjuntos.Tipos.TryGetValue(ext, out string mime)) return "solo PDF, JPG, PNG, DOCX o XLSX";
            byte[] inicio = new byte[8];
            using (var lectura = archivo.OpenReadStream())
            {
                int leidos = await lectura.ReadAsync(inicio, 0, inicio.Length);
                if (leidos < 4 || !GESTION_COLEGIAL.UI.Services.AlmacenAdjuntos.ContenidoCorresponde(ext, inicio)) return "el contenido no coincide con su tipo";
            }
            string relativa = "mensaje/" + Guid.NewGuid().ToString("N") + ext;
            string fisica = GESTION_COLEGIAL.UI.Services.AlmacenAdjuntos.RutaFisica(relativa);
            Directory.CreateDirectory(Path.GetDirectoryName(fisica));
            using (var destino = new FileStream(fisica, FileMode.CreateNew)) { await archivo.CopyToAsync(destino); }
            var ok = await new CuentasService().RegistrarAdjuntoAsync("Mensaje", msgId, GESTION_COLEGIAL.UI.Services.AlmacenAdjuntos.NombreSeguro(archivo.FileName), relativa, mime, (int)archivo.Length);
            if (ok == null || !ok.Ok) { System.IO.File.Delete(fisica); return "no se pudo guardar"; }
            return null;
        }

        /// <summary>Descarga un adjunto de un anuncio o mensaje; la API solo lo entrega si esta familia puede verlo.</summary>
        public async Task<IActionResult> Adjunto(int id)
        {
            var fila = await _api.UnoAsync($"PortalFamilia/AdjuntoAsync?usuId={UsuId()}&adjId={id}");
            if (fila == null) return NotFound();
            string fisica = GESTION_COLEGIAL.UI.Services.AlmacenAdjuntos.RutaFisica(EstudiantesApiService.Texto(fila, "Adj_Ruta"));
            if (fisica == null || !System.IO.File.Exists(fisica)) return NotFound();
            Response.Headers["X-Content-Type-Options"] = "nosniff";
            return PhysicalFile(fisica, EstudiantesApiService.Texto(fila, "Adj_Tipo") ?? "application/octet-stream", EstudiantesApiService.Texto(fila, "Adj_Nombre"));
        }

        /// <summary>Mis avisos: qué tipos de aviso quiere ver esta familia (el resto se oculta; lo urgente llega siempre).</summary>
        public async Task<IActionResult> Avisos(int? alumno)
        {
            var modelo = await Pagina("avisos", alumno);
            modelo.Preferencias = await _avisos.ListAsync(UsuId());
            return View("Index", modelo);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> GuardarAvisos(string[] recibir, int? alumno)
        {
            var r = await _avisos.GuardarDesdeFormularioAsync(UsuId(), recibir);
            if (r.Ok)
                TempData["PortalAviso"] = "Listo, guardamos sus preferencias de avisos.";
            else
                TempData["PortalError"] = r.Mensaje ?? "No se pudieron guardar sus preferencias.";
            return RedirectToAction("Avisos", new { alumno });
        }

        public async Task<IActionResult> Solicitudes(int? alumno, string tipo, DateTime? fecha)
        {
            var modelo = await Pagina("solicitudes", alumno);
            if (modelo.Hijo != null)
            {
                modelo.Solicitudes = await _service.SolicitudesAsync(UsuId(), modelo.Hijo.Alu_Id);
                modelo.Nueva = new PortalSolicitudCrearViewModel
                {
                    Alu_Id = modelo.Hijo.Alu_Id,
                    Tipo = PortalTextos.Tipos.Contains(tipo) ? tipo : null,
                    FechaFalta = fecha,
                    Asunto = tipo == "justificar" && fecha.HasValue ? $"Justificar la falta del {fecha.Value:dd/MM/yyyy}" : null
                };
            }
            return View("Index", modelo);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Solicitar(PortalSolicitudCrearViewModel model)
        {
            model.Usuario = UsuId();
            var r = await _service.SolicitudCrearAsync(model);
            if (r.Ok)
                TempData["PortalAviso"] = "Su solicitud se envió al colegio. Aquí verá la respuesta.";
            else
                TempData["PortalError"] = r.Mensaje ?? "No se pudo enviar la solicitud.";
            return RedirectToAction("Solicitudes", new { alumno = model.Alu_Id });
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Retirar(int id, int? alumno)
        {
            var r = await _service.SolicitudRetirarAsync(new PortalSolicitudRetirarViewModel { Usuario = UsuId(), Sol_Id = id });
            if (r.Ok)
                TempData["PortalAviso"] = "La solicitud quedó retirada.";
            else
                TempData["PortalError"] = r.Mensaje ?? "No se pudo retirar la solicitud.";
            return RedirectToAction("Solicitudes", new { alumno });
        }
    }
}
