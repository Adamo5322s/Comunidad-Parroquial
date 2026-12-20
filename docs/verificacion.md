# Verificación y validación del primer corte
## Objetivo y alcance
Comprobar que las reglas de correo, acceso y existencias aceptan datos válidos y rechazan entradas incorrectas. Validar con tareas de secretaría que se puede filtrar el inventario y preparar un recordatorio sin guardarlo accidentalmente. Objetivo de aceptación de la ejecución local: 10 de 10 grupos aprobados, tres rechazos críticos con los estados esperados y cero errores de TypeScript. La validación con usuarios finales queda pendiente.

## Plan propuesto, en horas persona
| Actividad | Responsable | Estimación |
|---|---|---:|
| Alcance y datos de prueba | Adamo | 2 |
| Análisis estático y compilación | Adamo | 2 |
| Casos C# y manejo de errores | Jostin | 3 |
| Inventario, calendario y asistente | Jostin | 3 |
| Ensayo y revisión de evidencias | Ambos | 2 |
Son 12 horas persona estimadas, no un registro histórico de horas trabajadas.

## Reglas y evidencia
| Caso | Entrada válida | Entrada errónea | Aserción |
|---|---|---|---|
| 1 · Seguridad.Correo | Usuario@EXAMPLE.COM con espacios | sin-arroba | usuario@example.com o ErrorApi 400 |
| 3 · Seguridad.Administrador | admin | employee | El empleado genera ErrorApi 403 |
| 5 · Seguridad.Numero | stock 0 | stock −1 | Cero es válido. Se rechaza el negativo con 400 |

Rechaza ejecuta la operación y acepta solo el estado previsto. La excepción ausente o un estado distinto hacen fallar el caso. En producción el middleware de servidor/Program.cs convierte ErrorApi en JSON y su estado HTTP. Las pruebas verifican el error de dominio, no realizan llamadas HTTP. La capa de acceso contempla NpgsqlException. Una interrupción real de PostgreSQL no se simuló.

## Medición
- node verificar.cjs todo. Cinco grupos C# y cinco de interfaz pasaron. Tasa por grupo = 10 / 10 × 100. No mide cobertura de código. Las 20 consultas y 1260 combinaciones de redacción son subcasos y no se suman como grupos. Las combinaciones verifican enrutamiento del texto, no la calidad de las respuestas del modelo.
- node verificar.cjs estatico. tsc --noEmit encontró TS7016 en admin/page.tsx al importar secretario.js. Tras declarar el contrato en secretario.d.ts pasó de un error a cero.
- Compilación C# en Windows. Cero errores y ocho advertencias. CA1416 indica uso de funciones específicas de Windows y NU1900 una consulta de vulnerabilidades que no pudo completarse. Repetir la auditoría con acceso al servicio de NuGet.
- Para los límites y resultados ver estatico.txt y resultados.txt. No se evaluaron concurrencia, carga, caídas de la base ni aceptación formal. Las capturas usan datos ilustrativos.
- En vivo filtrar por agotados, probar una búsqueda sin coincidencias y limpiar los filtros. En el calendario pedir a Santi el recordatorio para mañana a las 9 am, comprobar título, fecha y hora y cancelar sin escribir datos.
