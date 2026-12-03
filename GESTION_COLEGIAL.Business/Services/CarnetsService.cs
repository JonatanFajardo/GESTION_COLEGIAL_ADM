using GESTION_COLEGIAL.Business.Extensions;
using GESTION_COLEGIAL.Business.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services
{
    /// <summary>Carnets y etiquetas para imprimir (API Carnets): los alumnos matriculados del año activo o los que se pidan.</summary>
    public class CarnetsService
    {
        private const string Base = "Carnets/";

        /// <summary>Alumnos matriculados (activos) en el año lectivo activo.</summary>
        public async Task<List<CarnetAlumnoViewModel>> MatriculadosAsync() =>
            (await ApiRequests.ListAsync<CarnetAlumnoViewModel>($"{Base}AlumnosAsync"))?.ToList()
            ?? new List<CarnetAlumnoViewModel>();

        /// <summary>Un alumno con su ubicación del año activo (o la que tiene si no está matriculado); null si no existe.</summary>
        public async Task<CarnetAlumnoViewModel> UnoAsync(int aluId) =>
            (await ApiRequests.ListAsync<CarnetAlumnoViewModel>($"{Base}AlumnosAsync?ids={aluId}"))?.FirstOrDefault();
    }
}
