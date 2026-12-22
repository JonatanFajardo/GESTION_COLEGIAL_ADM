using System;
using System.ComponentModel.DataAnnotations;

namespace GESTION_COLEGIAL.Business.Models
{
    /// <summary>
    /// Sección "Datos laborales" del formulario de empleado. El salario y la cuenta bancaria solo
    /// llegan (y solo se guardan) para quien tiene la pantalla "Ver datos salariales de empleados".
    /// </summary>
    public class EmpleadoLaboralViewModel
    {
        [Display(Name = "Fecha de ingreso")]
        [DisplayFormat(DataFormatString = "{0:yyyy-MM-dd}", ApplyFormatInEditMode = true)]
        public DateTime? Lab_FechaIngreso { get; set; }

        [StringLength(30)]
        [Display(Name = "Tipo de contrato")]
        public string Lab_TipoContrato { get; set; }

        [Range(0, 9999999, ErrorMessage = "El salario no es válido")]
        [Display(Name = "Salario base")]
        public decimal? Lab_SalarioBase { get; set; }

        [StringLength(100)]
        [Display(Name = "Contacto de emergencia")]
        public string Lab_ContactoNombre { get; set; }

        [StringLength(40)]
        [Display(Name = "Parentesco")]
        public string Lab_ContactoParentesco { get; set; }

        [StringLength(20)]
        [Display(Name = "Teléfono de emergencia")]
        public string Lab_ContactoTelefono { get; set; }

        [StringLength(60)]
        [Display(Name = "Banco")]
        public string Lab_Banco { get; set; }

        [StringLength(20)]
        [Display(Name = "Tipo de cuenta")]
        public string Lab_TipoCuenta { get; set; }

        [StringLength(30)]
        [Display(Name = "Número de cuenta")]
        public string Lab_NumeroCuenta { get; set; }
    }
}
