using System;

namespace GESTION_COLEGIAL.Business.Models
{
    /// <summary>Una clase de un día y si su docente pasó lista (API ReportesAcademicos).</summary>
    public class DocentePaseListaViewModel
    {
        public DateTime Fecha { get; set; }
        public int Hor_Id { get; set; }
        public int Emp_Id { get; set; }
        public string Docente { get; set; }
        public string Titular { get; set; }
        public bool EsSustitucion { get; set; }
        public int? Sea_Id { get; set; }
        public int? Niv_Id { get; set; }
        public string Nivel { get; set; }
        public int? Cun_Id { get; set; }
        public string Grado { get; set; }
        public string Seccion { get; set; }
        public string Materia { get; set; }
        public string HoraInicio { get; set; }
        public string HoraFin { get; set; }
        public int Esperados { get; set; }
        public int Registrados { get; set; }
        /// <summary>paso | no_paso | ausente | pendiente</summary>
        public string Estado { get; set; }
        public string Motivo { get; set; }
    }

    public class DocenteResumenViewModel
    {
        public int Emp_Id { get; set; }
        public string Docente { get; set; }
        public int Clases { get; set; }
        public int Pasaron { get; set; }
        public int NoPasaron { get; set; }
        public int Ausentes { get; set; }
        public int Pendientes { get; set; }
    }

    public class DocenteOpcionViewModel
    {
        public int Emp_Id { get; set; }
        public string Nombre { get; set; }
    }

    public class SeccionReporteViewModel
    {
        public int Sea_Id { get; set; }
        public string Seccion { get; set; }
        public int? Niv_Id { get; set; }
        public string Nivel { get; set; }
        public int? Cun_Id { get; set; }
        public string Grado { get; set; }
        public int GradoOrden { get; set; }
        public int Alumnos { get; set; }
    }

    public class AlumnoSeccionViewModel
    {
        public int Alu_Id { get; set; }
        public string Alumno { get; set; }
        public string Identidad { get; set; }
    }

    /// <summary>fuera_rango | cero | salto | sin_variacion</summary>
    public class NotaRaraViewModel
    {
        public string Tipo { get; set; }
        public string Detalle { get; set; }
        public int? Alu_Id { get; set; }
        public string Alumno { get; set; }
        public string Nivel { get; set; }
        public string Grado { get; set; }
        public int GradoOrden { get; set; }
        public string Seccion { get; set; }
        public string Materia { get; set; }
        public int? Nota { get; set; }
        public int? NotaAnterior { get; set; }
        public string Docentes { get; set; }
    }

    public class RankingPromedioViewModel
    {
        public int Alu_Id { get; set; }
        public string Alumno { get; set; }
        public string Identidad { get; set; }
        public int Sea_Id { get; set; }
        public int? Niv_Id { get; set; }
        public string Nivel { get; set; }
        public int? Cun_Id { get; set; }
        public string Grado { get; set; }
        public int GradoOrden { get; set; }
        public string Seccion { get; set; }
        public decimal Promedio { get; set; }
        public int Notas { get; set; }
        public string Concepto { get; set; }
        public int PuestoSeccion { get; set; }
        public int TotalSeccion { get; set; }
        public int PuestoGrado { get; set; }
        public int TotalGrado { get; set; }
    }

    public class DesgloseRangoViewModel
    {
        public int Esc_Id { get; set; }
        public string Concepto { get; set; }
        public string Abreviatura { get; set; }
        public decimal Desde { get; set; }
        public decimal Hasta { get; set; }
        public bool Aprueba { get; set; }
        public int Alumnos { get; set; }
        public int Notas { get; set; }
    }

    /// <summary>Una fila por alumno, materia y actividad (informe de progreso).</summary>
    public class ProgresoFilaViewModel
    {
        public int Alu_Id { get; set; }
        public string Alumno { get; set; }
        public string Identidad { get; set; }
        public int Mat_Id { get; set; }
        public string Materia { get; set; }
        public decimal? NotaAcumulada { get; set; }
        public decimal? NotaGuardada { get; set; }
        public int? Act_Id { get; set; }
        public string Actividad { get; set; }
        public string Tipo { get; set; }
        public DateTime? Fecha { get; set; }
        public decimal? PuntosMax { get; set; }
        public bool? NoCuenta { get; set; }
        /// <summary>calificado | no_entrego | excusado | vacio</summary>
        public string Estado { get; set; }
        public decimal? Puntos { get; set; }
        public string EstadoParcial { get; set; }
        public bool Publicado { get; set; }
    }
}
