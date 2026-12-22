using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Extensions;
using GESTION_COLEGIAL.UI.Filters;
using System;
using Newtonsoft.Json.Linq;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    [SessionManager("Asistencia Empleados")]
    public class AsistenciaEmpleadosController : BaseController
    {
        private readonly AsistenciaEmpleadosService _service   = new AsistenciaEmpleadosService();
        private readonly EmpleadosService           _empleados = new EmpleadosService();
        private readonly CargosService              _cargos    = new CargosService();
        private readonly RrhhService                _rrhh      = new RrhhService();

        public ActionResult Index() => View();

        public async Task<ActionResult> DropdownsAsync()
        {
            var empleados = await _empleados.ListAsync();
            return Json(new
            {
                empleados = empleados.Select(e => new {
                    id    = e.Emp_Id,
                    texto = e.Emp_Nombre
                }),
                cargos = (await _cargos.ListAsync()).Select(c => new { id = c.Car_Id, texto = c.Car_Descripcion })
            });
        }

        /// <summary>
        /// Resumen del año: una fila por empleado con el % de asistencia de cada mes. % = (presente + tardanza) /
        /// (presente + tardanza + ausente); los permisos no cuentan en contra. Alerta si en algún mes las ausencias
        /// llegan al umbral (por defecto 3).
        /// </summary>
        public async Task<ActionResult> ResumenAsync(int? anio, int? carId, int? umbral)
        {
            int a = anio ?? DateTime.Today.Year;
            int u = Math.Max(1, umbral ?? 3);
            var arreglo = JArray.Parse(await _rrhh.AsistenciaResumenRawAsync(a, carId));
            string[] meses = { "Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic" };

            var filas = arreglo.GroupBy(x => (int)x["Emp_Id"]).Select(g =>
            {
                var f = new JObject
                {
                    ["Emp_Id"] = g.Key,
                    ["Codigo"] = g.First()["Emp_Codigo"],
                    ["Empleado"] = g.First()["Nombre"],
                    ["Cargo"] = g.First()["Car_Descripcion"]
                };
                int pres = 0, tard = 0, aus = 0, perm = 0;
                var alertas = new System.Collections.Generic.List<string>();
                foreach (var m in g)
                {
                    int mes = (int)m["Mes"], p = (int)m["Presente"], t = (int)m["Tardanza"], x = (int)m["Ausente"], pe = (int)m["Permiso"];
                    pres += p; tard += t; aus += x; perm += pe;
                    int base_ = p + t + x;
                    f["M" + mes] = base_ > 0 ? Math.Round(100.0 * (p + t) / base_, 1) : (JToken)null;
                    f["A" + mes] = x;
                    if (x >= u) alertas.Add($"{meses[mes - 1]} ({x})");
                }
                int total = pres + tard + aus;
                f["Presentes"] = pres; f["Tardanzas"] = tard; f["Ausencias"] = aus; f["Permisos"] = perm;
                f["Porcentaje"] = total > 0 ? Math.Round(100.0 * (pres + tard) / total, 1) : (JToken)null;
                f["Alerta"] = alertas.Count > 0;
                f["MesesAlerta"] = string.Join(", ", alertas);
                return f;
            }).OrderByDescending(f => (bool)f["Alerta"]).ThenBy(f => (string)f["Empleado"]).ToList();

            return Content(new JObject { ["data"] = new JArray(filas), ["umbral"] = u }.ToString(Newtonsoft.Json.Formatting.None), "application/json");
        }

        public async Task<ActionResult> ListAsync(
            string Emp_Id     = null,
            string Fecha      = null,
            string FechaDesde = null,
            string FechaHasta = null)
        {
            string json = await _service.ListRawAsync(Emp_Id, Fecha, FechaDesde, FechaHasta);
            return Content(json, "application/json");
        }

        [HttpPost]
        public async Task<ActionResult> CreateAsync(int Emp_Id, string Fecha, string Tipo)
        {
            bool err = await _service.CreateAsync(new
            {
                Emp_Id,
                Fecha,
                Tipo,
                UsuarioRegistra = GetUsuarioId()
            });
            return err ? AjaxResult(false, AlertMessage.AlertMessageCustomType.Error)
                       : AjaxResult(true,  AlertMessage.AlertMessageCustomType.SuccessInsert);
        }
    }
}
