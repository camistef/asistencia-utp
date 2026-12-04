# Casos de prueba — Asistencia UTP

**Preparación:** ejecutar `npm run db:init` (datos de prueba) e iniciar con `npm start`.
Contraseña de todas las cuentas: `Utp2026!`.

**Columna "Resultado obtenido":** se llena al ejecutar cada prueba (✅ correcto / ❌ falla y qué pasó).
Las marcadas como *verificado* ya se probaron durante el desarrollo sin base de datos; las demás requieren MySQL encendido.

**Ejecución completa: 30 de noviembre de 2026.** Se usó una base de datos separada (`asistencia_utp_pruebas`, creada con `schema.sql` y `seed.sql`) para no alterar los datos reales. Los casos de servidor se ejecutaron con un script de pruebas HTTP; los de navegador (R-1 a R-4, R-11, N-3, N-4, N-6) con Chrome 158 y Edge 158 controlados por `puppeteer-core`. Resultado: **58 de 59 correctos**, 1 pendiente (N-5, Firefox no instalado) y 1 error encontrado y corregido (nombre del archivo de reportes).

## 1. Autenticación y roles (RF-9, RNF-3)

| # | Entrada / acción | Resultado esperado | Resultado obtenido |
|---|---|---|---|
| A-1 | Entrar a `/admin` sin iniciar sesión | Redirige a `/login` | ✅ 302 → /login |
| A-2 | Login con campos vacíos | Mensaje "Escribe tu usuario y contraseña." | ✅ 401 con el mensaje esperado |
| A-3 | Login `admin` / `Utp2026!` | Entra al Panel del administrador | ✅ Entra a /admin "Panel del administrador" |
| A-4 | Login `jperez` / `Utp2026!` | Entra a "Mis clases" | ✅ Entra a /docente "Mis clases" |
| A-5 | Login `admin` / `incorrecta` | "Usuario o contraseña incorrectos." (no dice cuál falló) | ✅ 401 "Usuario o contraseña incorrectos." (no dice cuál falló) |
| A-6 | 5 logins fallidos seguidos | El 6.º intento muestra "Demasiados intentos… espera 5 minutos" | ✅ El 6.º intento se bloquea aun con la contraseña correcta: "Demasiados intentos fallidos. Espera 5 minutos…" |
| A-7 | Con sesión de `jperez`, abrir `/admin/alumnos` | Página "Acceso denegado" (403) | ✅ 403 "Acceso denegado" |
| A-8 | Con sesión de `admin`, abrir `/docente` | Página "Acceso denegado" (403) | ✅ 403 "Acceso denegado" |
| A-9 | Quedarse inactivo más de `SESSION_MINUTOS` y recargar | Pide iniciar sesión de nuevo | ✅ Con `SESSION_MINUTOS=1`, tras 65 s sin actividad `/admin` → 302 /login |
| A-10 | Revisar la tabla `usuarios` en phpMyAdmin | `password_hash` empieza con `$2a$10$`; no hay contraseñas legibles | ✅ 4 cuentas con hash `$2a$10$…` de 60 caracteres; ninguna contraseña legible |
| A-11 | Botón "Salir" | Cierra sesión y vuelve al login; `/admin` vuelve a pedir login | ✅ Salir → /login; después `/admin` vuelve a pedir login (302) |

## 2. Gestión de alumnos, grupos y materias (RF-1, RF-2)

| # | Entrada / acción | Resultado esperado | Resultado obtenido |
|---|---|---|---|
| G-1 | Nuevo alumno `2026TI099`, "Prueba Uno", tarjeta `ABC123`, grupo TI-1A | "Alumno registrado." Aparece en la lista con grupo TI-1A | ✅ "Alumno registrado."; en la lista con TI-1A y tarjeta ABC123 |
| G-2 | Nuevo alumno con matrícula `2026TI001` (ya existe) | "Ya existe un alumno con esa matrícula." | ✅ Mensaje esperado |
| G-3 | Nuevo alumno con tarjeta `04A1B2C301` (ya asignada) | "Esa tarjeta ya está asignada a otro alumno." | ✅ Mensaje esperado |
| G-4 | Matrícula `12` (muy corta) o `ABC$%` | "Matrícula tiene un formato no válido." | ✅ "Matrícula tiene un formato no válido." con `12` y con `ABC$%` |
| G-5 | Editar alumno y cambiarle el grupo | Se guarda; la lista muestra el nuevo grupo | ✅ "Alumno actualizado."; la lista muestra TI-3B |
| G-6 | Buscar "Camila" en Alumnos | Solo aparece Camila Torres Esquivel | ✅ 1 resultado: Camila Torres Esquivel |
| G-7 | "Dar de baja" a un alumno | Estado "Baja"; la fila se ve gris | ✅ Estado "Baja" y fila gris |
| G-8 | Crear grupo `TI-1A` (ya existe) | "Ya existe un grupo con ese nombre." | ✅ Mensaje esperado |
| G-9 | Eliminar grupo TI-1A (tiene sesiones) | "No se puede eliminar porque tiene información relacionada…" | ✅ Mensaje esperado; el grupo sigue en la BD |
| G-10 | Crear grupo nuevo y eliminarlo | Se elimina correctamente | ✅ Grupo PRB-9Z creado y eliminado |
| G-11 | Grupo → Ver alumnos → agregar `2026ME030` | Aparece en la lista del grupo | ✅ 2026ME030 agregado a TI-1A y aparece en la lista del grupo |
| G-12 | Crear materia con clave `PRG-101` (existe) | "Ya existe una materia con esa clave." | ✅ Mensaje esperado |
| G-13 | Asignar a `rgarcia` TI-1A / Fundamentos de Programación (ya es de jperez) | "Esa materia ya tiene docente asignado en ese grupo." | ✅ Mensaje esperado |
| G-14 | Crear cuenta docente con contraseña de 5 caracteres | "Contraseña requiere mínimo 8 caracteres." | ✅ Mensaje esperado |
| G-15 | Admin intenta desactivar su propia cuenta | No aparece el botón; vía POST: "No puedes desactivar tu propia cuenta." | ✅ Sin botón para la propia cuenta; por POST: "No puedes desactivar tu propia cuenta."; sigue activa |

## 3. Registro de asistencia con tarjeta (RF-3 a RF-6, RNF-1)

Iniciar sesión como `jperez` → "Abrir sesión" en **TI-1A · Fundamentos de Programación**.

| # | Entrada (en el campo del lector + Enter) | Resultado esperado | Resultado obtenido |
|---|---|---|---|
| R-1 | `04A1B2C301` | 🟩 "Asistencia registrada." Ana Sofía Martínez Ruiz, matrícula y hora. Sonido de éxito. Contador +1 | ✅ Panel verde "Asistencia registrada." Ana Sofía, 2026TI001 y hora; contador +1 (Chrome y Edge) |
| R-2 | `04A1B2C301` otra vez | 🟨 "Ya tenía asistencia registrada a las HH:MM:SS." No se crea un segundo registro | ✅ Panel amarillo "Ya tenía asistencia registrada a las HH:MM:SS."; 1 solo registro en BD |
| R-3 | `FFFFFFFF` | 🟥 "Tarjeta no registrada. Acude con el administrador." | ✅ Panel rojo con el mensaje esperado |
| R-4 | `04A1B2C311` (alumno de TI-3B) | 🟥 "El alumno no pertenece a este grupo." con su nombre | ✅ Panel rojo "El alumno no pertenece a este grupo." Daniela Guzmán Peña |
| R-5 | `2026TI002` en modo lector (código de barras con matrícula) | 🟩 Registra a Luis Fernando Cárdenas Gil | ✅ Registra a Luis Fernando Cárdenas Gil |
| R-6 | Modo "Captura manual": `2026TI003` | 🟩 Registra a Valeria; en la lista aparece "(manual)" | ✅ Registra a Valeria; en la lista aparece "(manual)" |
| R-7 | Modo manual: `2026XX999` | 🟥 "No existe un alumno con esa matrícula." | ✅ Mensaje esperado |
| R-8 | Texto con símbolos `<script>` | 🟥 "Lectura no válida…" (no se procesa) | ✅ "Lectura no válida. Vuelve a pasar la tarjeta." (no se procesa) |
| R-9 | Leer 10 tarjetas seguidas rápido (01 a 10) | Las 10 se registran; el contador llega a 10/10 | ✅ 10 lecturas simultáneas: 7 nuevas + 3 ya registradas; contador 10/10 |
| R-10 | Tiempo mostrado en el panel en R-1 | "Respuesta en N ms", con N < 2000 (RNF-1) | ✅ Servidor 15 ms; ida y vuelta máx. 168 ms con 10 lecturas simultáneas (< 2000 ms) |
| R-11 | Hacer clic en cualquier parte de la página | El cursor regresa al campo del lector | ✅ Tras clic fuera del campo, el foco regresa a `#codigo` (Chrome y Edge) |
| R-12 | Intentar abrir otra sesión con una sesión abierta | "Ya tienes una sesión abierta. Ciérrala antes de abrir otra." | ✅ Mensaje esperado y regresa a la sesión abierta |
| R-13 | Cerrar la sesión y pasar una tarjeta (en otra pestaña que quedó abierta) | 🟥 "La sesión ya está cerrada…" y la página se recarga | ✅ "La sesión ya está cerrada. No se pueden registrar más asistencias."; la página se recarga a los 2.5 s |
| R-14 | Docente `mlopez` hace POST a la sesión de `jperez` | "La sesión de clase no existe." (no puede registrar en sesiones ajenas) | ✅ 404 "La sesión de clase no existe.", sin lista de alumnos |
| R-15 | API sin sesión iniciada | JSON 401 "Tu sesión expiró…" | ✅ 401 JSON "Tu sesión expiró. Vuelve a iniciar sesión." |
| R-16 | Revisar en BD `asistencias` tras R-1 | Fila con alumno, sesión, `fecha_hora` exacta y `metodo='tarjeta'` | ✅ Fila con alumno, sesión, `fecha_hora` igual a la mostrada y `metodo='tarjeta'` |

## 4. Consulta y reportes (RF-7, RF-8)

| # | Entrada / acción | Resultado esperado | Resultado obtenido |
|---|---|---|---|
| C-1 | `jperez` → Consulta sin filtros | Solo aparecen TI-1A Programación y TI-3B Bases de Datos | ✅ Solo TI-1A Fundamentos de Programación y TI-3B Bases de Datos |
| C-2 | `admin` → Consulta sin filtros | Aparecen todos los grupos y materias | ✅ Las 6 combinaciones grupo · materia |
| C-3 | Filtro Grupo TI-1A + Materia Programación | Solo esos registros; porcentajes por alumno | ✅ 10 alumnos, todos de TI-1A · Programación, con % |
| C-4 | Filtro Alumno "2026TI001" | Solo Ana Sofía, en sus materias | ✅ Solo Ana Sofía, en Programación y Álgebra Lineal |
| C-5 | Rango de fechas de un solo día con sesión | Sesiones = 1 por materia | ✅ Un solo día: todas las filas con Sesiones = 1 |
| C-6 | Rango sin sesiones | "No hay registros con estos filtros." | ✅ "No hay registros con estos filtros." |
| C-7 | Verificar porcentaje a mano: asistencias ÷ sesiones | Coincide con la columna %; < 80 % en rojo | ✅ 60 filas recalculadas a mano: todas coinciden; 12 debajo de 80 % en rojo |
| C-8 | Pestaña "Detalle por sesión" | Una fila por alumno y sesión con Presente/Falta | ✅ 395 filas alumno-sesión: 298 Presente, 97 Falta (sin hora de registro) |
| C-9 | Exportar PDF | Se descarga `asistencia_AAAA-MM-DD.pdf` con encabezado, filtros y tabla | ✅ PDF válido. ❌ Se encontró que el nombre usaba la fecha UTC (después de las 18:00 salía el día siguiente); corregido y verificado |
| C-10 | Exportar Excel | Se descarga `.xlsx` con hojas "Resumen" y "Detalle"; % con formato | ✅ `.xlsx` válido con hojas "Resumen" y "Detalle"; mismo ajuste de fecha que C-9 |
| C-11 | `jperez` modifica la URL `?grupo=3` (MEC-2A, no es suyo) | Tabla vacía (solo ve sus sesiones) | ✅ Tabla vacía |

## 5. Respaldo y compatibilidad (RNF-5, RNF-6)

| # | Entrada / acción | Resultado esperado | Resultado obtenido |
|---|---|---|---|
| N-1 | `npm run backup` | Se crea `backups/asistencia_utp_…sql` | ✅ Se creó `backups/asistencia_utp_pruebas_2026-11-30_2030.sql` (28 KB) |
| N-2 | Borrar una asistencia y restaurar el respaldo en phpMyAdmin | La asistencia vuelve a aparecer | ✅ Se borró una asistencia, se restauró el respaldo con `mysql` y volvió a aparecer |
| N-3 | Flujo R-1 a R-4 en **Chrome** | Funciona igual (colores, sonido, foco) | ✅ Chrome 158: colores, mensajes y foco correctos; sin errores en consola. El sonido se revisa a oído en la demo |
| N-4 | Flujo R-1 a R-4 en **Edge** | Funciona igual | ✅ Edge 158: igual que Chrome |
| N-5 | Flujo R-1 a R-4 en **Firefox** | Funciona igual | ⏳ Pendiente: Firefox no está instalado en el equipo de pruebas |
| N-6 | Pantalla de registro en ventana angosta (celular) | Se acomoda en una columna, sin desbordes | ✅ A 390 px: una sola columna, sin desbordes (ancho de página 390 = ventana) |

## Verificaciones hechas durante el desarrollo

- Sintaxis de todos los archivos JavaScript (`node --check`): sin errores.
- Las 18 combinaciones de vistas EJS se renderizaron con datos simulados sin errores, y el HTML de los mensajes se escapa.
- Servidor sin BD: `/login` 200, rutas protegidas 302 → `/login`, API 401 en JSON, 404 para rutas inexistentes.
- PDF y Excel generados con 70 filas simuladas: archivos válidos (firma `%PDF` y `PK`).

## Correcciones registradas

| Fecha | Problema encontrado | Corrección |
|---|---|---|
| 2026-11-26 | Sin MySQL, el mensaje de arranque salía vacío (`AggregateError` sin texto) | Se muestra el código de error y la indicación de encender MySQL en XAMPP |
| 2026-11-26 | (R-14) Un docente que enviaba una lectura a una sesión ajena recibía la lista de alumnos de esa sesión | Se verifica primero que la sesión sea del docente; si no, responde 404 sin datos |
| 2026-11-30 | (C-9, C-10) El nombre del PDF/Excel usaba la fecha UTC: después de las 18:00 en México salía con la fecha del día siguiente | `nombreArchivo()` en `src/routes/reportes.js` usa la fecha local; verificado: `asistencia_2026-11-30.pdf` a las 20:31 |
| 2026-11-30 | El campo de contraseña del login se marcaba en rojo antes de escribir | La regla CSS usa `:user-invalid`: solo se marca después de intentar enviar |
| | | |
