# Yuliana Protto · Pilates Studio

Sitio estático responsive para GitHub Pages. Interfaz pública, portal de alumnas y panel de administración. En modo sin Supabase se muestra una demostración claramente señalizada con datos ficticios locales.

## Presentación sin base de datos

La portada ofrece accesos directos al portal de alumnas y al panel de administración; también se puede usar `?demo=alumna` o `?demo=admin`. Los ejemplos incluyen una recuperación disponible, pagos ficticios y solicitudes. Se puede reiniciar la demostración desde el panel. No ingresar datos reales. El modo prueba no requiere Supabase ni modifica otros proyectos.

## Puesta en marcha

1. GitHub → Settings → Pages → Deploy from a branch → main / (root).
2. En el proyecto Supabase elegido, revisar primero que no existan tablas o funciones `yp_*` y ejecutar `supabase/schema.sql` en SQL Editor. La migración usa objetos con prefijo `yp_` en public y funciones privilegiadas en el esquema no expuesto `yp_private`. No cambia las tablas de otros sistemas.
3. Verificar que el Data API está habilitado. La migración establece permisos y RLS explícitos.
4. En `config.js` configurar la URL del proyecto y su clave **publicable**. No subir claves secretas, contraseñas ni datos de alumnas al repositorio.
5. Auth → URL Configuration: agregar `https://allggames.github.io/studioyp/` a las Redirect URLs. Si se comparte Supabase con otra app, conservar su Site URL y sus URLs existentes. Revisar las plantillas de correo.
6. Registrar la cuenta que administrará el estudio, confirmar su correo y ejecutar la instrucción comentada al final del SQL con el correo exacto.
7. Crear en el admin los horarios, cupos y planes reales. Los valores de muestra no se insertan en Supabase.

## Reglas iniciales (editables)
- Turnos fijos: una alumna solicita el horario y administración lo aprueba o asigna, sujeto al cupo.
- Se generan las próximas ocho semanas al abrir la agenda.
- Cancelaciones: 6 horas mínimas de aviso y 30 días de vigencia del crédito, modificables desde Ajustes.
- Recuperaciones: una por crédito, sujetas a cupo y vigencia.
- Pagos: registro manual de abonos; no se procesan cobros en línea.

Los datos de demostración se guardan únicamente en el navegador y nunca se sincronizan con la base real. La portada usa una imagen ilustrativa generada, no una foto real del estudio.

Supabase JS 2.121.0 (UMD) se incluye con licencia MIT en assets; no se necesitan dependencias para servir el sitio.


## Reglas acordadas para la presentación
- Cancelación con 5 horas de aviso para generar recuperación.
- Recuperación dentro de la semana (lunes a domingo) de la clase original; se solicita y queda pendiente de aprobación.
- Administración puede registrar una recuperación o reprogramación manual, respetando cupos y semana.
- Abono por mes calendario: 1 vez por semana $45.000; 2 veces $60.000; 3 veces $68.000; 4 veces $74.000; todos los días $80.000.
- Pago del 1 al 5 sin recargo; del 6 al 10 +10%; desde el 11 +15% no acumulativos. El recargo del comprobante se registra al enviarlo; el abono vencido impide nuevas solicitudes/reservas después del 10, no impide registrar el pago.
- Aviso de no continuidad antes del fin del mes, con revisión por administración. Si se asistió en el nuevo mes, se registra para revisión de cobro de la clase (importe individual no definido, baja manual).
- Clases personalizadas para dos personas, $20.000 por hora y horarios a convenir.
- Aviso simulado de WhatsApp, comprobantes ficticios y calendario de asistencia. El número se puede configurar para abrir un mensaje preparado.
- Cupos y horarios de muestra, todavía no definidos por el estudio. Los aranceles son los informados por el estudio; la demo no procesa pagos reales.

**Importante:** estas reglas adicionales funcionan en la demostración local. Antes de configurar producción, actualizar y probar el esquema SQL, las políticas de seguridad/RPC, Auth y el almacenamiento de archivos privados, y configurar el servicio de WhatsApp para envío automático. No activar una base real con el esquema anterior sin esa revisión.

## Gestión ampliada (demostración local)
- Resumen con indicadores calculados a partir de los datos ficticios: alumnas activas, abonos aprobados del mes, ocupación de reservas y abonos pendientes.
- Edición de horarios futuros, cupos y duración, cierre de fechas por feriados/vacaciones y reapertura sin perder turnos fijos. Se conservan reservas históricas y se generan las próximas ocho semanas sin crear cobros. Los cierres no crean créditos automáticamente.
- Registro y edición manual de alumnas, vista previa de su portal, control de abonos por mes, lista de espera con asignación manual y rechazo de comprobantes con motivo.
- Avisos internos de vencimiento, solicitudes, pagos, recuperaciones y cambios de horario. Se muestran y guardan localmente; no son notificaciones push ni WhatsApp automático.
- Personalización de la portada mediante foto de prueba de hasta 600 KB, video mediante URL HTTPS MP4/WebM o archivo local de hasta 1 MB, descripción, contacto, datos de transferencia y avisos generales; reglas de recuperación y planes editables.
- Todo lo anterior es local al navegador; no hay cuentas reales, sincronización ni datos privados en el repositorio. Para producción en un proyecto Supabase independiente se requieren migraciones, RLS, Auth, almacenamiento privado, pruebas de concurrencia y servicios de notificaciones.
- Segunda etapa pendiente: Mercado Pago y PWA; configuración segura y base de datos de producción. El estudio tendrá una única administradora; no se requieren permisos de instructoras.

## Ficha individual de alumnas (demostración)
- Desde Alumnas o Control de abonos, abrir Ver ficha: datos, turnos, asistencias con filtros, pagos, recuperaciones, observaciones de uso interno e historial. La ficha usa los registros existentes, no una copia.
- Las observaciones de prueba admiten alta, edición y eliminación, y no se renderizan en el portal de alumna. No son confidenciales en una app local: no cargar datos reales ni sensibles hasta implementar Auth y RLS en un proyecto propio.
- El historial registra cambios nuevos de alta, datos, turnos, asistencias, pagos, recuperaciones, continuidad y observaciones, sin inventar fechas anteriores ni incluir el contenido de notas. Es un registro local demostrativo, no una auditoría resistente a modificaciones.
- Conserva los datos ficticios de versiones anteriores del navegador; el botón Reiniciar demo restablece los ejemplos.

## Reportes y archivos Excel (demostración)
- Administración → Reportes: filtrar por alumna y mes, previsualizar registros de alumnas, asistencias y pagos; descargar un Excel individual o un consolidado con hojas Resumen, Alumnas, Asistencias y Pagos. Desde la ficha, Exportar ficha descarga las mismas hojas limitadas a esa alumna.
- El listado de alumnas muestra el estado actual, incluso si se consulta un período histórico. El filtro mensual se aplica a asistencias y pagos; estos últimos se agrupan por mes de abono, no por fecha de cobro.
- Los archivos son XLSX Office Open XML generados en el navegador sin dependencias externas. Fechas e importes son celdas tipadas, con encabezados fijos y filtros; los textos se guardan como texto, no como fórmulas.
- No se incluyen fotos, contraseñas, archivos de comprobantes ni observaciones privadas. Los archivos son reportes, no un respaldo completo restaurable. No cargar ni exportar datos reales antes de la implementación segura en Supabase.


## Operaciones adicionales (demostración local)
- Actividad: historial unificado de fichas y cambios nuevos de horarios, planes, bloqueos, configuración, clases personalizadas y cierres. Filtros por mes, categoría y texto. No es una auditoría inalterable, no se reconstruyen eventos previos y no guarda contraseñas ni contenido de notas.
- Cierre mensual: vista provisoria durante el mes; al terminar, guardar una versión de los totales, conservar anteriores si cambian registros y descargar Excel. Se agrupa por período de abono y fecha de clase personalizada, no por movimiento bancario. Los cierres no bloquean el mes; no reconstruyen la deuda histórica con los planes actuales.
- Personalizadas: dos alumnas activas distintas, horario futuro sin solapamiento con clases grupales ni otras personalizadas, importe total editable (referencia $20.000 por hora), pago manual y asistencia individual al terminar. Se visualizan en agenda y cronograma de alumna, sin consumir abono ni generar recuperaciones. Las cancelaciones mantienen pagos y requieren gestionar devoluciones fuera del sistema de prueba. Los importes se incluyen en cierres, separados de abonos grupales. Los reportes de abonos originales permanecen sin cambios.
- Todo se mantiene en el almacenamiento de demostración del navegador; no se modifica Supabase ni otros proyectos. No usar datos reales hasta implementar producción.

## Disponibilidad, WhatsApp y uso móvil (demostración)
- Disponibilidad distingue cupo de inscripción fija semanal y cupo de una sesión futura. Filtrar por estado, día o fecha; fechas fuera de las 8 semanas generadas muestran aviso. Las clases personalizadas aparecen separadas.
- WhatsApp permite elegir alumna, tipo de mensaje y mes de referencia, editar el texto, copiarlo y abrir un borrador con número internacional verificado manualmente. No se envían mensajes ni se registra como enviado. Utilizar números de prueba propios o autorizados, nunca datos reales en la demo.
- Navegación agrupada en escritorio y accesos frecuentes + menú Más en celular. Formularios, métricas, tablas y calendario adaptados para pantallas pequeñas.
- PWA: manifest, iconos, botón Instalar app y service worker de alcance exclusivo /studioyp/. La caché contiene solo la página sin conexión y su icono. No guarda peticiones a API, perfiles, pagos o páginas del portal. Requiere conexión para entrar; la instalación depende del navegador.
- Si se evalúa alojar Pilates temporalmente en otro proyecto Supabase, se necesita un esquema específico, grants mínimos, RLS por alumna/administración, Auth y almacenamiento con aislamiento verificado, y estrategia de migración de usuarios y archivos. Un esquema no es una instancia independiente; Auth, cuotas y recursos siguen compartidos. La demo no se conecta al proyecto de otra aplicación. No modificar ni desplegar el esquema SQL inicial como producción hasta una revisión completa.
