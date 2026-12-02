using GESTION_COLEGIAL.Business.Models;
using System.Collections.Generic;
using System.Globalization;

namespace GESTION_COLEGIAL.UI.Models
{
    /// <summary>Textos comunes de los requisitos de graduación (planes, avance, ficha y portal).</summary>
    public static class GraduacionTextos
    {
        public static string Numero(decimal? valor) =>
            valor.HasValue ? valor.Value.ToString("0.##", CultureInfo.InvariantCulture) : "";

        /// <summary>Cómo se cuentan los elementos de un plan o etapa.</summary>
        public static string Regla(string operador, int? cantidad, int? creditos) => operador switch
        {
            "alguno" => "Al menos uno",
            "al_menos" => $"Al menos {cantidad}",
            "al_menos_creditos" => $"Al menos {creditos} créditos",
            _ => "Todos"
        };

        public static string Tipo(string tipo) => tipo switch
        {
            "materia" => "Materia aprobada",
            "horas" => "Horas acumuladas",
            "documento" => "Documento entregado",
            _ => "Lo marca Secretaría"
        };

        public static string Icono(string tipo) => tipo switch
        {
            "materia" => "bi-journal-check",
            "horas" => "bi-hourglass-split",
            "documento" => "bi-file-earmark-check",
            _ => "bi-check2-square"
        };

        /// <summary>(texto, clase de insignia) del estado de un requisito.</summary>
        public static (string, string) Estado(string estado) => estado switch
        {
            "cumple" => ("Cumplido", "badge-success"),
            "exento" => ("Eximido", "badge-info"),
            "no_cumple" => ("No aprobada", "badge-danger"),
            "sin_nota" => ("Sin nota publicada", "badge-secondary"),
            _ => ("Pendiente", "badge-warning")
        };

        /// <summary>(texto, clase) del estado general de un alumno.</summary>
        public static (string, string) EstadoAlumno(string estado) => estado switch
        {
            "completo" => ("Cumple los requisitos", "badge-success"),
            "incompleto" => ("Le falta", "badge-warning"),
            "sin_plan" => ("Sin plan para su carrera", "badge-secondary"),
            _ => ("No aplica", "badge-secondary")
        };
    }

    /// <summary>Modelo del árbol de avance (página del alumno, pestaña de la ficha y portal).</summary>
    public class GraduacionLineasParcial
    {
        public int AluId { get; set; }
        public List<GraduacionLineaViewModel> Lineas { get; set; } = new List<GraduacionLineaViewModel>();
        public bool PuedeAvance { get; set; }
        public bool PuedeEximir { get; set; }
        /// <summary>Vista del encargado: sin acciones ni motivos de exención.</summary>
        public bool Portal { get; set; }
    }
}
