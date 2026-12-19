using System;
using System.Collections.Generic;

namespace GESTION_COLEGIAL.Business.Models
{
    /// <summary>Plan de graduación o etapa (API RequisitosGraduacion, script 096).</summary>
    public class GraduacionPlanViewModel
    {
        public int Pgr_Id { get; set; }
        public int? Pgr_PadreId { get; set; }
        public int? Cur_Id { get; set; }
        public string Cur_Nombre { get; set; }
        public string Pgr_Nombre { get; set; }
        public string Pgr_Descripcion { get; set; }
        public string Pgr_Operador { get; set; }
        public int? Pgr_Cantidad { get; set; }
        public bool Pgr_UsaCreditos { get; set; }
        public int? Pgr_CreditosRequeridos { get; set; }
        public bool Pgr_EsNegado { get; set; }
        public int Pgr_Orden { get; set; }
        public bool Pgr_EsActivo { get; set; }
        public int Nivel { get; set; }
        public int Requisitos { get; set; }
        public int Etapas { get; set; }
        public int? Candidatos { get; set; }
        public int? Cumplen { get; set; }
        public DateTime? Pgr_FechaModifica { get; set; }
        public DateTime? Pgr_FechaRegistra { get; set; }
    }

    public class GraduacionRequisitoViewModel
    {
        public int Rqg_Id { get; set; }
        public int Pgr_Id { get; set; }
        public string Rqg_Tipo { get; set; }
        public string Rqg_Descripcion { get; set; }
        public int? Mat_Id { get; set; }
        public string Mat_Nombre { get; set; }
        public decimal? Rqg_NotaMinima { get; set; }
        public int? Chg_Id { get; set; }
        public string Chg_Nombre { get; set; }
        public decimal? Rqg_HorasRequeridas { get; set; }
        public int? TDoc_Id { get; set; }
        public string TDoc_Descripcion { get; set; }
        public int Rqg_Creditos { get; set; }
        public bool Rqg_EsObligatorio { get; set; }
        public bool Rqg_EsNegado { get; set; }
        public int Exenciones { get; set; }
    }

    public class GraduacionConceptoViewModel
    {
        public int Chg_Id { get; set; }
        public string Chg_Nombre { get; set; }
        public bool Chg_EsActivo { get; set; }
        public int Requisitos { get; set; }
        public int Alumnos { get; set; }
    }

    public class GraduacionOpcionViewModel
    {
        public int Id { get; set; }
        public string Texto { get; set; }
    }

    /// <summary>Avance de un alumno en los planes de su carrera.</summary>
    public class GraduacionAvanceViewModel
    {
        public int Alu_Id { get; set; }
        public string Alumno { get; set; }
        public string Per_Identidad { get; set; }
        public int? Cur_Id { get; set; }
        public string Carrera { get; set; }
        public int? Cun_Id { get; set; }
        public string Grado { get; set; }
        public int? Sec_Id { get; set; }
        public string Seccion { get; set; }
        public int? Est_Id { get; set; }
        public string Est_Descripcion { get; set; }
        public bool EsCandidato { get; set; }
        public bool CarreraGradua { get; set; }
        /// <summary>sin_plan | completo | incompleto | no_aplica</summary>
        public string Estado { get; set; }
        public int Planes { get; set; }
        public int PlanesCompletos { get; set; }
        public int Requisitos { get; set; }
        public int Cumplidos { get; set; }
        public int Exenciones { get; set; }
        public string Faltantes { get; set; }
    }

    /// <summary>Línea del avance: plan, etapa o requisito.</summary>
    public class GraduacionLineaViewModel
    {
        public int Alu_Id { get; set; }
        public string Linea { get; set; }
        public int Id { get; set; }
        public int? PadreId { get; set; }
        public int? RaizId { get; set; }
        public int Nivel { get; set; }
        public int Orden { get; set; }
        public string Nombre { get; set; }
        public string Descripcion { get; set; }
        public string Operador { get; set; }
        public int? Cantidad { get; set; }
        public int? CreditosRequeridos { get; set; }
        public bool EsNegado { get; set; }
        public bool EsObligatorio { get; set; }
        public string Tipo { get; set; }
        public int? RefId { get; set; }
        public int? Creditos { get; set; }
        public string Estado { get; set; }
        public bool Cumple { get; set; }
        public decimal? Valor { get; set; }
        public decimal? Meta { get; set; }
        public string Detalle { get; set; }
        public int? Logrados { get; set; }
        public int? Total { get; set; }
        public int? CreditosGanados { get; set; }
        public string Motivo { get; set; }
        public string Faltante { get; set; }
        /// <summary>Quién eximió el requisito y cuándo (solo en el avance del alumno).</summary>
        public string EximidoPor { get; set; }
        public System.DateTime? EximidoFecha { get; set; }
    }

    public class GraduacionHoraViewModel
    {
        public int Hrg_Id { get; set; }
        public int Alu_Id { get; set; }
        public int Chg_Id { get; set; }
        public string Chg_Nombre { get; set; }
        public DateTime Hrg_Fecha { get; set; }
        public decimal Hrg_Horas { get; set; }
        public string Hrg_Detalle { get; set; }
        public string Usuario { get; set; }
        public DateTime? Hrg_FechaRegistra { get; set; }
    }

    public class GraduacionHistorialViewModel
    {
        public int Pgh_Id { get; set; }
        public int? Pgr_Id { get; set; }
        public string Pgr_Nombre { get; set; }
        public int? Alu_Id { get; set; }
        public string Alumno { get; set; }
        public string Pgh_Accion { get; set; }
        public string Pgh_Detalle { get; set; }
        public string Usuario { get; set; }
        public DateTime Pgh_Fecha { get; set; }
    }

    /// <summary>Acción de escritura; Usuario, PuedeEditar y PuedeAvance los pone el controller con la sesión.</summary>
    public class GraduacionAccionViewModel
    {
        public int Id { get; set; }
        public int? PadreId { get; set; }
        public int? Cur_Id { get; set; }
        public int? Alu_Id { get; set; }
        public int? Rqg_Id { get; set; }
        public int? Chg_Id { get; set; }
        public int? TDoc_Id { get; set; }
        public string Nombre { get; set; }
        public string Descripcion { get; set; }
        public string Operador { get; set; }
        public int? Cantidad { get; set; }
        public bool UsaCreditos { get; set; }
        public int? CreditosRequeridos { get; set; }
        public bool EsNegado { get; set; }
        public string Tipo { get; set; }
        public string Materias { get; set; }
        public decimal? NotaMinima { get; set; }
        public decimal? Horas { get; set; }
        public int Creditos { get; set; } = 1;
        public bool EsObligatorio { get; set; } = true;
        public bool Activo { get; set; } = true;
        public DateTime? Fecha { get; set; }
        public string Texto { get; set; }
        public int? Usuario { get; set; }
        public bool PuedeEditar { get; set; }
        public bool PuedeAvance { get; set; }
    }

    public class GraduacionRespuestaViewModel
    {
        public bool Ok { get; set; }
        public int Id { get; set; }
        public string Mensaje { get; set; }
    }

    /// <summary>Página de un plan: el plan, sus etapas y requisitos, opciones e historial.</summary>
    public class GraduacionPlanPaginaViewModel
    {
        public GraduacionPlanViewModel Plan { get; set; }
        public List<GraduacionPlanViewModel> Nodos { get; set; } = new List<GraduacionPlanViewModel>();
        public List<GraduacionRequisitoViewModel> Requisitos { get; set; } = new List<GraduacionRequisitoViewModel>();
        public List<GraduacionHistorialViewModel> Historial { get; set; } = new List<GraduacionHistorialViewModel>();
        public List<GraduacionOpcionViewModel> Carreras { get; set; } = new List<GraduacionOpcionViewModel>();
        public List<GraduacionOpcionViewModel> Materias { get; set; } = new List<GraduacionOpcionViewModel>();
        public List<GraduacionOpcionViewModel> Documentos { get; set; } = new List<GraduacionOpcionViewModel>();
        public List<GraduacionOpcionViewModel> Conceptos { get; set; } = new List<GraduacionOpcionViewModel>();
        public bool PuedeEditar { get; set; }
        public bool VeAvance { get; set; }
    }

    /// <summary>Lista de planes y tipos de horas.</summary>
    public class GraduacionPlanesPaginaViewModel
    {
        public List<GraduacionPlanViewModel> Planes { get; set; } = new List<GraduacionPlanViewModel>();
        public List<GraduacionConceptoViewModel> Conceptos { get; set; } = new List<GraduacionConceptoViewModel>();
        public List<GraduacionOpcionViewModel> Carreras { get; set; } = new List<GraduacionOpcionViewModel>();
        public bool PuedeEditar { get; set; }
        public bool VeAvance { get; set; }
    }

    /// <summary>A quién le falta qué, con filtros en cascada Carrera → Grado → Sección.</summary>
    public class GraduacionAvancePaginaViewModel
    {
        public List<GraduacionAvanceViewModel> Alumnos { get; set; } = new List<GraduacionAvanceViewModel>();
        public List<GraduacionOpcionViewModel> Carreras { get; set; } = new List<GraduacionOpcionViewModel>();
        public List<GraduacionOpcionViewModel> Grados { get; set; } = new List<GraduacionOpcionViewModel>();
        public List<GraduacionOpcionViewModel> Secciones { get; set; } = new List<GraduacionOpcionViewModel>();
        public int? Cur_Id { get; set; }
        public int? Cun_Id { get; set; }
        public int? Sec_Id { get; set; }
        public bool SoloCandidatos { get; set; } = true;
        public bool VePlanes { get; set; }
    }

    /// <summary>Avance de un alumno: encabezado, líneas, horas e historial.</summary>
    public class GraduacionAlumnoPaginaViewModel
    {
        public GraduacionAvanceViewModel Alumno { get; set; }
        public List<GraduacionLineaViewModel> Lineas { get; set; } = new List<GraduacionLineaViewModel>();
        public List<GraduacionHoraViewModel> Horas { get; set; } = new List<GraduacionHoraViewModel>();
        public List<GraduacionHistorialViewModel> Historial { get; set; } = new List<GraduacionHistorialViewModel>();
        public List<GraduacionOpcionViewModel> Conceptos { get; set; } = new List<GraduacionOpcionViewModel>();
        public bool PuedeAvance { get; set; }
        public bool PuedeEximir { get; set; }
        /// <summary>Dentro de la ficha del alumno (pestaña) en vez de página completa.</summary>
        public bool EnFicha { get; set; }
    }
}
