using GESTION_COLEGIAL.UI.Compat;

namespace GESTION_COLEGIAL.UI.Services
{
    /// <summary>
    /// Fotos de personas (JPG o PNG, hasta 2 MB) en App_Data/fotos/perfil-&lt;Per_Id&gt;.&lt;ext&gt;. La misma carpeta y el mismo
    /// nombre que usa Mi Perfil, así <c>/Perfil/Foto/&lt;Per_Id&gt;</c> sirve la foto de cualquier persona (alumnos incluidos).
    /// </summary>
    public static class AlmacenFotos
    {
        public const int MaxBytes = 2 * 1024 * 1024;

        public static string Carpeta => RutasApp.MapPath("~/App_Data/fotos");

        /// <summary>Revisa y guarda la foto de una persona. Error en español si no sirve el archivo.</summary>
        public static async Task<(bool Ok, string Error)> GuardarAsync(IFormFile foto, int perId)
        {
            if (foto == null || foto.Length == 0) return (false, "Elija una imagen.");
            if (foto.Length > MaxBytes) return (false, "La imagen pesa más de 2 MB.");
            string ext = Path.GetExtension(foto.FileName ?? "").ToLowerInvariant();
            if (ext == ".jpeg") ext = ".jpg";
            if (ext != ".jpg" && ext != ".png") return (false, "Solo se permiten imágenes JPG o PNG.");

            var inicio = new byte[4];
            using (var l = foto.OpenReadStream()) { await l.ReadAsync(inicio, 0, 4); }
            bool ok = ext == ".png" ? inicio[0] == 0x89 && inicio[1] == 0x50 && inicio[2] == 0x4E && inicio[3] == 0x47
                                    : inicio[0] == 0xFF && inicio[1] == 0xD8 && inicio[2] == 0xFF;
            if (!ok) return (false, "El archivo no es una imagen " + ext.TrimStart('.').ToUpperInvariant() + " válida.");

            Directory.CreateDirectory(Carpeta);
            foreach (var vieja in Directory.GetFiles(Carpeta, "perfil-" + perId + ".*")) File.Delete(vieja);
            using (var destino = new FileStream(Path.Combine(Carpeta, "perfil-" + perId + ext), FileMode.Create))
            {
                await foto.CopyToAsync(destino);
            }
            return (true, null);
        }
    }
}
