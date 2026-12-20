# Comunidad Parroquial
UTEQ · 5.º Software B · Verificación y Validación de Software  
Adamo Valdiviezo y Jostin Velez · Docente Cordero Bazurto José Steven

El portal informa sobre artículos y actividades. Secretaría gestiona inventarios, agenda y anuncios. Santi propone recordatorios que requieren confirmación.

## Repetir la evaluación
Desde la raíz del repositorio con Node.js 24, npm y SDK .NET 10 o posterior con el entorno de ejecución .NET 10 instalado.

```sh
npm ci --prefix frontend
node verificar.cjs estatico
node verificar.cjs criticas
node verificar.cjs todo
```

El modo criticas ejecuta los grupos 1, 3 y 5 del archivo tests/Program.cs. Para mostrarlos por separado ejecutar `dotnet run --project tests/Pruebas.csproj -- 1`, cambiando el último argumento por 3 o 5. El proceso termina con error ante una aserción fallida. Las pruebas se ejecutan con ejemplos locales, sin PostgreSQL ni cuentas reales. Resultados de referencia en docs/.

## Código y compilación
- frontend/src contiene el portal y el panel de React, TypeScript y JavaScript. frontend/semilla.json contiene datos ilustrativos.
- servidor contiene la API ASP.NET Core. licencias contiene código compartido y solo la clave pública para la verificación.
- base-datos/ComunidadPostgreSQL.sql define el esquema. El script de reinicio de usuarios es destructivo y no forma parte de las pruebas.
- tests contiene los casos y su configuración. Los grupos de Santi y anuncios usan las funciones del código fuente en un entorno de prueba, sin llamadas a Ollama.

```sh
npm run build --prefix frontend
dotnet build servidor/Parroquia.Local.csproj
```

La compilación web escribe en servidor/wwwroot. Para la demostración completa se utiliza la instalación configurada de ADEXVAL. Esta copia académica no contiene la base real, archivos de activación, claves privadas, centro de licencias, tokens ni configuración de correo real. La instancia completa requiere la base de datos, la licencia y configuración privada de cada instalación. Para exponer no ejecutar scripts de reinicio ni migración.

[Plan, mediciones y excepciones](docs/verificacion.md)
