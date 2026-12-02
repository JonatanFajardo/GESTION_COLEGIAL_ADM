using System;
using System.Collections.Generic;

namespace GESTION_COLEGIAL.Business.Models
{
    /// <summary>Indicadores de la biblioteca (API Biblioteca/ResumenAsync).</summary>
    public class BibliotecaResumenViewModel
    {
        public int Titulos { get; set; }
        public int Ejemplares { get; set; }
        public int EnEstante { get; set; }
        public int Prestados { get; set; }
        public int Atrasados { get; set; }
        public int Apartados { get; set; }
        public int EnEspera { get; set; }
        public int MultasPendientes { get; set; }
        public decimal MontoMultasPendientes { get; set; }
        public int FueraDeServicio { get; set; }
    }

    /// <summary>Reglas de préstamo (una sola fila).</summary>
    public class BibliotecaReglasViewModel
    {
        public int Brg_DiasAlumno { get; set; } = 14;
        public int Brg_DiasEmpleado { get; set; } = 30;
        public int Brg_RenovacionesAlumno { get; set; } = 1;
        public int Brg_RenovacionesEmpleado { get; set; } = 2;
        public int Brg_MaxAlumno { get; set; } = 3;
        public int Brg_MaxEmpleado { get; set; } = 10;
        public int Brg_DiasApartado { get; set; } = 3;
        public decimal Brg_MultaDia { get; set; }
        public decimal? Brg_TopeMulta { get; set; }
        public DateTime? Brg_FechaModifica { get; set; }
        public string ModificadoPor { get; set; }
        public DateTime? FinAnioEscolar { get; set; }
    }

    /// <summary>Un préstamo, devolución o reserva de un alumno (ficha y portal).</summary>
    public class BibliotecaMovimientoViewModel
    {
        public string Tipo { get; set; }
        public int Id { get; set; }
        public string Titulo { get; set; }
        public string TipoTitulo { get; set; }
        public string Codigo { get; set; }
        public DateTime Fecha { get; set; }
        public DateTime? FechaLimite { get; set; }
        public DateTime? FechaDevolucion { get; set; }
        public int DiasAtraso { get; set; }
        public decimal Multa { get; set; }
        public string MultaEstado { get; set; }
        public string EstadoReserva { get; set; }
        public int? Posicion { get; set; }
    }

    /// <summary>Respuesta de toda escritura de la biblioteca.</summary>
    public class BibliotecaResultadoViewModel
    {
        public bool Ok { get; set; }
        public int Id { get; set; }
        public string Estado { get; set; }
        public string Detalle { get; set; }
        public decimal? Monto { get; set; }
        public DateTime? Fecha { get; set; }
        public int? Cantidad { get; set; }
        public string Mensaje { get; set; }
    }

    /// <summary>Lo que necesita cada página de la biblioteca (permisos, indicadores y reglas).</summary>
    public class BibliotecaPaginaViewModel
    {
        public string Seccion { get; set; }
        public bool PuedeVerCatalogo { get; set; }
        public bool PuedeAdministrar { get; set; }
        public bool PuedeMostrador { get; set; }
        public BibliotecaResumenViewModel Resumen { get; set; } = new BibliotecaResumenViewModel();
        public BibliotecaReglasViewModel Reglas { get; set; } = new BibliotecaReglasViewModel();
        public string Hoy { get; set; }
    }

    /// <summary>Pestaña «Biblioteca» de la ficha del alumno y sección del portal de padres.</summary>
    public class BibliotecaAlumnoViewModel
    {
        public int Alu_Id { get; set; }
        public bool PuedeMostrador { get; set; }
        public List<BibliotecaMovimientoViewModel> Movimientos { get; set; } = new List<BibliotecaMovimientoViewModel>();
    }
}
