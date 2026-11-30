using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.Business.Services.ModuloFinanzas;
using GESTION_COLEGIAL.UI.Compat;
using Microsoft.AspNetCore.Mvc;
using Newtonsoft.Json;
using System;
using System.Globalization;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Base de Gastos, Depósitos al banco y Presupuesto: permisos de la sesión, fechas y respuestas JSON.
    /// Todo permiso extra se valida aquí (servidor) y la API lo vuelve a exigir con [RequierePantalla].
    /// </summary>
    public abstract class EgresosControllerBase : BaseController
    {
        protected readonly EgresosService _egresos = new EgresosService();

        protected bool EsAdmin() =>
            (Session[SesionUsuario.RoleName] as string ?? "").Equals("admin", StringComparison.OrdinalIgnoreCase);

        protected bool Puede(string pantalla) => EsAdmin() || TienePantalla(pantalla);

        protected int? UsuId() =>
            int.TryParse(Session[SesionUsuario.UserId]?.ToString(), out int v) && v > 0 ? v : (int?)null;

        protected static DateTime Hoy => HoraHonduras.Ahora.Date;

        protected static DateTime? LeerFecha(string valor) =>
            DateTime.TryParseExact((valor ?? "").Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateTime d)
            && d.Year >= 2000 && d.Year <= 2100 ? d.Date : (DateTime?)null;

        /// <summary>Rango válido de hasta maxDias días.</summary>
        protected static bool Rango(string desde, string hasta, int maxDias, out DateTime d, out DateTime h)
        {
            d = LeerFecha(desde) ?? default;
            h = LeerFecha(hasta) ?? default;
            return d != default && h != default && h >= d && (h - d).TotalDays <= maxDias;
        }

        protected static int AnioValido(int? anio) => anio.HasValue && anio.Value >= 2000 && anio.Value <= 2100 ? anio.Value : Hoy.Year;

        /// <summary>JSON de la API tal cual.</summary>
        protected ContentResult Raw(string json) => Content(string.IsNullOrWhiteSpace(json) ? "[]" : json, "application/json");

        protected ContentResult Responder(object o) => Content(JsonConvert.SerializeObject(o), "application/json");

        protected ContentResult Error(string mensaje) => Responder(new { success = false, message = mensaje });

        protected ContentResult Resultado(EgresoResultadoViewModel r, string aviso) =>
            r == null ? Error("No se pudo completar la operación.")
            : !r.Ok ? Responder(new { success = false, message = r.Mensaje, confirmar = r.Confirmar })
            : Responder(new { success = true, id = r.Id, estado = r.Estado, message = r.Estado == "sin-cambios" ? "No había cambios que guardar." : aviso });

        protected T Escritor<T>(T model) where T : EgresoEscritorViewModel
        {
            model.Usuario = UsuId();
            return model;
        }
    }
}
