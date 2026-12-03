using System.Collections.Generic;

namespace GESTION_COLEGIAL.Business.Models
{
    /// <summary>Un elemento fijo del horario (recreo, almuerzo, formación, acto cívico).</summary>
    public class HorarioElementoViewModel
    {
        public int Hel_Id { get; set; }
        public int Ani_Id { get; set; }
        public int Anio { get; set; }
        public string Hel_Nombre { get; set; }
        public string Hel_Tipo { get; set; }
        /// <summary>"1,2,3,4,5" (1 = lunes).</summary>
        public string Hel_Dias { get; set; }
        public string DiasTexto { get; set; }
        public string Hel_HoraInicio { get; set; }
        public string Hel_HoraFin { get; set; }
        public int MinInicio { get; set; }
        public int MinFin { get; set; }
        public string Hel_Alcance { get; set; }
        public int? Niv_Id { get; set; }
        public int? Sea_Id { get; set; }
        public int? Mda_Id { get; set; }
        public string Hel_Color { get; set; }
        public string Hel_Icono { get; set; }
        public bool Hel_Activo { get; set; }
        public string AlcanceTexto { get; set; }
        public string TurnoTexto { get; set; }
        public int ClasesEnChoque { get; set; }
    }

    /// <summary>Lo que manda el formulario para crear o cambiar un elemento. El usuario lo pone el servidor.</summary>
    public class HorarioElementoGuardarViewModel
    {
        public int? Hel_Id { get; set; }
        public int Ani_Id { get; set; }
        public string Hel_Nombre { get; set; }
        public string Hel_Tipo { get; set; }
        public string Hel_Dias { get; set; }
        public string Hel_HoraInicio { get; set; }
        public string Hel_HoraFin { get; set; }
        public string Hel_Alcance { get; set; }
        public int? Niv_Id { get; set; }
        public int? Sea_Id { get; set; }
        public int? Mda_Id { get; set; }
        public string Hel_Color { get; set; }
        public string Hel_Icono { get; set; }
        public bool Hel_Activo { get; set; } = true;
        public int? Usuario { get; set; }
        /// <summary>true = guardar aunque queden clases encima (se mostró la lista y se confirmó).</summary>
        public bool ConfirmarClases { get; set; }
    }

    /// <summary>Clase del horario que quedaría encima de un elemento fijo (API HorarioElementos/AfectadasAsync).</summary>
    public class HorarioElementoClaseAfectadaViewModel
    {
        public int Hor_Id { get; set; }
        public string Dia { get; set; }
        public string HoraInicio { get; set; }
        public string HoraFin { get; set; }
        public string Materia { get; set; }
        public string Docente { get; set; }
        public string Grado { get; set; }
        public string Seccion { get; set; }
        public string Turno { get; set; }
        public int Total { get; set; }
    }

    public class HorarioElementoEliminarViewModel
    {
        public int Hel_Id { get; set; }
        public int? Usuario { get; set; }
    }

    public class HorarioElementoOpcionViewModel
    {
        public int Id { get; set; }
        public string Texto { get; set; }
        public bool Marca { get; set; }
    }

    public class HorarioElementoSeccionViewModel
    {
        public int Sea_Id { get; set; }
        public int Niv_Id { get; set; }
        public int Cun_Id { get; set; }
        public int Sec_Id { get; set; }
        public int Mda_Id { get; set; }
    }

    public class HorarioElementoChoqueViewModel
    {
        public int Hel_Id { get; set; }
        public string Hel_Nombre { get; set; }
        public string Hel_HoraInicio { get; set; }
        public string Hel_HoraFin { get; set; }
    }

    public class HorarioElementoResultadoViewModel
    {
        public bool Ok { get; set; }
        public int Id { get; set; }
        public int ClasesEnChoque { get; set; }
        public string Mensaje { get; set; }
    }

    /// <summary>Elementos del año y secciones para pintarlos en "Consultar horarios".</summary>
    public class HorarioElementosVisorViewModel
    {
        public List<HorarioElementoViewModel> Elementos { get; set; } = new List<HorarioElementoViewModel>();
        public List<HorarioElementoSeccionViewModel> Secciones { get; set; } = new List<HorarioElementoSeccionViewModel>();
    }

    /// <summary>Una franja del horario del hijo en el portal: clase o elemento fijo.</summary>
    public class PortalHorarioViewModel
    {
        /// <summary>clase | elemento</summary>
        public string Tipo { get; set; }
        public int Dia_Id { get; set; }
        public int MinInicio { get; set; }
        public int MinFin { get; set; }
        public string Titulo { get; set; }
        public string Detalle { get; set; }
        public string Aula { get; set; }
        public string Color { get; set; }
        public string Icono { get; set; }
        public string Subtipo { get; set; }
    }
}
