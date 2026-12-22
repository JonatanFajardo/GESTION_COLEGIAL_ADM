using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;

namespace GESTION_COLEGIAL.UI.Services
{
    /// <summary>
    /// Reglas y carpeta de los adjuntos genéricos (pieza compartida). Los archivos se guardan en
    /// App_Data/adjuntos/&lt;entidad&gt;/&lt;guid&gt;.&lt;ext&gt;; el registro vive en app.tbAdjuntos.
    /// Agregar un tipo de registro nuevo = una línea en <see cref="Permisos"/>.
    /// </summary>
    public static class AlmacenAdjuntos
    {
        public const int MaxBytes = 5 * 1024 * 1024;

        /// <summary>
        /// Qué pantalla permite VER (y descargar) y cuál permite EDITAR (subir / quitar) cada tipo de registro.
        /// Varias pantallas separadas por "|": basta una. El admin pasa todo. Esto manda en el servidor:
        /// el navegador solo dice qué tipo de registro es.
        /// </summary>
        public static readonly IReadOnlyDictionary<string, (string Ver, string Editar)> Permisos =
            new Dictionary<string, (string, string)>(StringComparer.OrdinalIgnoreCase)
            {
                ["Pago"]     = ("Listado de pagos|Punto de cobro", "Crear pagos|Editar pagos"),
                ["Gasto"]    = ("Gastos|Registrar gastos", "Registrar gastos"),
                ["Deposito"] = ("Depósitos al banco|Administrar depósitos", "Registrar depósitos|Administrar depósitos"),
                ["OtroIngreso"] = ("Otros ingresos|Registrar otros ingresos", "Registrar otros ingresos"),
                ["Permiso"]  = ("Control de vacaciones", "Control de vacaciones"),
                ["Anuncio"]  = ("Centro de anuncios", "Centro de anuncios"),
                ["Mensaje"]  = ("Mensajes a encargados", "Mensajes a encargados"),
                ["Tarea"]    = ("Tareas y entregas", "Tareas y entregas"),
            };

        /// <summary>Extensiones permitidas y el tipo MIME con que se descargan.</summary>
        public static readonly IReadOnlyDictionary<string, string> Tipos = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".pdf"]  = "application/pdf",
            [".jpg"]  = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".png"]  = "image/png",
            [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        };

        public static string Normalizar(string entidad) =>
            Permisos.Keys.FirstOrDefault(k => string.Equals(k, entidad, StringComparison.OrdinalIgnoreCase));

        public static bool Puede(HttpContext http, string pantallas)
        {
            var sesion = new SesionUsuario(http);
            if (string.Equals(sesion[SesionUsuario.RoleName] as string, "admin", StringComparison.OrdinalIgnoreCase)) return true;
            string mias = sesion[SesionUsuario.Pantallas] as string;
            return pantallas.Split('|', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                            .Any(p => SessionManager.TienePantalla(mias, p));
        }

        public static string RaizAdjuntos => RutasApp.MapPath("~/App_Data/adjuntos");

        /// <summary>Ruta física de un adjunto a partir de la ruta relativa guardada, o null si intenta salirse de la carpeta.</summary>
        public static string RutaFisica(string rutaRelativa)
        {
            if (string.IsNullOrWhiteSpace(rutaRelativa)) return null;
            string raiz = Path.GetFullPath(RaizAdjuntos) + Path.DirectorySeparatorChar;
            string completa = Path.GetFullPath(Path.Combine(raiz, rutaRelativa.Replace('/', Path.DirectorySeparatorChar)));
            return completa.StartsWith(raiz, StringComparison.Ordinal) ? completa : null;
        }

        /// <summary>El contenido debe ser de verdad lo que dice la extensión (no basta renombrar un .exe a .pdf).</summary>
        public static bool ContenidoCorresponde(string extension, byte[] inicio)
        {
            static bool Empieza(byte[] b, params byte[] firma) => b.Length >= firma.Length && b.Take(firma.Length).SequenceEqual(firma);
            return extension.ToLowerInvariant() switch
            {
                ".pdf" => Empieza(inicio, 0x25, 0x50, 0x44, 0x46),
                ".jpg" or ".jpeg" => Empieza(inicio, 0xFF, 0xD8, 0xFF),
                ".png" => Empieza(inicio, 0x89, 0x50, 0x4E, 0x47),
                ".docx" or ".xlsx" => Empieza(inicio, 0x50, 0x4B, 0x03, 0x04),
                _ => false
            };
        }

        public static string NombreSeguro(string original)
        {
            string nombre = Path.GetFileName(original ?? "archivo");
            foreach (char c in Path.GetInvalidFileNameChars()) nombre = nombre.Replace(c, '_');
            return nombre.Length > 200 ? nombre.Substring(nombre.Length - 200) : nombre;
        }
    }
}
