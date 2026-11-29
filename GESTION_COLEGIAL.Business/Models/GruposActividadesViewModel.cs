using System;

namespace GESTION_COLEGIAL.Business.Models
{
    /// <summary>Año lectivo para elegir (API GruposActividades/AniosAsync).</summary>
    public class GrupoAnioViewModel
    {
        public int Ani_Id { get; set; }
        public int Ani_Anio { get; set; }
        public string Ani_Nombre { get; set; }
        public byte Ani_Estado { get; set; }
        public bool EsActivo { get; set; }
    }

    /// <summary>Empleado que puede dirigir un grupo.</summary>
    public class GrupoEmpleadoViewModel
    {
        public int Emp_Id { get; set; }
        public string Nombre { get; set; }
        public string Cargo { get; set; }
    }

    /// <summary>
    /// Un grupo del listado. Gru_Tipo: club | deporte | arte | comite | otro.
    /// Nivel: 1 solo ve · 2 gestiona miembros · 3 además edita el grupo.
    /// </summary>
    public class GrupoViewModel
    {
        public int Gru_Id { get; set; }
        public int Ani_Id { get; set; }
        public string Gru_Tipo { get; set; }
        public string Gru_Nombre { get; set; }
        public string Gru_Descripcion { get; set; }
        public int? Emp_Id { get; set; }
        public string Responsable { get; set; }
        public string Gru_Horario { get; set; }
        public string Gru_Lugar { get; set; }
        public int? Gru_Cupo { get; set; }
        public bool Gru_Restringido { get; set; }
        public bool Gru_EsActivo { get; set; }
        public bool Gru_ReglaReprobadas { get; set; }
        public decimal? Gru_ReglaPromedioMin { get; set; }
        public bool Gru_ReglaDisciplina { get; set; }
        public int Miembros { get; set; }
        public int NoElegibles { get; set; }
        public byte Nivel { get; set; }
    }

    /// <summary>Un grupo con el parcial que usa la elegibilidad (ParcialTexto vacío = ninguno publicado).</summary>
    public class GrupoDetalleViewModel
    {
        public int Gru_Id { get; set; }
        public int Ani_Id { get; set; }
        public int Ani_Anio { get; set; }
        public byte Ani_Estado { get; set; }
        public string Gru_Tipo { get; set; }
        public string Gru_Nombre { get; set; }
        public string Gru_Descripcion { get; set; }
        public int? Emp_Id { get; set; }
        public string Responsable { get; set; }
        public string Gru_Horario { get; set; }
        public string Gru_Lugar { get; set; }
        public int? Gru_Cupo { get; set; }
        public bool Gru_Restringido { get; set; }
        public bool Gru_EsActivo { get; set; }
        public bool Gru_ReglaReprobadas { get; set; }
        public decimal? Gru_ReglaPromedioMin { get; set; }
        public bool Gru_ReglaDisciplina { get; set; }
        public int Miembros { get; set; }
        public byte Nivel { get; set; }
        public string ParcialTexto { get; set; }
        public decimal NotaMinima { get; set; }
    }

    /// <summary>Miembro de un grupo. Elegible, Motivo y las cifras solo existen para los activos.</summary>
    public class GrupoMiembroViewModel
    {
        public int Gmi_Id { get; set; }
        public int Alu_Id { get; set; }
        public string Alumno { get; set; }
        public string Identidad { get; set; }
        public string Ubicacion { get; set; }
        public string Gmi_Papel { get; set; }
        public DateTime Gmi_FechaAlta { get; set; }
        public DateTime? Gmi_FechaBaja { get; set; }
        public string Gmi_MotivoBaja { get; set; }
        public bool? Elegible { get; set; }
        public string Motivo { get; set; }
        public int? Reprobadas { get; set; }
        public decimal? Promedio { get; set; }
        public int? CasosAbiertos { get; set; }
        public string Aviso { get; set; }
    }

    public class GrupoAlumnoBuscadoViewModel
    {
        public int Alu_Id { get; set; }
        public string Alumno { get; set; }
        public string Identidad { get; set; }
        public string Ubicacion { get; set; }
    }

    /// <summary>Un grupo de un alumno (pestaña de su ficha).</summary>
    public class GrupoDeAlumnoViewModel
    {
        public int Gru_Id { get; set; }
        public string Gru_Nombre { get; set; }
        public string Gru_Tipo { get; set; }
        public int Ani_Anio { get; set; }
        public string Gmi_Papel { get; set; }
        public DateTime Gmi_FechaAlta { get; set; }
        public DateTime? Gmi_FechaBaja { get; set; }
        public string Responsable { get; set; }
        public string Gru_Horario { get; set; }
        public string Gru_Lugar { get; set; }
        public bool Gru_Restringido { get; set; }
        public bool Gru_EsActivo { get; set; }
        public bool? Elegible { get; set; }
        public string Motivo { get; set; }
    }

    /// <summary>Una actividad de un hijo en el portal de padres.</summary>
    public class GrupoPortalViewModel
    {
        public int Gru_Id { get; set; }
        public string Gru_Nombre { get; set; }
        public string Gru_Tipo { get; set; }
        public int Ani_Anio { get; set; }
        public string Gmi_Papel { get; set; }
        public DateTime Gmi_FechaAlta { get; set; }
        public DateTime? Gmi_FechaBaja { get; set; }
        public string Responsable { get; set; }
        public string Gru_Horario { get; set; }
        public string Gru_Lugar { get; set; }
        public string Gru_Descripcion { get; set; }
        public bool Gru_EsActivo { get; set; }
    }

    /// <summary>Respuesta de las escrituras de la API. Omitidos solo viene al copiar grupos.</summary>
    public class GrupoResultadoViewModel
    {
        public bool Ok { get; set; }
        public int Id { get; set; }
        public string Estado { get; set; }
        public int? Omitidos { get; set; }
        public string Mensaje { get; set; }
    }

    /// <summary>Quién escribe y qué puede; los calcula el ADM con la sesión y la API los vuelve a fijar.</summary>
    public abstract class GrupoEscritorViewModel
    {
        public int? UsuId { get; set; }
        public int? EmpId { get; set; }
        public bool PuedeEditar { get; set; }
        public bool PuedeMiembros { get; set; }
        public bool VerRestringidos { get; set; }
    }

    public class GrupoGuardarViewModel : GrupoEscritorViewModel
    {
        public int? Gru_Id { get; set; }
        public int Ani_Id { get; set; }
        public string Gru_Tipo { get; set; }
        public string Gru_Nombre { get; set; }
        public string Gru_Descripcion { get; set; }
        public int? Emp_Id { get; set; }
        public string Gru_Horario { get; set; }
        public string Gru_Lugar { get; set; }
        public int? Gru_Cupo { get; set; }
        public bool Gru_Restringido { get; set; }
        public bool Gru_EsActivo { get; set; } = true;
        public bool Gru_ReglaReprobadas { get; set; }
        public decimal? Gru_ReglaPromedioMin { get; set; }
        public bool Gru_ReglaDisciplina { get; set; }
    }

    public class GrupoEliminarViewModel : GrupoEscritorViewModel
    {
        public int Gru_Id { get; set; }
    }

    public class GrupoCopiarViewModel : GrupoEscritorViewModel
    {
        public int Ani_Origen { get; set; }
        public int Ani_Destino { get; set; }
    }

    public class GrupoMiembroAgregarViewModel : GrupoEscritorViewModel
    {
        public int Gru_Id { get; set; }
        public int Alu_Id { get; set; }
        public string Gmi_Papel { get; set; }
        public DateTime? Gmi_FechaAlta { get; set; }
    }

    public class GrupoMiembroPapelViewModel : GrupoEscritorViewModel
    {
        public int Gmi_Id { get; set; }
        public string Gmi_Papel { get; set; }
    }

    public class GrupoMiembroQuitarViewModel : GrupoEscritorViewModel
    {
        public int Gmi_Id { get; set; }
        public DateTime? Gmi_FechaBaja { get; set; }
        public string Motivo { get; set; }
    }
}
