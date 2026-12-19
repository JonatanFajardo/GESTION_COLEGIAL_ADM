using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Extensions;
using GESTION_COLEGIAL.UI.Filters;
using GESTION_COLEGIAL.UI.Helpers;
using GESTION_COLEGIAL.UI.Services;
using System.Net;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    [SessionManager("Listado de usuarios")]
    public class UsuariosController : BaseController
    {
        private readonly UsuariosService usuariosService = new UsuariosService();
        private readonly CuentasService _cuentas = new CuentasService();
        private readonly EmpleadosService _empleados = new EmpleadosService();
        private readonly ServicioCorreo _correo;

        public UsuariosController(ServicioCorreo correo) { _correo = correo; }

        private bool Puede(string pantalla) => AlmacenAdjuntos.Puede(HttpContext, pantalla);

        private ActionResult Sin() { Response.StatusCode = 403; return Json(new { success = false, message = "No tiene permiso para esta acción." }); }

        /// <summary>Buscador de empleado del formulario: por nombre, código o identidad (máximo 15 resultados).</summary>
        public async Task<ActionResult> EmpleadosBuscarAsync(string q)
        {
            q = (q ?? "").Trim();
            if (q.Length < 2) return Json(new { data = new object[0] });
            var todos = await _empleados.ListAsync() ?? new List<EmpleadoViewModel>();
            var hallados = todos.Where(e =>
                    ((e.Per_PrimerNombre + " " + e.Per_ApellidoPaterno).IndexOf(q, StringComparison.OrdinalIgnoreCase) >= 0)
                    || (e.Emp_Codigo ?? "").IndexOf(q, StringComparison.OrdinalIgnoreCase) >= 0
                    || (e.Per_CorreoElectronico ?? "").IndexOf(q, StringComparison.OrdinalIgnoreCase) >= 0)
                .Take(15)
                .Select(e => new { e.Emp_Id, Nombre = (e.Per_PrimerNombre + " " + e.Per_ApellidoPaterno).Trim(), Codigo = e.Emp_Codigo, Correo = e.Per_CorreoElectronico });
            return Json(new { data = hallados });
        }

        /// <summary>Nombre del empleado ligado a un usuario (para mostrarlo al editar).</summary>
        public async Task<ActionResult> EmpleadoNombreAsync(int id)
        {
            if (id <= 0) return Json(new { data = (object)null });
            var todos = await _empleados.ListAsync() ?? new List<EmpleadoViewModel>();
            var e = todos.FirstOrDefault(x => x.Emp_Id == id);
            return Json(new { data = e == null ? null : new { e.Emp_Id, Nombre = (e.Per_PrimerNombre + " " + e.Per_ApellidoPaterno).Trim(), Codigo = e.Emp_Codigo } });
        }

        /// <summary>Bloquea o desbloquea una cuenta. Bloquear cierra sus sesiones y le impide entrar.</summary>
        [HttpPost]
        public async Task<ActionResult> BloquearAsync(int id, bool bloquear)
        {
            if (!Puede("Editar usuarios")) return Sin();
            var r = await _cuentas.BloquearAsync(id, bloquear, AccountController.IpCliente(HttpContext));
            ValidadorSesion.Olvidar(id);
            return Json(new { success = r != null && r.Ok, message = r?.Mensaje ?? "No se pudo cambiar el estado del usuario." });
        }

        /// <summary>
        /// Restablecer contraseña: crea un enlace de un solo uso (24 h) y lo manda al correo del empleado.
        /// Si la persona no tiene correo, el enlace se le muestra al administrador para que se lo entregue.
        /// </summary>
        [HttpPost]
        public async Task<ActionResult> RestablecerAsync(int id)
        {
            if (!Puede("Editar usuarios")) return Sin();
            var r = await _cuentas.EnlaceDeUsuarioAsync(id);
            if (r == null || !r.Ok) return Json(new { success = false, message = r?.Mensaje ?? "No se pudo crear el enlace." });

            string enlace = Url.Action("Restablecer", "Account", new { token = r.Token }, Request.Scheme);
            if (string.IsNullOrWhiteSpace(r.Correo))
                return Json(new { success = true, enlace, message = "Esta persona no tiene correo registrado. Entréguele este enlace (sirve una vez y vence en 24 horas)." });

            string html = $"<p>Hola {WebUtility.HtmlEncode(r.Nombre)},</p><p>El administrador restableció su acceso. Use el botón para elegir una contraseña nueva. El enlace sirve <strong>una sola vez</strong> y vence en 24 horas.</p>"
                + PlantillaCorreo.Boton(enlace, "Elegir contraseña nueva");
            var c = await _correo.EnviarAsync(r.Correo, "Restablecer su contraseña", html, "Restablecer contraseña", GetUsuarioId(), sensible: true);
            string msg = c.Enviado ? "Enviamos el enlace a " + r.Correo + "."
                : c.EnPrueba ? "Correo guardado en la Bandeja de correos (modo prueba: no hay servidor de correo configurado)."
                : "No se pudo enviar el correo: " + c.Error;
            return Json(new { success = c.Enviado || c.EnPrueba, message = msg });
        }

        /// <summary>Invita a un empleado a crear su cuenta: le llega un enlace (72 h) para elegir usuario y contraseña.</summary>
        [HttpPost]
        public async Task<ActionResult> InvitarAsync(int empId, int rolId)
        {
            if (!Puede("Crear usuarios")) return Sin();
            if (empId <= 0 || rolId <= 0) return Json(new { success = false, message = "Elija el empleado y el rol." });
            var r = await _cuentas.InvitarAsync(empId, rolId);
            if (r == null || !r.Ok) return Json(new { success = false, message = r?.Mensaje ?? "No se pudo crear la invitación." });

            string enlace = Url.Action("Activar", "Account", new { token = r.Token }, Request.Scheme);
            string html = $"<p>Hola {WebUtility.HtmlEncode(r.Nombre)},</p><p>Lo invitamos a crear su cuenta en el sistema. Use el botón para elegir su usuario y contraseña. La invitación sirve <strong>una sola vez</strong> y vence en 3 días.</p>"
                + PlantillaCorreo.Boton(enlace, "Crear mi cuenta");
            var c = await _correo.EnviarAsync(r.Correo, "Invitación al sistema", html, "Invitación de cuenta", GetUsuarioId(), sensible: true);
            string msg = c.Enviado ? "Invitación enviada a " + r.Correo + "."
                : c.EnPrueba ? "Invitación guardada en la Bandeja de correos (modo prueba: no hay servidor de correo configurado)."
                : "No se pudo enviar el correo: " + c.Error;
            return Json(new { success = c.Enviado || c.EnPrueba, message = msg });
        }

        public ActionResult Index()
        {
            return View();
        }

        public ActionResult CreateAsync()
        {
            return View("CreateAsync");
        }

        public async Task<ActionResult> ListAsync()
        {
            var result = await usuariosService.ListAsync();
            return AjaxResult(result);
        }

        public async Task<ActionResult> FindAsync(int id)
        {
            var result = await usuariosService.Find(id);
            return AjaxResult(result, true);
        }

        public async Task<ActionResult> DetailAsync(int id)
        {
            var result = await usuariosService.Detail(id);
            return AjaxResult(result, true);
        }

        [HttpPost]
        public async Task<ActionResult> CreateAsync(UsuarioViewModel model)
        {
            // Misma regla que la API y los procedimientos (ver Business/Models/UsuarioViewModel.cs).
            model.Usu_Name = (model.Usu_Name ?? string.Empty).Trim();
            if (!UsuarioViewModel.NombreValido(model.Usu_Name))
            {
                return AjaxResult(false, false, AlertMessage.AlertMessageType.Error, UsuarioViewModel.MensajeNombre);
            }
            if (model.Usu_Id == 0 && string.IsNullOrEmpty(model.Usu_Contrasena))
            {
                return AjaxResult(false, false, AlertMessage.AlertMessageType.Error, "Escriba la contraseña inicial del usuario (al menos 8 caracteres).");
            }
            if (!string.IsNullOrEmpty(model.Usu_Contrasena)
                && (model.Usu_Contrasena.Length < 8 || string.Equals(model.Usu_Contrasena, model.Usu_Name, System.StringComparison.OrdinalIgnoreCase)))
            {
                return AjaxResult(false, false, AlertMessage.AlertMessageType.Error, "La contraseña debe tener al menos 8 caracteres y ser distinta del usuario.");
            }

            // El nombre se revisa aquí antes de guardar: la capa que habla con la API no devuelve el texto de sus errores.
            var existente = await usuariosService.Exist(model.Usu_Name);
            if (existente != null && existente.Usu_Id != model.Usu_Id)
            {
                return AjaxResult(false, false, AlertMessage.AlertMessageType.Error,
                    "Ya existe un usuario llamado \"" + model.Usu_Name + "\". Elija otro nombre.");
            }
            const string noGuardo = "No se pudo guardar el usuario. Revise que el nombre no esté en uso y que el rol y el empleado elegidos existan.";

            if (model.Usu_Id == 0)
            {
                var respuesta = await usuariosService.CreateConMensaje(model);

                if (respuesta.Error)
                {
                    return AjaxResult(false, false, AlertMessage.AlertMessageType.Error,
                        string.IsNullOrWhiteSpace(respuesta.Mensaje) ? noGuardo : respuesta.Mensaje);
                }
                return AjaxResult(true, AlertMessage.AlertMessageCustomType.SuccessInsert);
            }
            else
            {
                bool result = await usuariosService.Edit(model);

                if (result)
                {
                    return AjaxResult(false, false, AlertMessage.AlertMessageType.Error, noGuardo);
                }

                // Cambió la contraseña, el rol o el estado: las sesiones abiertas de esa cuenta se revisan ya.
                if (model.Usu_Id == GetUsuarioId())
                {
                    await ValidadorSesion.RenovarAsync(HttpContext);
                }
                else
                {
                    ValidadorSesion.Olvidar(model.Usu_Id);
                }

                return AjaxResult(true, AlertMessage.AlertMessageCustomType.SuccessUpdate);
            }
        }

        [HttpPost]
        public async Task<ActionResult> ExistAsync(int? Usu_Id, string Usu_Name)
        {
            ValidationModal validationModal = new ValidationModal();
            if (!UsuarioViewModel.NombreValido((Usu_Name ?? string.Empty).Trim()))
            {
                return Json(UsuarioViewModel.MensajeNombre);
            }

            var result = await usuariosService.Exist(Usu_Name);

            if (result != null)
            {
                int? firstValue = result.Usu_Id;
                return (firstValue == Usu_Id) ? Json(true) : Json(msjExist);
            }
            return Json(true);
        }

        [HttpPost]
        public async Task<ActionResult> DeleteAsync(UsuarioViewModel model)
        {
            bool result = await usuariosService.Delete(model.Usu_Id);

            if (result)
            {
                return AjaxResult(false, AlertMessage.AlertMessageCustomType.Error);
            }
            ValidadorSesion.Olvidar(model.Usu_Id);
            return AjaxResult(true, AlertMessage.AlertMessageCustomType.SuccessDelete);
        }

        public async Task<ActionResult> RolesDropdownAsync()
        {
            var result = await usuariosService.RolesDropdownAsync();
            return AjaxResult(result);
        }
    }
}
