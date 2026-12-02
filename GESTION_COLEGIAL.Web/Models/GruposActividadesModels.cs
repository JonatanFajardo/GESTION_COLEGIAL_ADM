using GESTION_COLEGIAL.Business.Models;
using System.Collections.Generic;

namespace GESTION_COLEGIAL.UI.Models
{
    /// <summary>Pantalla Grupos y actividades: permisos de la sesión y años para elegir.</summary>
    public class GruposActividadesIndexViewModel
    {
        public bool PuedeEditar { get; set; }
        public bool PuedeMiembros { get; set; }
        public bool VerRestringidos { get; set; }
        public bool TieneEmpleado { get; set; }

        /// <summary>Sin permisos de gestión: solo ve (y gestiona) los grupos que dirige.</summary>
        public bool SoloLosSuyos { get; set; }

        public int AnioInicial { get; set; }
        public List<GrupoAnioViewModel> Anios { get; set; } = new();
    }
}
