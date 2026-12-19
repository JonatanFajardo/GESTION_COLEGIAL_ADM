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

    /// <summary>Emitir los boletines de toda una sección (Constancias y expediente › Emitir en lote).</summary>
    public class BoletinLoteViewModel
    {
        public List<AnioLectivoViewModel> Anios { get; set; } = new List<AnioLectivoViewModel>();
        public int? AniId { get; set; }
        public List<ParcialViewModel> Parciales { get; set; } = new List<ParcialViewModel>();
        public List<SeccionReporteViewModel> Secciones { get; set; } = new List<SeccionReporteViewModel>();
    }

    public class BoletinLoteSolicitud
    {
        public int AniId { get; set; }
        public int? PacId { get; set; }
        public int SeaId { get; set; }
        public bool Reemitir { get; set; }
        public string Motivo { get; set; }
    }

    /// <summary>Documentos de un lote para imprimir, uno por página.</summary>
    public class ImprimirLoteViewModel
    {
        public List<DocumentoImpreso> Documentos { get; set; } = new List<DocumentoImpreso>();
    }

    /// <summary>Informe de progreso a mitad de parcial (Notas y boletín › Informe de progreso).</summary>
    public class ProgresoIndexViewModel
    {
        public List<AnioLectivoViewModel> Anios { get; set; } = new List<AnioLectivoViewModel>();
        public AnioLectivoViewModel Anio { get; set; }
        public List<CierreParcialPeriodoViewModel> Periodos { get; set; } = new List<CierreParcialPeriodoViewModel>();
        public int SemId { get; set; }
        public int PacId { get; set; }
        public int? NivId { get; set; }
        public int? CunId { get; set; }
        public int? SeaId { get; set; }
        public int? AluId { get; set; }
        public string Institucion { get; set; }
        public DateTime Hoy { get; set; }
        public List<SeccionReporteViewModel> Secciones { get; set; } = new List<SeccionReporteViewModel>();
        public List<AlumnoSeccionViewModel> Alumnos { get; set; } = new List<AlumnoSeccionViewModel>();
        public List<ProgresoFilaViewModel> Filas { get; set; } = new List<ProgresoFilaViewModel>();
    }

    /// <summary>Acta de promoción del año: una página por sección, con quién pasa, quién repite y quién se gradúa.</summary>
    public class ActaPromocionViewModel
    {
        public CierreAnioResumenViewModel Anio { get; set; }
        public string Institucion { get; set; }
        public string Direccion { get; set; }
        public DateTime Fecha { get; set; }
        public bool EsBorrador { get; set; }
        public List<ActaPromocionSeccion> Secciones { get; set; } = new List<ActaPromocionSeccion>();
    }

    public class ActaPromocionSeccion
    {
        public CierreAnioSeccionViewModel Seccion { get; set; }
        public List<CierreAnioDecisionViewModel> Alumnos { get; set; } = new List<CierreAnioDecisionViewModel>();
    }

    /// <summary>Acta de graduación y diplomas de una promoción.</summary>
    public class ActaGraduacionViewModel
    {
        public string Institucion { get; set; }
        public string Direccion { get; set; }
        public int Anio { get; set; }
        public string Titulo { get; set; }
        public string Nivel { get; set; }
        public DateTime Fecha { get; set; }
        public bool Diplomas { get; set; }
        public List<GESTION_COLEGIAL.Business.Models.Graduacion.AlumnoGraduadoViewModel> Graduados { get; set; } = new List<GESTION_COLEGIAL.Business.Models.Graduacion.AlumnoGraduadoViewModel>();
    }
}
