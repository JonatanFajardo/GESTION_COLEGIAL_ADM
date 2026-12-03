using System;
using System.Collections.Generic;

namespace GESTION_COLEGIAL.Business.Models
{
    /// <summary>Código del banco de comentarios del boletín.</summary>
    public class ComentarioBancoViewModel
    {
        public int Cbo_Id { get; set; }
        public int Cca_Id { get; set; }
        public string Cca_Nombre { get; set; }
        public int Cca_Orden { get; set; }
        public string Cbo_Codigo { get; set; }
        public string Cbo_Texto { get; set; }
        public bool Cbo_EsActivo { get; set; }
        public int Usos { get; set; }
    }

    public class ComentarioCategoriaViewModel
    {
        public int Cca_Id { get; set; }
        public string Cca_Nombre { get; set; }
        public int Cca_Orden { get; set; }
        public int Codigos { get; set; }
    }

    public class ComentarioConfigViewModel
    {
        public int MaxCodigos { get; set; } = 3;
        public int MaxTexto { get; set; } = 250;
    }

    public class ComentarioSeccionViewModel
    {
        public int Sea_Id { get; set; }
        public string Seccion { get; set; }
        public int Anio { get; set; }
        public string Guia { get; set; }
        public int Alumnos { get; set; }
    }

    /// <summary>Código elegido en un comentario.</summary>
    public class ComentarioCodigoViewModel
    {
        public int Id { get; set; }
        public string Codigo { get; set; }
        public string Texto { get; set; }
    }

    /// <summary>Comentario de un alumno para el boletín (Mat_Id null = comentario general del docente guía).</summary>
    public class ComentarioAlumnoViewModel
    {
        public int Cbl_Id { get; set; }
        public int Sem_Id { get; set; }
        public string Sem_Descripcion { get; set; }
        public int Pac_Id { get; set; }
        public string Pac_Descripcion { get; set; }
        public int? Mat_Id { get; set; }
        public string Mat_Nombre { get; set; }
        public string Cbl_Texto { get; set; }

        /// <summary>JSON [{Id, Codigo, Texto}] tal como lo devuelve la API.</summary>
        public string Codigos { get; set; }
        public string Autor { get; set; }
        public bool Publicado { get; set; }
        public DateTime? Fecha { get; set; }

        public List<ComentarioCodigoViewModel> ListaCodigos =>
            string.IsNullOrWhiteSpace(Codigos)
                ? new List<ComentarioCodigoViewModel>()
                : Newtonsoft.Json.JsonConvert.DeserializeObject<List<ComentarioCodigoViewModel>>(Codigos) ?? new List<ComentarioCodigoViewModel>();
    }

    /// <summary>Respuesta de una escritura: { Ok, Id, Estado, Mensaje }.</summary>
    public class ComentarioResultadoViewModel
    {
        public bool Ok { get; set; }
        public int Id { get; set; }
        public string Estado { get; set; }
        public string Mensaje { get; set; }
    }
}
