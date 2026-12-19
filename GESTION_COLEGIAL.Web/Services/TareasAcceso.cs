using GESTION_COLEGIAL.Business.Services;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;

namespace GESTION_COLEGIAL.UI.Services
{
    /// <summary>
    /// Quién puede tocar una tarea: el admin y quien tenga "Ver todas las tareas" ven todas; el docente solo
    /// las de sus grupos (lo confirma la API con el usuario firmado). Lo usan Tareas y entregas y los adjuntos.
    /// </summary>
    public static class TareasAcceso
    {
        public const string PantallaVerTodas = "Ver todas las tareas";

        public static bool VerTodas(HttpContext http)
        {
            var sesion = new SesionUsuario(http);
            if (string.Equals(sesion[SesionUsuario.RoleName] as string, "admin", StringComparison.OrdinalIgnoreCase)) return true;
            return SessionManager.TienePantalla(sesion[SesionUsuario.Pantallas] as string, PantallaVerTodas);
        }

        public static async Task<bool> PuedeAsync(HttpContext http, int tarId)
        {
            if (tarId <= 0) return false;
            if (VerTodas(http)) return true;
            var r = await new DocenteCalendarioService().LeerObjetoAsync("Tareas/PerteneceAsync?tarId=" + tarId);
            return r != null && (bool?)r["Ok"] == true;
        }
    }
}
