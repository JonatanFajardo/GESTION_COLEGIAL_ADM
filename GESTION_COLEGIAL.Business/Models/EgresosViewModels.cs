using System;

namespace GESTION_COLEGIAL.Business.Models
{
    // Gastos, depósitos al banco y presupuesto (API Egresos). Usuario lo pone el ADM con la sesión
    // (y la API lo vuelve a poner con el usuario firmado).

    /// <summary>Respuesta de toda escritura. Confirmar = el monto pasa del efectivo sin depositar: reenviar con Confirmado.</summary>
    public class EgresoResultadoViewModel
    {
        public bool Ok { get; set; }
        public int Id { get; set; }
        public string Estado { get; set; }
        public string Mensaje { get; set; }
        public bool Confirmar { get; set; }
    }

    public abstract class EgresoEscritorViewModel
    {
        public int? Usuario { get; set; }
    }

    public class CategoriaGastoGuardarViewModel : EgresoEscritorViewModel
    {
        public int Cga_Id { get; set; }
        public string Cga_Codigo { get; set; }
        public string Cga_Nombre { get; set; }
        public string Cga_Descripcion { get; set; }
        public bool Cga_EsActiva { get; set; } = true;
    }

    public class GastoGuardarViewModel : EgresoEscritorViewModel
    {
        public int Gas_Id { get; set; }
        public int Cga_Id { get; set; }
        public int Fpa_Id { get; set; }
        public DateTime? Gas_Fecha { get; set; }
        public decimal Gas_Monto { get; set; }
        public string Gas_Descripcion { get; set; }
        public string Gas_Proveedor { get; set; }
        public string Gas_Factura { get; set; }
        public string Gas_Referencia { get; set; }
        public string Gas_Nota { get; set; }
        public bool Confirmado { get; set; }
    }

    public class EgresoAnularViewModel : EgresoEscritorViewModel
    {
        public int Id { get; set; }
        public string Motivo { get; set; }
    }

    public class CuentaBancoGuardarViewModel : EgresoEscritorViewModel
    {
        public int Cba_Id { get; set; }
        public string Cba_Banco { get; set; }
        public string Cba_Numero { get; set; }
        public string Cba_Nombre { get; set; }
        public bool Cba_EsActiva { get; set; } = true;
    }

    public class DepositoGuardarViewModel : EgresoEscritorViewModel
    {
        public int Cba_Id { get; set; }
        public DateTime? Dep_Fecha { get; set; }
        public decimal Dep_Monto { get; set; }
        public string Dep_Referencia { get; set; }
        public string Dep_Nota { get; set; }
        public bool Confirmado { get; set; }
    }

    /// <summary>Tipo: G = categoría de gasto · I = concepto de pago.</summary>
    public class PresupuestoGuardarViewModel : EgresoEscritorViewModel
    {
        public int Anio { get; set; }
        public string Tipo { get; set; }
        public int RefId { get; set; }
        public decimal Monto { get; set; }
        public string Nota { get; set; }
        /// <summary>Vacío = monto del año; 1 a 4 = monto de ese trimestre.</summary>
        public int? Trimestre { get; set; }
    }

    /// <summary>Saldo inicial de efectivo sin depositar: fecha, monto y motivo (se registra una sola vez).</summary>
    public class SaldoInicialGuardarViewModel : EgresoEscritorViewModel
    {
        public DateTime? Fecha { get; set; }
        public decimal Monto { get; set; }
        public string Motivo { get; set; }
    }

    public class PresupuestoQuitarViewModel : EgresoEscritorViewModel
    {
        public int Pre_Id { get; set; }
    }

    public class MesContableCambiarViewModel : EgresoEscritorViewModel
    {
        public int Anio { get; set; }
        public int Mes { get; set; }
        public bool Cerrar { get; set; }
        public string Motivo { get; set; }
    }
}
