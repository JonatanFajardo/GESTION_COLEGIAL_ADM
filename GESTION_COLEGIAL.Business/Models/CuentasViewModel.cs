using System;

namespace GESTION_COLEGIAL.Business.Models
{
    // Modelos de las piezas de correo, adjuntos, cuentas y accesos (API: Cuentas, Correos, Adjuntos).

    /// <summary>Enlace de un solo uso que la API creó para una cuenta; el ADM lo manda por correo.</summary>
    public class EnlaceCuentaViewModel
    {
        public int UsuId { get; set; }
        public string Usuario { get; set; }
        public string Nombre { get; set; }
        public string Correo { get; set; }
        public string Token { get; set; }
    }

    public class EnlaceInfoViewModel
    {
        public bool Valido { get; set; }
        public string Tipo { get; set; }
        public string Usuario { get; set; }
    }

    /// <summary>Respuesta simple de la API: Ok, un mensaje y, si hubo enlace, sus datos.</summary>
    public class ResultadoCuentaViewModel
    {
        public bool Ok { get; set; }
        public string Mensaje { get; set; }
        public string Nombre { get; set; }
        public string Correo { get; set; }
        public string Token { get; set; }
    }

    public class CorreoSalidaViewModel
    {
        public int Cor_Id { get; set; }
        public string Cor_Para { get; set; }
        public string Cor_Asunto { get; set; }
        public string Cor_Cuerpo { get; set; }
        public string Cor_Estado { get; set; }
        public string Cor_Error { get; set; }
        public string Cor_Origen { get; set; }
        public bool Cor_Sensible { get; set; }
        public int Cor_Intentos { get; set; }
        public DateTime Cor_Fecha { get; set; }
        public DateTime? Cor_FechaEnvio { get; set; }
        public string Usu_Origen { get; set; }
    }

    public class AdjuntoViewModel
    {
        public int Adj_Id { get; set; }
        public string Adj_Entidad { get; set; }
        public int Adj_EntidadId { get; set; }
        public string Adj_Nombre { get; set; }
        public string Adj_Ruta { get; set; }
        public string Adj_Tipo { get; set; }
        public int Adj_Tamano { get; set; }
        public int Usu_Id { get; set; }
        public string Usu_Nombre { get; set; }
        public DateTime Adj_Fecha { get; set; }
    }

    public class OkViewModel
    {
        public bool Ok { get; set; }
        public int CorId { get; set; }
        public int AdjId { get; set; }
        public int UsuId { get; set; }
        public int Per_Id { get; set; }
        public string Mensaje { get; set; }
    }
}
