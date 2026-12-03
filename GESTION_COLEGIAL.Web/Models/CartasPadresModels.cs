using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;

namespace GESTION_COLEGIAL.UI.Models
{
    /// <summary>Un campo que se escribe entre llaves en la plantilla y se cambia por el dato de cada alumno.</summary>
    public class CartaCampo
    {
        public string Clave { get; set; }
        public string Etiqueta { get; set; }
        /// <summary>Usa el saldo: solo se llena para quien puede ver cuentas por cobrar.</summary>
        public bool UsaSaldo { get; set; }
    }

    /// <summary>Campos, limpieza del texto y armado de la carta de cada alumno.</summary>
    public static class CartaTextos
    {
        public const int MaxAlumnos = 500;

        public static readonly CartaCampo[] Campos =
        {
            new CartaCampo { Clave = "alumno", Etiqueta = "Alumno" },
            new CartaCampo { Clave = "identidad", Etiqueta = "Identidad del alumno" },
            new CartaCampo { Clave = "nivel", Etiqueta = "Nivel" },
            new CartaCampo { Clave = "grado", Etiqueta = "Grado" },
            new CartaCampo { Clave = "seccion", Etiqueta = "Sección" },
            new CartaCampo { Clave = "curso", Etiqueta = "Curso" },
            new CartaCampo { Clave = "encargado", Etiqueta = "Encargado" },
            new CartaCampo { Clave = "identidad_encargado", Etiqueta = "Identidad del encargado" },
            new CartaCampo { Clave = "saldo_pendiente", Etiqueta = "Saldo pendiente", UsaSaldo = true },
            new CartaCampo { Clave = "cuotas_pendientes", Etiqueta = "Cuotas pendientes", UsaSaldo = true },
            new CartaCampo { Clave = "fecha", Etiqueta = "Fecha de hoy" },
            new CartaCampo { Clave = "anio", Etiqueta = "Año" },
            new CartaCampo { Clave = "colegio", Etiqueta = "Nombre del colegio" },
            new CartaCampo { Clave = "ciudad", Etiqueta = "Ciudad" },
        };

        private static readonly Regex Campo = new Regex(@"\{([a-z_]+)\}", RegexOptions.Compiled);
        private static readonly Regex Etiqueta = new Regex(@"<(/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>", RegexOptions.Compiled);
        private static readonly Regex Bloques = new Regex(@"<(script|style)\b[^>]*>.*?</\1\s*>|<!--.*?-->", RegexOptions.Compiled | RegexOptions.Singleline | RegexOptions.IgnoreCase);
        private static readonly HashSet<string> Permitidas = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            { "p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "div", "h3" };
        private static readonly CultureInfo Cultura = new CultureInfo("es-HN");

        /// <summary>Deja solo texto con formato simple (negrita, cursiva, listas, títulos); sin atributos ni scripts.</summary>
        public static string Limpiar(string html)
        {
            if (string.IsNullOrWhiteSpace(html)) return "";
            string origen = Bloques.Replace(html, "");
            var sb = new StringBuilder();
            int pos = 0;
            foreach (Match m in Etiqueta.Matches(origen))
            {
                sb.Append(Texto(origen.Substring(pos, m.Index - pos)));
                string nombre = m.Groups[2].Value.ToLowerInvariant();
                if (Permitidas.Contains(nombre))
                    sb.Append(nombre == "br" ? "<br>" : "<" + m.Groups[1].Value + nombre + ">");
                pos = m.Index + m.Length;
            }
            sb.Append(Texto(origen.Substring(pos)));
            string s = sb.ToString();
            return s.Trim();
        }

        // Un "<" suelto es texto, no puede abrir una etiqueta.
        private static string Texto(string t) => t.Replace("<", "&lt;");

        /// <summary>Texto de un asunto: sin etiquetas ni saltos.</summary>
        public static string LimpiarAsunto(string asunto) =>
            Regex.Replace(Regex.Replace(asunto ?? "", "<[^>]*>", ""), @"\s+", " ").Trim();

        /// <summary>Campos que se escribieron mal (no existen), sin repetir.</summary>
        public static List<string> CamposDesconocidos(params string[] textos)
        {
            var validos = new HashSet<string>(Campos.Select(c => c.Clave));
            return textos.Where(t => t != null).SelectMany(t => Campo.Matches(t).Cast<Match>().Select(m => m.Groups[1].Value))
                .Where(c => !validos.Contains(c)).Distinct().ToList();
        }

        public static bool UsaSaldo(params string[] textos) =>
            textos.Where(t => t != null).Any(t => Campo.Matches(t).Cast<Match>()
                .Any(m => Campos.Any(c => c.UsaSaldo && c.Clave == m.Groups[1].Value)));

        public static string Dinero(decimal v) => "L " + v.ToString("N2", Cultura);

        public static string FechaLarga(DateTime d) => d.ToString("d 'de' MMMM 'de' yyyy", Cultura);

        private static string Dato(string valor, string alterno = "________________") =>
            string.IsNullOrWhiteSpace(valor) ? alterno : valor.Trim();

        /// <summary>Datos de un alumno para llenar los campos. Sin permiso de saldo, esos campos quedan en blanco.</summary>
        public static Dictionary<string, string> Valores(CartaDestinatarioViewModel a, string colegio, string ciudad, DateTime hoy, bool puedeVerSaldo)
        {
            return new Dictionary<string, string>
            {
                ["alumno"] = Dato(a.Alu_Nombre),
                ["identidad"] = Dato(a.Alu_Identidad),
                ["nivel"] = Dato(a.Nivel),
                ["grado"] = Dato(a.Grado),
                ["seccion"] = Dato(a.Seccion),
                ["curso"] = Dato(a.Curso),
                ["encargado"] = Dato(a.Encargado, "Padre, madre o encargado(a)"),
                ["identidad_encargado"] = Dato(a.Encargado_Identidad),
                ["saldo_pendiente"] = puedeVerSaldo ? Dinero(a.Saldo ?? 0) : "________________",
                ["cuotas_pendientes"] = puedeVerSaldo ? (a.Cuotas ?? 0).ToString(Cultura) : "____",
                ["fecha"] = FechaLarga(hoy),
                ["anio"] = hoy.Year.ToString(Cultura),
                ["colegio"] = Dato(colegio),
                ["ciudad"] = Dato(ciudad),
            };
        }

        /// <summary>Cambia cada {campo} por su valor. En HTML los valores se escapan para que no puedan meter etiquetas.</summary>
        public static string Sustituir(string texto, Dictionary<string, string> valores, bool html)
        {
            if (string.IsNullOrEmpty(texto)) return "";
            return Campo.Replace(texto, m =>
                valores.TryGetValue(m.Groups[1].Value, out var v) ? (html ? WebUtility.HtmlEncode(v) : v) : m.Value);
        }

        /// <summary>Alumno inventado para la vista previa del editor de plantillas.</summary>
        public static CartaDestinatarioViewModel Ejemplo() => new CartaDestinatarioViewModel
        {
            Alu_Id = 0, Alu_Nombre = "María Fernanda López Pineda", Alu_Identidad = "0801-2010-00000", Nivel = "Educación básica",
            Grado = "Séptimo", Seccion = "A", Curso = "Primer Ciclo", Estado = "Activo", Encargado = "José Antonio López",
            Encargado_Identidad = "0801-1980-00000", Saldo = 1700m, Cuotas = 2
        };
    }

    /// <summary>La carta lista para el papel (la usan la vista previa y la impresión).</summary>
    public class CartaImpresa
    {
        public string Institucion { get; set; }
        public string Direccion { get; set; }
        public string Ciudad { get; set; }
        public DateTime Fecha { get; set; }
        public string Asunto { get; set; }
        /// <summary>HTML ya limpio y con los campos llenos.</summary>
        public string Cuerpo { get; set; }
        public string Alumno { get; set; }
        public bool EsVistaPrevia { get; set; }
    }

    public class CartasIndexViewModel
    {
        public bool PuedeEditar { get; set; }
        public bool PuedeVerSaldo { get; set; }
        public CartaCampo[] Campos { get; set; } = CartaTextos.Campos;
    }

    public class CartaImprimirViewModel
    {
        public List<CartaImpresa> Cartas { get; set; } = new List<CartaImpresa>();
        public int Bloqueadas { get; set; }
        public int Total { get; set; }
        public bool EsUna { get; set; }
        public string Plantilla { get; set; }
        public DateTime? Fecha { get; set; }
        public string Usuario { get; set; }
        public bool Nueva { get; set; }
    }

    public class CartaVistaPreviaRequest
    {
        public int PlantillaId { get; set; }
        public int AluId { get; set; }
        /// <summary>Solo editores: texto sin guardar del editor.</summary>
        public string Asunto { get; set; }
        public string Cuerpo { get; set; }
    }

    public class CartaGenerarRequest
    {
        public int PlantillaId { get; set; }
        public List<int> AluIds { get; set; }
    }
}
