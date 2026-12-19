using Newtonsoft.Json.Linq;

namespace GESTION_COLEGIAL.Business.Models
{
    /// <summary>
    /// Respuesta de la API de caja y cobros: { Access, Message, Data }.
    /// Access = true significa error y Message trae el motivo en español; Data es el JSON del resultado.
    /// </summary>
    public class RespuestaDatos
    {
        public bool Access { get; set; }
        public string Message { get; set; } = string.Empty;
        public JToken Data { get; set; }
    }

    /// <summary>Estados de cuenta en lote: lo que necesita la hoja impresa de cada alumno.</summary>
    public class EstadoCuentaLoteViewModel
    {
        public System.DateTime Fecha { get; set; }
        public ColegioLoteViewModel Colegio { get; set; } = new ColegioLoteViewModel();
        public System.Collections.Generic.List<EstadoCuentaAlumnoLoteViewModel> Alumnos { get; set; } = new System.Collections.Generic.List<EstadoCuentaAlumnoLoteViewModel>();
    }

    public class ColegioLoteViewModel
    {
        public string Nombre { get; set; }
        public string Telefono { get; set; }
        public string Direccion { get; set; }
    }

    public class EstadoCuentaAlumnoLoteViewModel
    {
        public int AlumnoId { get; set; }
        public string Nombre { get; set; }
        public string Identidad { get; set; }
        public string Nivel { get; set; }
        public string Grado { get; set; }
        public string Seccion { get; set; }
        public decimal Pendiente { get; set; }
        public decimal Vencido { get; set; }
        public decimal Mora { get; set; }
        public int DiasAtraso { get; set; }
        public decimal SaldoFavor { get; set; }
        public System.Collections.Generic.List<CargoLoteViewModel> Cargos { get; set; } = new System.Collections.Generic.List<CargoLoteViewModel>();
        public System.Collections.Generic.List<PagoLoteViewModel> Pagos { get; set; } = new System.Collections.Generic.List<PagoLoteViewModel>();
    }

    public class CargoLoteViewModel
    {
        public string Concepto { get; set; }
        public int? Mes { get; set; }
        public int? Anio { get; set; }
        public string Observaciones { get; set; }
        public System.DateTime Vence { get; set; }
        public decimal Original { get; set; }
        public decimal Descuento { get; set; }
        public decimal Mora { get; set; }
        public decimal Total { get; set; }
        public decimal Pendiente { get; set; }
        public int DiasAtraso { get; set; }
    }

    public class PagoLoteViewModel
    {
        public System.DateTime Fecha { get; set; }
        public string Recibo { get; set; }
        public string FormaPago { get; set; }
        public decimal Monto { get; set; }
    }
}
