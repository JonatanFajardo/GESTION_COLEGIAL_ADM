namespace GESTION_COLEGIAL.Business.Models
{
    /// <summary>Un tipo de aviso y si la persona lo quiere ver.</summary>
    public class PreferenciaAvisoViewModel
    {
        public string Tav_Codigo { get; set; }
        public string Tav_Nombre { get; set; }
        public string Tav_Descripcion { get; set; }
        public bool Pre_EnApp { get; set; }
        public bool Pre_Correo { get; set; }
    }

    /// <summary>Cuántas personas de una audiencia silenciaron un tipo (vista del colegio).</summary>
    public class PreferenciaAvisoResumenViewModel
    {
        public string Audiencia { get; set; }
        public string Tav_Codigo { get; set; }
        public string Tav_Nombre { get; set; }
        public int Total { get; set; }
        public int Silenciaron { get; set; }
    }
}
