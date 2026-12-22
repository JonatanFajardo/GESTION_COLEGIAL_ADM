namespace GESTION_COLEGIAL.UI.Models
{
    /// <summary>Datos para el parcial Views/Shared/_Adjuntos.cshtml (adjuntos genéricos).</summary>
    public class AdjuntosModel
    {
        /// <summary>Tipo de registro: Pago, Gasto, Deposito, OtroIngreso, Permiso, Anuncio, Mensaje o Tarea.</summary>
        public string Entidad { get; set; }

        /// <summary>Id del registro. 0 = todavía no se guarda (el parcial pide guardar primero).</summary>
        public int EntidadId { get; set; }

        public string Titulo { get; set; } = "Archivos adjuntos";

        /// <summary>Id del contenedor en la página (único por pantalla). Si se omite se arma con la entidad.</summary>
        public string IdHtml { get; set; }
    }
}
