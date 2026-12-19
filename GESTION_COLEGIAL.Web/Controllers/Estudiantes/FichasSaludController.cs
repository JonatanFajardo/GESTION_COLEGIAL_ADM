using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Models;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Ficha de salud del alumno (espejo de Skuul "health records"): directorio con contadores y filtros,
    /// la ficha de un alumno (bloque de emergencia, formulario, historial, impresión) y la pestaña "Salud"
    /// de la ficha 360. Permisos: "Fichas de salud" (ver) y "Editar ficha de salud" (crear y cambiar).
    /// La alerta del pase de lista vive en AsistenciaAdmController (permiso "Pase de lista").
    /// </summary>
    [SessionManager("Fichas de salud")]
    public class FichasSaludController : BaseController
    {
        private const string PantallaEditar = "Editar ficha de salud";
        private readonly FichasSaludService _service = new FichasSaludService();
        private readonly EstudiantesApiService _api = new EstudiantesApiService();

        private bool EsAdmin() =>
            (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", StringComparison.OrdinalIgnoreCase);

        private bool PuedeEditar() => EsAdmin() || TienePantalla(PantallaEditar);

        private static string TextoAviso(string aviso) => aviso switch
        {
            "creada" => "Se creó la ficha de salud.",
            "editada" => "Se guardaron los cambios de la ficha.",
            "sin_cambios" => "No había cambios que guardar.",
            _ => null
        };

        // ───────────────────────────── Directorio ─────────────────────────────

        public ActionResult Index()
        {
            ViewBag.PuedeEditar = PuedeEditar();
            return View();
        }

        /// <summary>Todos los alumnos activos con su ficha; la pantalla filtra y cuenta en el navegador.</summary>
        public async Task<ActionResult> DirectorioAsync()
        {
            try
            {
                return AjaxResult(await _service.DirectorioAsync());
            }
            catch
            {
                return AjaxResult(new List<FichaSaludDirectorioViewModel>());
            }
        }

        // ───────────────────────────── Ficha del alumno ─────────────────────────────

        private async Task<FichaSaludEmergenciaViewModel> Emergencia(int aluId)
        {
            try { return await _service.EmergenciaAsync(aluId); }
            catch { return null; }
        }

        /// <summary>/FichasSalud/Ficha/5</summary>
        public async Task<ActionResult> Ficha(int id, string aviso = null)
        {
            var emergencia = await Emergencia(id);
            if (emergencia == null) return RedirectToAction("Index");

            List<FichaSaludBitacoraViewModel> historial;
            try { historial = await _service.BitacoraAsync(id); }
            catch { historial = new List<FichaSaludBitacoraViewModel>(); }

            ViewData["AluId"] = id;
            ViewData["Atendio"] = Session[SesionUsuario.Username] as string ?? "";
            ViewData["Ahora"] = HoraHonduras.Ahora;
            return View(new FichaSaludPaginaViewModel
            {
                Emergencia = emergencia,
                Historial = historial,
                PuedeEditar = PuedeEditar(),
                Aviso = TextoAviso(aviso)
            });
        }

        /// <summary>Hoja tamaño carta para imprimir (excursiones): /FichasSalud/Imprimir/5</summary>
        public async Task<ActionResult> Imprimir(int id)
        {
            var emergencia = await Emergencia(id);
            if (emergencia == null) return RedirectToAction("Index");
            try
            {
                var inst = new InstitutoConfigService().Load(RutasApp.MapPath("~/App_Data/instituto-config.json"));
                ViewBag.Institucion = inst?.Nombre;
                ViewBag.Direccion = inst?.Direccion;
            }
            catch { /* sin membrete: la hoja sigue sirviendo */ }
            ViewBag.Impreso = HoraHonduras.Ahora;
            return View(emergencia);
        }

        /// <summary>Pestaña "Salud" de la ficha 360 del alumno: solo el resumen de emergencia.</summary>
        public async Task<ActionResult> TabAsync(int id)
        {
            return PartialView("_TabSalud", await Emergencia(id));
        }

        // ───────────────────────────── Vacunas, enfermería y medicación (script 126) ─────────────────────────────

        private static readonly string[] Tipos = { "vacunas", "enfermeria", "medicacion" };

        /// <summary>Campos que cada tipo de registro acepta del navegador (el resto se ignora).</summary>
        private static readonly System.Collections.Generic.Dictionary<string, string[]> Campos = new()
        {
            ["vacunas"] = new[] { "Svc_Id", "Svc_Vacuna", "Svc_Dosis", "Svc_Fecha", "Svc_Lote", "Svc_Notas" },
            ["enfermeria"] = new[] { "Sen_Id", "Sen_FechaHora", "Sen_Motivo", "Sen_Atencion", "Sen_AvisoEncargado", "Sen_AvisoDetalle", "Sen_Atendio" },
            ["medicacion"] = new[] { "Smd_Id", "Smd_Medicamento", "Smd_Dosis", "Smd_Horario", "Smd_Desde", "Smd_Hasta", "Smd_AutorizadoPor", "Smd_Notas" }
        };

        private static string Accion(string tipo) => tipo switch { "vacunas" => "Vacuna", "enfermeria" => "Visita", _ => "Medicacion" };

        /// <summary>Lista de vacunas, visitas o medicación de un alumno.</summary>
        public async Task<ActionResult> RegistrosAsync(int id, string tipo)
        {
            if (Array.IndexOf(Tipos, tipo) < 0) return Json(new { success = false, message = "Tipo desconocido." });
            string ruta = tipo switch { "vacunas" => "VacunasAsync", "enfermeria" => "EnfermeriaAsync", _ => "MedicacionAsync" };
            return Json(new { success = true, data = await _api.ListaAsync("SaludAlumno/" + ruta + "?aluId=" + id) });
        }

        public class RegistroSaludModelo { public string Tipo { get; set; } public int AluId { get; set; } public JObject Datos { get; set; } }
        public class QuitarRegistroModelo { public string Tipo { get; set; } public int Id { get; set; } public int AluId { get; set; } }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarRegistroAsync([FromBody] RegistroSaludModelo m)
        {
            if (!PuedeEditar()) return Json(new { success = false, message = "No tiene permiso para editar fichas de salud." });
            if (m == null || m.AluId <= 0 || m.Datos == null || !Campos.ContainsKey(m.Tipo ?? "")) return Json(new { success = false, message = "No llegaron datos." });

            var cuerpo = new JObject { ["Alu_Id"] = m.AluId, ["Usuario"] = GetUsuarioId() };
            foreach (var campo in Campos[m.Tipo])
                if (m.Datos.TryGetValue(campo, out var valor)) cuerpo[campo] = valor;

            var r = await _api.PostAsync("SaludAlumno/Guardar" + Accion(m.Tipo) + "Async", cuerpo);
            return r.Error
                ? Json(new { success = false, message = string.IsNullOrWhiteSpace(r.Mensaje) ? "No se pudo guardar el registro." : r.Mensaje })
                : Json(new { success = true, message = "Registro guardado." });
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> QuitarRegistroAsync([FromBody] QuitarRegistroModelo m)
        {
            if (!PuedeEditar()) return Json(new { success = false, message = "No tiene permiso para editar fichas de salud." });
            if (m == null || m.Id <= 0 || m.AluId <= 0 || !Campos.ContainsKey(m.Tipo ?? "")) return Json(new { success = false, message = "No llegaron datos." });

            var r = await _api.PostAsync("SaludAlumno/Quitar" + Accion(m.Tipo) + "Async", new { m.Id, Alu_Id = m.AluId, Usuario = GetUsuarioId() });
            return r.Error
                ? Json(new { success = false, message = string.IsNullOrWhiteSpace(r.Mensaje) ? "No se pudo quitar el registro." : r.Mensaje })
                : Json(new { success = true, message = "Registro quitado." });
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> GuardarAsync([FromBody] FichaSaludGuardarViewModel model)
        {
            if (!PuedeEditar()) return Json(new { success = false, message = "No tiene permiso para editar fichas de salud." });
            if (model == null || model.Alu_Id <= 0) return Json(new { success = false, message = "No llegaron datos." });

            // Mismas reglas que la API; el campo con problema vuelve para marcarlo en el formulario.
            if (!string.IsNullOrWhiteSpace(model.Fsa_TipoSangre) && Array.IndexOf(FormatoSalud.TiposSangre, model.Fsa_TipoSangre.Trim().ToUpperInvariant()) < 0)
                return Json(new { success = false, field = "TipoSangre", message = "Elija un tipo de sangre de la lista." });
            if (model.Fsa_TieneAlerta && string.IsNullOrWhiteSpace(model.Fsa_Alerta))
                return Json(new { success = false, field = "Alerta", message = "Escriba la alerta que verá el docente." });
            if ((model.Fsa_Alerta ?? "").Trim().Length > 150)
                return Json(new { success = false, field = "Alerta", message = "La alerta admite hasta 150 caracteres." });
            if (!FormatoSalud.EsTelefono(model.Fsa_MedicoTelefono))
                return Json(new { success = false, field = "MedicoTelefono", message = "Escriba 8 dígitos (ej. 9999-9999)." });
            if (!FormatoSalud.EsTelefono(model.Fsa_ContactoEmergenciaTelefono))
                return Json(new { success = false, field = "ContactoEmergenciaTelefono", message = "Escriba 8 dígitos (ej. 9999-9999)." });
            bool hayNombre = !string.IsNullOrWhiteSpace(model.Fsa_ContactoEmergenciaNombre);
            bool hayTelefono = !string.IsNullOrWhiteSpace(model.Fsa_ContactoEmergenciaTelefono);
            if (!hayTelefono && (hayNombre || !string.IsNullOrWhiteSpace(model.Fsa_ContactoEmergenciaParentesco)))
                return Json(new { success = false, field = "ContactoEmergenciaTelefono", message = "Escriba el teléfono del contacto adicional." });
            if (!hayNombre && hayTelefono)
                return Json(new { success = false, field = "ContactoEmergenciaNombre", message = "Escriba el nombre del contacto adicional." });

            model.Usuario = GetUsuarioId();
            FichaSaludResultadoViewModel r = await _service.GuardarAsync(model);
            if (r == null || !r.Ok)
                return Json(new { success = false, message = r?.Mensaje ?? "No se pudo guardar la ficha de salud." });

            return Json(new
            {
                success = true,
                accion = r.Accion,
                message = TextoAviso(r.Accion),
                redirect = Url.Action("Ficha", new { id = model.Alu_Id, aviso = r.Accion })
            });
        }
    }
}
