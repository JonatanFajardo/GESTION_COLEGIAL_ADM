using GESTION_COLEGIAL.Business.Models;
using GESTION_COLEGIAL.UI.Compat;
using GESTION_COLEGIAL.UI.Filters;
using System;
using System.Collections.Generic;

namespace GESTION_COLEGIAL.UI.Models
{
    /// <summary>Pregunta de permisos dentro de las vistas (el admin pasa todo).</summary>
    public static class VistaPermisos
    {
        public static bool Tiene(SesionUsuario sesion, string pantalla)
        {
            if (sesion == null) return false;
            if ((sesion[SesionUsuario.RoleName] as string ?? "").Equals("admin", StringComparison.OrdinalIgnoreCase)) return true;
            return SessionManager.TienePantalla(sesion[SesionUsuario.Pantallas] as string, pantalla);
        }
    }

    /// <summary>Pestaña «Docentes sin lista» del reporte de asistencia.</summary>
    public class DocentesListaViewModel
    {
        public DateTime Hoy { get; set; }
        public DateTime Desde { get; set; }
        public DateTime Hasta { get; set; }
        public string Error { get; set; }
        public AsistenciaAnioViewModel Anio { get; set; }
        public int? NivId { get; set; }
        public int? CunId { get; set; }
        public int? SeaId { get; set; }
        public int? EmpId { get; set; }
        public List<SeccionReporteViewModel> Secciones { get; set; } = new List<SeccionReporteViewModel>();
        public List<DocenteOpcionViewModel> Docentes { get; set; } = new List<DocenteOpcionViewModel>();
        public List<AtajoAsistencia> Atajos { get; set; } = new List<AtajoAsistencia>();
    }

    /// <summary>Pestaña «Ranking de promedios» del Cuadro de honor.</summary>
    public class RankingIndexViewModel
    {
        public List<AnioLectivoViewModel> Anios { get; set; } = new List<AnioLectivoViewModel>();
        public AnioLectivoViewModel Anio { get; set; }
        public int? SemId { get; set; }
        public int? PacId { get; set; }
        public int? NivId { get; set; }
        public int? CunId { get; set; }
        public int? SeaId { get; set; }
        /// <summary>seccion | grado: cómo se agrupa la lista.</summary>
        public string Vista { get; set; } = "seccion";
        public string Institucion { get; set; }
        public string PeriodoTexto { get; set; }
        public List<SeccionReporteViewModel> Secciones { get; set; } = new List<SeccionReporteViewModel>();
        public List<RankingPromedioViewModel> Filas { get; set; } = new List<RankingPromedioViewModel>();
        public List<DesgloseRangoViewModel> Desglose { get; set; } = new List<DesgloseRangoViewModel>();
    }
}
