# Correo saliente y adjuntos (piezas compartidas)

## Correo
- Inyecte `ServicioCorreo` en el controller y llame: `await _correo.EnviarAsync(para, asunto, "<p>HTML</p>", "Origen legible", usuId, sensible: false);`
  El HTML se envuelve solo con la plantilla del colegio (nombre de Ajustes › Institución). `PlantillaCorreo.Boton(url, texto)` arma un botón.
- Nunca lanza error: devuelve `ResultadoCorreo` (`Enviado`, `EnPrueba` o `Error` + texto). Siempre queda registro en `app.tbCorreosSalida`.
- SMTP por variables de entorno: `GC_SMTP_HOST`, `GC_SMTP_PORT` (587), `GC_SMTP_USER`, `GC_SMTP_PASS`, `GC_SMTP_FROM`, `GC_SMTP_SSL` (`false` para apagarlo). Sin `GC_SMTP_HOST` = modo prueba: el correo solo se guarda con estado «En prueba».
- `sensible: true` para correos con enlace personal: al enviarse, el cuerpo se borra de la bandeja.
- Bandeja: Seguridad › Bandeja de correos (solo admin): ver, filtrar y «Reintentar envío».
- Por qué vive en el ADM y no en la API: la API no guarda credenciales de correo y el ADM ya conoce el nombre del colegio y la URL pública para armar enlaces.

## Adjuntos
- En el modal o ficha: `<partial name="_Adjuntos" model='new GESTION_COLEGIAL.UI.Models.AdjuntosModel { Entidad = "Gasto", EntidadId = Model.Gas_Id }' />` y al final `<script src="~/Content/js/adjuntos.js"></script>`.
  Si el modal abre registros distintos: `Adjuntos.establecer("#adjuntos-gasto", id)` (id 0 = «guarde primero»).
- Entidades: Pago, Gasto, Deposito, Permiso, Anuncio, Mensaje, Tarea. Para sumar una, una línea en `AlmacenAdjuntos.Permisos` (pantalla que permite ver y pantalla que permite editar). El permiso se decide en el servidor con la entidad guardada, nunca con lo que mande el navegador.
- Límite 5 MB; pdf, jpg, png, docx, xlsx (se revisa que el contenido corresponda a la extensión). Archivos en `App_Data/adjuntos/<entidad>/` (volumen en Docker); registro en `app.tbAdjuntos`. Quitar es borrado lógico.
- Rutas: `/adjuntos/listasync?entidad=&id=`, `/adjuntos/subirasync` (multipart), `/adjuntos/descargarasync?id=`, `/adjuntos/quitarasync`.
