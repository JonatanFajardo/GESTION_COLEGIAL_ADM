using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Extensions;
using GESTION_COLEGIAL.UI.Filters;
using Newtonsoft.Json.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Controlador para la gestión de los empleados.
    /// </summary>
    [SessionManager("Listado de empleados")]
    public class EmpleadosController : BaseController
    {
        private readonly EmpleadosService empleadosService = new EmpleadosService();
        private readonly RrhhService rrhhService = new RrhhService();

        private const string PantallaSalario = "Ver datos salariales de empleados";

        /// <summary>
        /// Datos laborales (fecha de ingreso, contrato, contacto de emergencia). El salario y la cuenta
        /// bancaria solo salen para quien tiene la pantalla salarial; la API lo vuelve a comprobar.
        /// </summary>
        public async Task<ActionResult> LaboralAsync(int id)
        {
            var datos = await rrhhService.LaboralAsync(id, TienePantalla(PantallaSalario));
            return Content((datos ?? new JObject()).ToString(Newtonsoft.Json.Formatting.None), "application/json");
        }

        /// <summary>
        /// Acción para mostrar la vista principal de los empleados.
        /// </summary>
        /// <returns>Vista principal de los empleados.</returns>
        public ActionResult Index()
        {
            ViewBag.PuedeCrear = TienePantalla("Crear empleados");
            ViewBag.PuedeEditar = TienePantalla("Editar empleados");
            ViewBag.PuedeEliminar = TienePantalla("Eliminar empleados");
            return View();
        }

        /// <summary>
        /// Acción asincrónica para mostrar la vista de creación de un nuevo empleado.
        /// </summary>
        /// <returns>Vista de creación de empleado.</returns>
        public async Task<ActionResult> CreateAsync()
        {
            var model = new EmpleadoViewModel();
            var load = await Load(model);
            await CargarLaboral(0);
            return View(load);
        }

        /// <summary>
        /// Acción asincrónica para obtener la lista de empleados.
        /// </summary>
        /// <returns>Resultado de la operación con la lista de empleados.</returns>
        public async Task<ActionResult> ListAsync()
        {
            var result = await empleadosService.ListAsync();
            return AjaxResult(result);
        }

        /// <summary>
        /// Acción asincrónica para obtener los detalles de un empleado específico.
        /// </summary>
        /// <param name="id">ID del empleado.</param>
        /// <returns>Vista de creación de empleado con los detalles del empleado.</returns>
        public async Task<ActionResult> FindAsync(int id)
        {
            var result = await empleadosService.Find(id);
            var load = await Load(result);
            await CargarLaboral(id);
            return View("CreateAsync", load);
        }

        /// <summary>
        /// Muestra la vista de detalle de un empleado de forma asíncrona.
        /// </summary>
        /// <param name="id">ID del empleado.</param>
        /// <returns>La vista de detalle del empleado.</returns>
        public async Task<ActionResult> DetailAsync(int id)
        {
            var result = await empleadosService.Find(id);
            if (result == null)
            {
                AlertMessage.Show(AlertMessage.AlertMessageType.Error, "No se encontró el empleado");
                return RedirectToAction("Index");
            }
            return View("Detail", result);
        }

        /// <summary>
        /// Acción asincrónica para guardar un empleado (crear o editar).
        /// </summary>
        /// <param name="model">Modelo de vista del empleado.</param>
        /// <returns>Resultado de la operación.</returns>
        [HttpPost]
        public async Task<ActionResult> Save(EmpleadoViewModel model, EmpleadoLaboralViewModel lab)
        {
            // La API exige un número aquí (no acepta vacío): sin esto, editar o crear un empleado nunca modificado fallaba.
            model.Per_UsuarioModifica = GetUsuarioId();
            if (model.Emp_Id == 0)
            {
                bool result = await empleadosService.Create(model);

                //Validamos error
                if (result)
                {
                    AlertMessage.Show(AlertMessage.AlertMessageType.Error, "Ha ocurrido un error");
                    return RedirectToAction("Index");
                }
                if (!await rrhhService.GuardarLaboralAsync(0, model.Emp_Codigo, lab ?? new EmpleadoLaboralViewModel(), TienePantalla(PantallaSalario)))
                {
                    AlertMessage.Show(AlertMessage.AlertMessageType.Error, "El empleado se creó, pero no se pudieron guardar los datos laborales. Ábralo y complételos.");
                    return RedirectToAction("Index");
                }
                AlertMessage.Show(AlertMessage.AlertMessageType.Success, "Insertado exitosamente");
                return RedirectToAction("Index");
            }
            else
            {
                bool result = await empleadosService.Edit(model);

                //Validamos error
                if (result)
                {
                    AlertMessage.Show(AlertMessage.AlertMessageType.Error, "Ha ocurrido un error");
                    return RedirectToAction("Index");
                }
                if (!await rrhhService.GuardarLaboralAsync(model.Emp_Id, model.Emp_Codigo, lab ?? new EmpleadoLaboralViewModel(), TienePantalla(PantallaSalario)))
                {
                    AlertMessage.Show(AlertMessage.AlertMessageType.Error, "Se guardó el empleado, pero no los datos laborales. Intente de nuevo.");
                    return RedirectToAction("Index");
                }
                AlertMessage.Show(AlertMessage.AlertMessageType.Success, "Editado exitosamente");
                return RedirectToAction("Index");
            }
        }

        /// <summary>
        /// Acción asincrónica para eliminar un empleado.
        /// </summary>
        /// <param name="model">Modelo de vista del empleado.</param>
        /// <returns>Resultado de la operación.</returns>
        [HttpPost]
        public async Task<ActionResult> DeleteAsync(EmpleadoViewModel model)
        {
            bool result = await empleadosService.Delete(model.Emp_Id);

            //Validamos error
            if (result)
            {
                return AjaxResult(false, AlertMessage.AlertMessageCustomType.Error);
            }
            return AjaxResult(true, AlertMessage.AlertMessageCustomType.SuccessDelete);
        }

        /// <summary>
        /// Carga la información necesaria para la vista de creación de empleado.
        /// </summary>
        /// <param name="model">Modelo de vista del empleado.</param>
        /// <returns>Modelo de vista del empleado cargado con los datos necesarios.</returns>
        /// <summary>Deja en ViewBag los datos laborales que el formulario muestra (id 0 = empleado nuevo).</summary>
        private async Task CargarLaboral(int empId)
        {
            ViewBag.VerSalario = TienePantalla(PantallaSalario);
            ViewBag.Laboral = empId > 0 ? await rrhhService.LaboralAsync(empId, (bool)ViewBag.VerSalario) : null;
        }

        public async Task<EmpleadoViewModel> Load(EmpleadoViewModel model)
        {
            return await empleadosService.Dropdown(model);
        }
    }
}
