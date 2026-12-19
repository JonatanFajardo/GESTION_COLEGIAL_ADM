using GESTION_COLEGIAL.UI.Filters;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.UI.Controllers
{
    /// <summary>
    /// Ayudas compartidas por las pantallas de caja: vista previa del abono repartido solo
    /// y opciones en cascada Nivel → Grado → Sección (solo lo que tiene alumnos activos).
    /// </summary>
    public class CajaCobrosController : CajaBaseController
    {
        /// <summary>Cómo se repartiría un abono entre los cargos pendientes del alumno (del más viejo al más nuevo).</summary>
        [SessionManager("Crear pagos")]
        public async Task<ActionResult> PrevisualizarAbonoAsync(int alumnoId, decimal monto)
        {
            if (alumnoId <= 0) return RechazoCaja("Elija el alumno.");
            if (monto <= 0) return RechazoCaja("El monto debe ser mayor que cero.");
            return RespuestaCaja(await caja.GetAsync($"PrevisualizarAbonoAsync?alumnoId={alumnoId}&monto={monto.ToString(System.Globalization.CultureInfo.InvariantCulture)}"));
        }

        /// <summary>Niveles; con nivel, sus grados; con grado, sus secciones.</summary>
        [SessionManager("Pagos masivos|Estados de cuenta en lote|Crear pagos|Crear cuentas por cobrar")]
        public async Task<ActionResult> OpcionesAsync(int? nivelId = null, int? gradoId = null)
        {
            string q = "AudienciaOpcionesAsync?" + (nivelId.HasValue ? "nivelId=" + nivelId.Value + "&" : "") + (gradoId.HasValue ? "gradoId=" + gradoId.Value : "");
            return RespuestaCaja(await caja.GetAsync(q.TrimEnd('&', '?')));
        }
    }
}
