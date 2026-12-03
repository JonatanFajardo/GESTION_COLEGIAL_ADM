using System;
using System.Collections.Generic;

namespace GESTION_COLEGIAL.Business.Models
{
    /// <summary>Plantilla de carta a padres (API CartasPadres).</summary>
    public class CartaPlantillaViewModel
    {
        public int Cpl_Id { get; set; }
        public string Cpl_Nombre { get; set; }
        public string Cpl_Asunto { get; set; }
        public string Cpl_Cuerpo { get; set; }
        /// <summary>La plantilla usa el saldo pendiente: solo la genera quien puede ver cuentas por cobrar.</summary>
        public bool Cpl_UsaSaldo { get; set; }
        public DateTime Cpl_Fecha { get; set; }
    }

    public class CartaPlantillaGuardarViewModel
    {
        public int? Cpl_Id { get; set; }
        public string Cpl_Nombre { get; set; }
        public string Cpl_Asunto { get; set; }
        public string Cpl_Cuerpo { get; set; }
        public int? Usuario { get; set; }
    }

    public class CartaEliminarViewModel
    {
        public int Cpl_Id { get; set; }
        public int? Usuario { get; set; }
    }

    public class CartaOpcionViewModel
    {
        public int Id { get; set; }
        public string Nombre { get; set; }
    }

    /// <summary>Un alumno con lo necesario para llenar sus cartas. Saldo vacío si no se puede ver.</summary>
    public class CartaDestinatarioViewModel
    {
        public int Alu_Id { get; set; }
        public string Alu_Nombre { get; set; }
        public string Alu_Identidad { get; set; }
        public string Nivel { get; set; }
        public string Grado { get; set; }
        public string Seccion { get; set; }
        public string Curso { get; set; }
        public string Estado { get; set; }
        public string Encargado { get; set; }
        public string Encargado_Identidad { get; set; }
        public string Encargado_Telefono { get; set; }
        public decimal? Saldo { get; set; }
        public int? Cuotas { get; set; }
    }

    public class CartaItemViewModel
    {
        public int Alu_Id { get; set; }
        public string Asunto { get; set; }
        public string Cuerpo { get; set; }
    }

    public class CartasRegistrarViewModel
    {
        public Guid Cae_Lote { get; set; }
        public int Cpl_Id { get; set; }
        public List<CartaItemViewModel> Cartas { get; set; } = new List<CartaItemViewModel>();
        public int? Usuario { get; set; }
        public bool PuedeVerSaldo { get; set; }
    }

    /// <summary>Una carta del historial (sin su texto).</summary>
    public class CartaEmitidaViewModel
    {
        public int Cae_Id { get; set; }
        public Guid Cae_Lote { get; set; }
        public string Cae_Plantilla { get; set; }
        public int Alu_Id { get; set; }
        public string Alu_Nombre { get; set; }
        public string Grado { get; set; }
        public string Seccion { get; set; }
        public string Cae_Asunto { get; set; }
        public bool Cae_ConSaldo { get; set; }
        public DateTime Cae_Fecha { get; set; }
        public string Cae_UsuarioNombre { get; set; }
        public int Cae_TotalLote { get; set; }
    }

    /// <summary>Una carta emitida con su texto. Cae_Bloqueada: usó el saldo y el usuario no puede verlo.</summary>
    public class CartaLoteViewModel
    {
        public int Cae_Id { get; set; }
        public Guid Cae_Lote { get; set; }
        public string Cae_Plantilla { get; set; }
        public int Alu_Id { get; set; }
        public string Alu_Nombre { get; set; }
        public DateTime Cae_Fecha { get; set; }
        public string Cae_UsuarioNombre { get; set; }
        public bool Cae_Bloqueada { get; set; }
        public string Cae_Asunto { get; set; }
        public string Cae_Cuerpo { get; set; }
    }
}
