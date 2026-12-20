using ComunidadParroquial.Licencias;
using Microsoft.Win32;
using System.Net;
using System.Security.Cryptography;
using System.Text;

public sealed class LicenciaServidor
{
    readonly string archivo;
    readonly string publica;
    readonly HttpClient centro;
    readonly string direccionCentro;
    readonly SemaphoreSlim consulta = new(1, 1);
    ResultadoLicencia? ultimoEstado;
    string ultimaClave = "";
    DateTimeOffset proximaConsulta;
    readonly SemaphoreSlim escritura = new(1, 1);
    public string CodigoInstalacion { get; }

    public LicenciaServidor(IWebHostEnvironment entorno, IHttpClientFactory fabrica, IConfiguration configuracion)
    {
        centro = fabrica.CreateClient("licencias");
        direccionCentro = (configuracion["Licencias:DireccionCentro"] ?? "http://127.0.0.1:5090").TrimEnd('/');
        if (!Uri.TryCreate(direccionCentro, UriKind.Absolute, out var destino) || (destino.Scheme != "https" && !(destino.Scheme == "http" && destino.IsLoopback)))
            throw new InvalidOperationException("La dirección del centro debe usar HTTPS o localhost.");
        var carpeta = Path.Combine(entorno.ContentRootPath, "datos");
        Directory.CreateDirectory(carpeta);
        var identificador = Path.Combine(carpeta, "identificador-instalacion.txt");
        if (!File.Exists(identificador))
        {
            // CreateNew evita reemplazar la identidad si dos procesos arrancan juntos.
            try { using var salida = new StreamWriter(new FileStream(identificador, FileMode.CreateNew)); salida.Write(Guid.NewGuid().ToString("N")); }
            catch (IOException) when (File.Exists(identificador)) { }
        }
        var identidad = File.ReadAllText(identificador).Trim();
        if (!Guid.TryParseExact(identidad, "N", out _)) throw new InvalidOperationException("El identificador de instalación no es válido. Restaura su copia de seguridad.");
        var equipo = Environment.MachineName;
        if (OperatingSystem.IsWindows())
            equipo = Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Cryptography", "MachineGuid", null)?.ToString()
                ?? throw new InvalidOperationException("No se pudo leer el identificador de esta PC.");
        CodigoInstalacion = "CP-" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(equipo + "|" + identidad)));
        archivo = Path.Combine(carpeta, "licencia-parroquial.licencia");
        using var recurso = typeof(LicenciaServidor).Assembly.GetManifestResourceStream("Licencia.ClavePublica")
            ?? throw new InvalidOperationException("Falta la clave pública de verificación.");
        using var lector = new StreamReader(recurso);
        publica = lector.ReadToEnd();
    }

    async Task<System.Text.Json.Nodes.JsonObject> ConsultarCentro(string ruta, object contenido)
    {
        try
        {
            using var respuesta = await centro.PostAsJsonAsync(direccionCentro + "/api/" + ruta, contenido);
            var datos = await respuesta.Content.ReadFromJsonAsync<System.Text.Json.Nodes.JsonObject>()
                ?? throw new ErrorApi("El centro devolvió una respuesta vacía.", 503);
            if (!respuesta.IsSuccessStatusCode) throw new ErrorApi(datos["error"]?.ToString() ?? "No se pudo validar la licencia.", (int)respuesta.StatusCode);
            return datos;
        }
        catch (Exception fallo) when (fallo is HttpRequestException or TaskCanceledException or System.Text.Json.JsonException)
        { throw new ErrorApi("No se pudo conectar con el centro de licencias. Revisa la conexión y vuelve a intentarlo.", 503); }
    }

    public async Task<ResultadoLicencia> EstadoAsync()
    {
        try
        {
            if (!File.Exists(archivo)) return new(false, "Pega tu clave para activar la parroquia.");
            if (new FileInfo(archivo).Length > 8192) return new(false, "El archivo de licencia no es válido.");
            var clave = await File.ReadAllTextAsync(archivo);
            var local = FormatoLicencia.Verificar(clave, publica, CodigoInstalacion, DateTimeOffset.UtcNow);
            if (!local.Activa || local.Datos is null || !local.Datos.Identificador.StartsWith("central-")) return local;
            await consulta.WaitAsync();
            try
            {
                if (clave == ultimaClave && ultimoEstado is not null && DateTimeOffset.UtcNow < proximaConsulta) return ultimoEstado;
                try
                {
                    var respuesta = await ConsultarCentro("verificaciones", new { licencia = clave, codigoInstalacion = CodigoInstalacion });
                    ultimoEstado = respuesta["activa"]?.GetValue<bool>() == true ? local : new(false, "El centro no confirmó la licencia.");
                }
                catch (ErrorApi fallo) { ultimoEstado = new(false, fallo.Message); }
                ultimaClave = clave;
                proximaConsulta = DateTimeOffset.UtcNow.AddSeconds(ultimoEstado.Activa ? 30 : 5);
                return ultimoEstado;
            }
            finally { consulta.Release(); }
        }
        catch (IOException) { return new(false, "No se pudo leer la licencia. Revisa los permisos de la carpeta datos."); }
        catch (UnauthorizedAccessException) { return new(false, "No se pudo leer la licencia. Revisa los permisos de la carpeta datos."); }
    }

    public async Task<object> ResumenAsync()
    {
        var estado = await EstadoAsync();
        return new { activa = estado.Activa, mensaje = estado.Mensaje, codigoInstalacion = CodigoInstalacion,
            parroquia = estado.Datos?.Parroquia, vencimientoUtc = estado.Datos?.VencimientoUtc,
            permanente = estado.Activa && estado.Datos?.VencimientoUtc is null };
    }

    public async Task Activar(string clave)
    {
        await escritura.WaitAsync();
        try
        {
            string licencia;
            if (clave.Trim().StartsWith("CP1.", StringComparison.Ordinal)) licencia = clave.Trim();
            else
            {
                if (clave.Length > 128) throw new ErrorApi("La clave es demasiado larga. Revisa que hayas pegado solo la clave de activación.");
                var respuesta = await ConsultarCentro("activaciones", new { clave, codigoInstalacion = CodigoInstalacion });
                licencia = respuesta["licencia"]?.ToString() ?? "";
            }
            var resultado = FormatoLicencia.Verificar(licencia, publica, CodigoInstalacion, DateTimeOffset.UtcNow);
            if (!resultado.Activa) throw new ErrorApi(resultado.Mensaje);
            if (resultado.Datos!.Identificador.StartsWith("central-"))
                await ConsultarCentro("verificaciones", new { licencia, codigoInstalacion = CodigoInstalacion });
            var temporal = archivo + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try { await File.WriteAllTextAsync(temporal, licencia); File.Move(temporal, archivo, true); }
            finally { if (File.Exists(temporal)) File.Delete(temporal); }
            ultimaClave = ""; ultimoEstado = null;
        }
        finally { escritura.Release(); }
    }

    public static bool EsSolicitudLocal(HttpContext contexto) =>
        contexto.Connection.RemoteIpAddress is { } direccion && IPAddress.IsLoopback(direccion) &&
        (contexto.Request.Host.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase) ||
         IPAddress.TryParse(contexto.Request.Host.Host, out var host) && IPAddress.IsLoopback(host));
}
