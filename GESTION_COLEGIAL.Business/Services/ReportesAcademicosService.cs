using GESTION_COLEGIAL.Business.Extensions;
using GESTION_COLEGIAL.Business.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services
{
    /// <summary>
    /// Reportes académicos para Dirección (API ReportesAcademicos, scripts 113 y 114): cumplimiento del pase de
    /// lista, notas raras, ranking de promedios, informe de progreso y alumnos por sección. Solo lectura.
    /// </summary>
    public class ReportesAcademicosService
    {
        private const string Base = "ReportesAcademicos/";

        private static string Fecha(DateTime d) => d.ToString("yyyy-MM-dd");

        private static string Opcional(string nombre, int? valor) => valor.HasValue && valor.Value > 0 ? $"&{nombre}={valor.Value}" : "";

        private static async Task<List<T>> Lista<T>(string url) =>
            (await ApiRequests.ListAsync<T>(url))?.ToList() ?? new List<T>();

        public Task<List<DocentePaseListaViewModel>> DocentesPaseListaAsync(DateTime desde, DateTime hasta, int? nivId, int? cunId,
                                                                           int? seaId, int? empId, string estado) =>
            Lista<DocentePaseListaViewModel>($"{Base}DocentesPaseListaAsync?desde={Fecha(desde)}&hasta={Fecha(hasta)}"
                + Opcional("nivId", nivId) + Opcional("cunId", cunId) + Opcional("seaId", seaId) + Opcional("empId", empId)
                + (string.IsNullOrWhiteSpace(estado) ? "" : "&estado=" + Uri.EscapeDataString(estado)));

        public Task<List<DocenteResumenViewModel>> DocentesResumenAsync(DateTime desde, DateTime hasta, int? nivId, int? cunId, int? seaId, int? empId) =>
            Lista<DocenteResumenViewModel>($"{Base}DocentesResumenAsync?desde={Fecha(desde)}&hasta={Fecha(hasta)}"
                + Opcional("nivId", nivId) + Opcional("cunId", cunId) + Opcional("seaId", seaId) + Opcional("empId", empId));

        public Task<List<DocenteOpcionViewModel>> DocentesAsync(int anio) =>
            Lista<DocenteOpcionViewModel>($"{Base}DocentesAsync?anio={anio}");

        public Task<List<SeccionReporteViewModel>> SeccionesAsync(int aniId) =>
            Lista<SeccionReporteViewModel>($"{Base}SeccionesAsync?aniId={aniId}");

        public Task<List<AlumnoSeccionViewModel>> AlumnosSeccionAsync(int seaId) =>
            Lista<AlumnoSeccionViewModel>($"{Base}AlumnosSeccionAsync?seaId={seaId}");

        public Task<List<NotaRaraViewModel>> NotasRarasAsync(int anio, int semId, int pacId) =>
            Lista<NotaRaraViewModel>($"{Base}NotasRarasAsync?anio={anio}&semId={semId}&pacId={pacId}");

        public Task<List<RankingPromedioViewModel>> RankingAsync(int anio, int? semId, int? pacId, int? nivId, int? cunId, int? seaId) =>
            Lista<RankingPromedioViewModel>($"{Base}RankingAsync?anio={anio}" + Opcional("semId", semId) + Opcional("pacId", pacId)
                + Opcional("nivId", nivId) + Opcional("cunId", cunId) + Opcional("seaId", seaId));

        public Task<List<DesgloseRangoViewModel>> DesgloseAsync(int anio, int? semId, int? pacId, int? nivId, int? cunId, int? seaId) =>
            Lista<DesgloseRangoViewModel>($"{Base}DesgloseAsync?anio={anio}" + Opcional("semId", semId) + Opcional("pacId", pacId)
                + Opcional("nivId", nivId) + Opcional("cunId", cunId) + Opcional("seaId", seaId));

        public Task<List<ProgresoFilaViewModel>> ProgresoAsync(int anio, int semId, int pacId, int seaId, int? aluId) =>
            Lista<ProgresoFilaViewModel>($"{Base}ProgresoAsync?anio={anio}&semId={semId}&pacId={pacId}&seaId={seaId}" + Opcional("aluId", aluId));
    }
}
