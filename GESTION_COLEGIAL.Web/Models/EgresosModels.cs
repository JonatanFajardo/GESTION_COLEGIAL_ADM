namespace GESTION_COLEGIAL.UI.Models
{
    // Pantallas de Gastos, Depósitos al banco y Presupuesto: lo que la vista necesita saber de la sesión.

    public class GastosIndexViewModel
    {
        public bool PuedeRegistrar { get; set; }
        public bool PuedeCerrarMes { get; set; }
        public bool VeNomina { get; set; }
        public bool VeOtrosIngresos { get; set; }
        public bool PuedeRegistrarIngresos { get; set; }
        public string Hoy { get; set; }
        public int Anio { get; set; }
    }

    public class DepositosBancoIndexViewModel
    {
        public bool PuedeRegistrar { get; set; }
        public bool PuedeAdministrar { get; set; }
        public bool PuedeSaldoInicial { get; set; }
        public string Hoy { get; set; }
    }

    public class PresupuestoIndexViewModel
    {
        public bool PuedeEditar { get; set; }
        public bool VeGastos { get; set; }
        public int Anio { get; set; }
        public int AnioActual { get; set; }
    }
}
