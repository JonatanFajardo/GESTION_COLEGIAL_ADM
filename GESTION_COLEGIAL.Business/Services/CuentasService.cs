using GESTION_COLEGIAL.Business.Helpers;
using GESTION_COLEGIAL.Business.Models;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace GESTION_COLEGIAL.Business.Services
{
    /// <summary>Llamadas a la API de cuentas, correo saliente, adjuntos, accesos y bitácora (scripts 110 y 111).</summary>
    public class CuentasService
    {
        private static string Q(string valor) => Uri.EscapeDataString(valor ?? "");

        // ───── Enlaces de cuenta ─────
        public async Task<List<EnlaceCuentaViewModel>> SolicitarRecuperacionAsync(string identificador) =>
            await SendHttpClient.PostAsyncWithResponse<List<EnlaceCuentaViewModel>>("Cuentas/SolicitarRecuperacionAsync", new { Identificador = identificador }) ?? new();

        public Task<EnlaceInfoViewModel> ValidarEnlaceAsync(string token) =>
            SendHttpClient.PostAsyncWithResponse<EnlaceInfoViewModel>("Cuentas/ValidarEnlaceAsync", new { Token = token });

        public Task<ResultadoCuentaViewModel> RestablecerConEnlaceAsync(string token, string contrasena, string ip) =>
            SendHttpClient.PostAsyncWithResponse<ResultadoCuentaViewModel>("Cuentas/RestablecerConEnlaceAsync", new { Token = token, Contrasena = contrasena, IpCliente = ip });

        public Task<ResultadoCuentaViewModel> ActivarInvitacionAsync(string token, string usuario, string contrasena) =>
            SendHttpClient.PostAsyncWithResponse<ResultadoCuentaViewModel>("Cuentas/ActivarInvitacionAsync", new { Token = token, Usuario = usuario, Contrasena = contrasena });

        public Task<ResultadoCuentaViewModel> EnlaceDeUsuarioAsync(int usuId) =>
            SendHttpClient.PostAsyncWithResponse<ResultadoCuentaViewModel>("Cuentas/EnlaceDeUsuarioAsync", new { UsuId = usuId });

        public Task<ResultadoCuentaViewModel> InvitarAsync(int empId, int rolId) =>
            SendHttpClient.PostAsyncWithResponse<ResultadoCuentaViewModel>("Cuentas/InvitarAsync", new { EmpId = empId, RolId = rolId });

        public Task<ResultadoCuentaViewModel> BloquearAsync(int usuId, bool bloquear, string ip) =>
            SendHttpClient.PostAsyncWithResponse<ResultadoCuentaViewModel>("Cuentas/BloquearAsync", new { UsuId = usuId, Bloquear = bloquear, IpCliente = ip });

        // ───── Sesiones y accesos ─────
        public Task<OkViewModel> CerrarMiSesionAsync(int sesId) =>
            SendHttpClient.PostAsyncWithResponse<OkViewModel>("Cuentas/CerrarMiSesionAsync", new { SesId = sesId });

        public Task<OkViewModel> CerrarSesionAjenaAsync(int sesId, string ip) =>
            SendHttpClient.PostAsyncWithResponse<OkViewModel>("Cuentas/CerrarSesionAjenaAsync", new { SesId = sesId, IpCliente = ip });

        public Task<List<dynamic>> AccesosAsync(string desde, string hasta, string usuario, string resultado) =>
            SendHttpClient.GetAsync<dynamic>($"Cuentas/AccesosAsync?desde={Q(desde)}&hasta={Q(hasta)}&usuario={Q(usuario)}&resultado={Q(resultado)}");

        // ───── Bitácora ─────
        public Task<List<dynamic>> BitacoraBuscarAsync(string desde, string hasta, string usuId, string accion) =>
            SendHttpClient.GetAsync<dynamic>($"Bitacora/BuscarAsync?desde={Q(desde)}&hasta={Q(hasta)}&usuId={Q(usuId)}&accion={Q(accion)}");

        public Task<List<dynamic>> BitacoraAccionesAsync() => SendHttpClient.GetAsync<dynamic>("Bitacora/AccionesAsync");

        // ───── Correo saliente ─────
        public Task<OkViewModel> RegistrarCorreoAsync(string para, string asunto, string cuerpo, string estado, string error, string origen, int usuId, bool sensible) =>
            SendHttpClient.PostAsyncWithResponse<OkViewModel>("Correos/RegistrarAsync",
                new { Para = para, Asunto = asunto, Cuerpo = cuerpo, Estado = estado, Error = error, Origen = origen, UsuId = usuId, Sensible = sensible });

        public Task<List<CorreoSalidaViewModel>> ListarCorreosAsync(string estado) =>
            SendHttpClient.GetAsync<CorreoSalidaViewModel>("Correos/ListAsync?estado=" + Q(estado));

        public Task<CorreoSalidaViewModel> BuscarCorreoAsync(int id) =>
            SendHttpClient.GetSingleAsync<CorreoSalidaViewModel>("Correos/FindAsync?id=" + id);

        public Task<OkViewModel> ActualizarCorreoAsync(int corId, string estado, string error) =>
            SendHttpClient.PostAsyncWithResponse<OkViewModel>("Correos/ActualizarAsync", new { CorId = corId, Estado = estado, Error = error });

        // ───── Adjuntos ─────
        public Task<OkViewModel> RegistrarAdjuntoAsync(string entidad, int entidadId, string nombre, string ruta, string tipo, int tamano) =>
            SendHttpClient.PostAsyncWithResponse<OkViewModel>("Adjuntos/RegistrarAsync",
                new { Entidad = entidad, EntidadId = entidadId, Nombre = nombre, Ruta = ruta, Tipo = tipo, Tamano = tamano });

        public Task<List<AdjuntoViewModel>> ListarAdjuntosAsync(string entidad, int entidadId) =>
            SendHttpClient.GetAsync<AdjuntoViewModel>($"Adjuntos/ListAsync?entidad={Q(entidad)}&entidadId={entidadId}");

        public Task<AdjuntoViewModel> BuscarAdjuntoAsync(int id) =>
            SendHttpClient.GetSingleAsync<AdjuntoViewModel>("Adjuntos/FindAsync?id=" + id);

        public Task<OkViewModel> QuitarAdjuntoAsync(int adjId) =>
            SendHttpClient.PostAsyncWithResponse<OkViewModel>("Adjuntos/QuitarAsync", new { AdjId = adjId });

        // ───── Notificaciones y perfil ─────
        public Task<bool> MarcarTodasLeidasAsync(int usuId) =>
            SendHttpClient.PutAsync($"Notificaciones/MarcarTodasAsync?usuId={usuId}", new { usuId });

        public async Task<int> PerIdAsync(int usuId) =>
            (await SendHttpClient.GetSingleAsync<OkViewModel>("Perfil/PerIdAsync?usuId=" + usuId))?.Per_Id ?? 0;

        public Task<OkViewModel> GuardarImagenPerfilAsync(int usuId, string imagen) =>
            SendHttpClient.PostAsyncWithResponse<OkViewModel>("Perfil/ImagenAsync", new { UsuId = usuId, Imagen = imagen });
    }
}
