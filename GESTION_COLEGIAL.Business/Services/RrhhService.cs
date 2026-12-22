using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services
{
    /// <summary>
    /// RRHH (API Rrhh): datos laborales del empleado, calendario de ausencias, resumen de asistencia,
    /// datos de una solicitud de vacaciones e importador de empleados y encargados.
    /// Devuelve JSON tal cual para que la pantalla lo pinte sin modelos intermedios.
    /// </summary>
    public class RrhhService
    {
        private const string Base = "Rrhh/";

        public async Task<JObject> LaboralAsync(int empId, bool verSalario)
        {
            string json = await SendHttpClient.GetRawAsync($"{Base}LaboralAsync?empId={empId}&verSalario={(verSalario ? "true" : "false")}");
            try { return JObject.Parse(json); } catch { return null; }
        }

        /// <summary>Guarda los datos laborales; empId = 0 y codigo = el código recién creado.</summary>
        public async Task<bool> GuardarLaboralAsync(int empId, string codigo, EmpleadoLaboralViewModel l, bool editaSalario)
        {
            try
            {
                var r = await SendHttpClient.PostAsyncWithResponse<JObject>(Base + "LaboralGuardarAsync", new
                {
                    EmpId = empId,
                    EmpCodigo = codigo,
                    FechaIngreso = l.Lab_FechaIngreso,
                    TipoContrato = l.Lab_TipoContrato,
                    SalarioBase = l.Lab_SalarioBase,
                    ContactoNombre = l.Lab_ContactoNombre,
                    ContactoParentesco = l.Lab_ContactoParentesco,
                    ContactoTelefono = l.Lab_ContactoTelefono,
                    Banco = l.Lab_Banco,
                    TipoCuenta = l.Lab_TipoCuenta,
                    NumeroCuenta = l.Lab_NumeroCuenta,
                    EditaSalario = editaSalario,
                    Usuario = 0 // la API lo reemplaza con el usuario de la sesión
                });
                return r != null && (bool?)r["Ok"] == true;
            }
            catch { return false; }
        }

        public async Task<JObject> Ficha360Async(int empId)
        {
            string json = await SendHttpClient.GetRawAsync($"{Base}Ficha360Async?empId={empId}");
            try { return JObject.Parse(json); } catch { return null; }
        }

        public Task<string> AusenciasRawAsync(int anio, int mes, int? carId) =>
            SendHttpClient.GetRawAsync($"{Base}AusenciasAsync?anio={anio}&mes={mes}" + (carId.HasValue ? "&carId=" + carId.Value : ""));

        public Task<string> AsistenciaResumenRawAsync(int anio, int? carId) =>
            SendHttpClient.GetRawAsync($"{Base}AsistenciaResumenAsync?anio={anio}" + (carId.HasValue ? "&carId=" + carId.Value : ""));

        public async Task<JObject> VacacionDatosAsync(int vacId)
        {
            string json = await SendHttpClient.GetRawAsync($"{Base}VacacionDatosAsync?vacId={vacId}");
            try { return JObject.Parse(json); } catch { return null; }
        }

        /// <summary>Valida (soloValidar) o importa las filas. Devuelve { Errores, Resumen } o null si la API no respondió.</summary>
        public async Task<JObject> ImportarAsync(string tipo, List<Dictionary<string, string>> filas, bool soloValidar, bool editaSalario)
        {
            string accion = tipo == "empleados" ? "ImportarEmpleadosAsync" : "ImportarEncargadosAsync";
            try
            {
                return await SendHttpClient.PostAsyncWithResponse<JObject>(Base + accion, new
                {
                    Filas = JsonConvert.SerializeObject(filas),
                    SoloValidar = soloValidar,
                    EditaSalario = editaSalario,
                    Usuario = 0
                });
            }
            catch { return null; }
        }
    }
}
