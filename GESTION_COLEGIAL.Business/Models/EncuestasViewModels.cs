using System;
using System.Collections.Generic;

namespace GESTION_COLEGIAL.Business.Models
{
    /// <summary>Respuesta de la API a una escritura de encuestas: { Ok, Id, Estado, Mensaje }.</summary>
    public class EncuestaResultadoViewModel
    {
        public bool Ok { get; set; }
        public int Id { get; set; }
        public string Estado { get; set; }
        public string Mensaje { get; set; }
    }

    /// <summary>Encuesta que le toca a la familia (portal de padres).</summary>
    public class PortalEncuestaViewModel
    {
        public int Enq_Id { get; set; }
        public string Enq_Titulo { get; set; }
        public string Enq_Descripcion { get; set; }
        public string Enq_Tipo { get; set; }
        public string TipoNombre { get; set; }
        public DateTime Enq_FechaInicio { get; set; }
        public DateTime Enq_FechaCierre { get; set; }
        public bool Enq_PorHijo { get; set; }
        public bool Enq_MostrarResultados { get; set; }
        public string Estado { get; set; }
        /// <summary>Respuestas que faltan (encuesta por familia: 0 o 1; por hijo: hijos sin responder).</summary>
        public int Pendientes { get; set; }
        public DateTime? FechaRespuesta { get; set; }
        public bool Silenciado { get; set; }
        public bool Abierta => Estado == "abierta";
    }

    /// <summary>Una opción de una pregunta, tal como la devuelve el portal.</summary>
    public class PortalEncuestaFilaViewModel
    {
        public int Eqp_Id { get; set; }
        public string Eqp_Texto { get; set; }
        public bool Eqp_Multiple { get; set; }
        public int Eqo_Id { get; set; }
        public string Eqo_Texto { get; set; }
        public bool Elegida { get; set; }
        public int? Votos { get; set; }
        public int? Respondieron { get; set; }
    }

    /// <summary>Encuesta lista para pintar: preguntas con sus opciones, lo que marcó la familia y los resultados.</summary>
    public class PortalEncuestaCompletaViewModel
    {
        public PortalEncuestaViewModel Encuesta { get; set; }
        public List<PortalEncuestaPreguntaViewModel> Preguntas { get; set; } = new List<PortalEncuestaPreguntaViewModel>();
        /// <summary>Hijo al que se refiere la respuesta (solo encuestas "por hijo").</summary>
        public int Alu_Id { get; set; }
        public string AlumnoNombre { get; set; }
        public bool VerResultados { get; set; }
        public int Respondieron { get; set; }
        public bool Respondida => Encuesta != null && Encuesta.Pendientes == 0;
    }

    public class PortalEncuestaPreguntaViewModel
    {
        public int Id { get; set; }
        public string Texto { get; set; }
        public bool Multiple { get; set; }
        public List<PortalEncuestaOpcionViewModel> Opciones { get; set; } = new List<PortalEncuestaOpcionViewModel>();
    }

    public class PortalEncuestaOpcionViewModel
    {
        public int Id { get; set; }
        public string Texto { get; set; }
        public bool Elegida { get; set; }
        public int Votos { get; set; }
        public int Porcentaje { get; set; }
    }

    public class EncuestaRespuestaItemViewModel
    {
        public int Pregunta { get; set; }
        public int Opcion { get; set; }
    }

    /// <summary>Respuesta de una familia que se envía a la API (el usuario lo pone el servidor).</summary>
    public class EncuestaResponderViewModel
    {
        public int Usuario { get; set; }
        public int Enq_Id { get; set; }
        public int? Alu_Id { get; set; }
        public List<EncuestaRespuestaItemViewModel> Respuestas { get; set; } = new List<EncuestaRespuestaItemViewModel>();
    }
}
