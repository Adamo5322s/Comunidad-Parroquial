using System.Globalization;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;

public sealed class CorreoAlta(IHttpClientFactory clientes, IConfiguration config, IWebHostEnvironment entorno)
{
    string Remitente => config["Correo:Remitente"] ?? "parroquia@example.org";
    const string Autoridad = "https://login.microsoftonline.com/consumers/oauth2/v2.0/";
    const string Permisos = "offline_access https://graph.microsoft.com/Mail.Send https://graph.microsoft.com/User.Read";
    readonly SemaphoreSlim bloqueo = new(1, 1);
    readonly byte[] secreto = RandomNumberGenerator.GetBytes(32);
    readonly Dictionary<string, Pendiente> pendientes = new();
    DateTimeOffset siguienteEnvio;
    string Archivo => Path.Combine(entorno.ContentRootPath, "datos", "outlook-correo.dpapi");
    string Cliente => config["CorreoAlta:Cliente"] ?? throw new ErrorApi("Falta configurar el correo de alta en ADEXVAL.", 503);
    sealed record Pendiente(string Id, string Correo, byte[] Huella, DateTimeOffset Vence, int Intentos);

    byte[] Huella(string id, string codigo) => HMACSHA256.HashData(secreto, Encoding.UTF8.GetBytes(id + ":" + codigo));

    public async Task<string> Enviar(string correo, string finalidad = "alta", bool enviar = true)
    {
        await bloqueo.WaitAsync();
        try
        {
            if (DateTimeOffset.UtcNow < siguienteEnvio)
                throw new ErrorApi("Espera un minuto antes de solicitar otro código.", 429);
            siguienteEnvio = DateTimeOffset.UtcNow.AddMinutes(1);
            var id = Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
            var codigo = RandomNumberGenerator.GetInt32(1_000_000).ToString("D6", CultureInfo.InvariantCulture);
            foreach (var vencido in pendientes.Where(p => p.Value.Vence <= DateTimeOffset.UtcNow).Select(p => p.Key).ToArray())
                pendientes.Remove(vencido);
            if (!enviar) return id;
            using var http = clientes.CreateClient("correo-alta");
            var token = await Renovar(http);
            http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
            using var respuesta = await http.PostAsJsonAsync("https://graph.microsoft.com/v1.0/me/sendMail", new
            {
                message = new
                {
                    subject = finalidad == "alta" ? "Confirma tu correo en Comunidad Parroquial" : "Recupera tu contraseña de Comunidad Parroquial",
                    body = new { contentType = "Text", content = $"Tu código de confirmación es {codigo}. Vence en 10 minutos." },
                    toRecipients = new[] { new { emailAddress = new { address = correo } } }
                },
                saveToSentItems = true
            });
            if (!respuesta.IsSuccessStatusCode)
                throw new ErrorApi("Outlook no aceptó el envío. Revisa la autorización de correo en ADEXVAL.", 503);
            pendientes[finalidad + ":" + correo] = new(id, correo, Huella(id, codigo), DateTimeOffset.UtcNow.AddMinutes(10), 0);
            return id;
        }
        finally { bloqueo.Release(); }
    }

    public async Task Confirmar(string id, string correo, string codigo, string finalidad = "alta")
    {
        await bloqueo.WaitAsync();
        try
        {
            var clave = finalidad + ":" + correo;
            if (!pendientes.TryGetValue(clave, out var vigente) || vigente.Id != id || vigente.Correo != correo || vigente.Vence <= DateTimeOffset.UtcNow || vigente.Intentos >= 5)
                throw new ErrorApi("Solicita un nuevo código de confirmación para este correo.", 400);
            if (!CryptographicOperations.FixedTimeEquals(vigente.Huella, Huella(id, codigo)))
            {
                pendientes[clave] = vigente with { Intentos = vigente.Intentos + 1 };
                throw new ErrorApi("El código de correo es incorrecto.", 400);
            }
            pendientes.Remove(clave);
        }
        finally { bloqueo.Release(); }
    }

    public async Task Autorizar()
    {
        using var http = clientes.CreateClient("correo-alta");
        var (_, inicio) = await Pedir(http, "devicecode", new() { ["client_id"] = Cliente, ["scope"] = Permisos });
        if (inicio["device_code"] is null)
        {
            var error = inicio["error"]?.GetValue<string>() ?? "sin código";
            var codigo = inicio["error_codes"]?.AsArray().FirstOrDefault()?.ToString();
            throw new InvalidOperationException($"Microsoft no inició la autorización ({error}{(codigo is null ? "" : $", AADSTS{codigo}")}). Verifica el ID de cliente y los flujos públicos.");
        }
        Console.WriteLine("Abre " + inicio["verification_uri"] + " e introduce el código " + inicio["user_code"] + ".");
        Console.WriteLine("Inicia sesión como " + Remitente + ".");
        var intervalo = inicio["interval"]?.GetValue<int>() ?? 5;
        var vence = DateTimeOffset.UtcNow.AddSeconds(inicio["expires_in"]!.GetValue<int>());
        while (DateTimeOffset.UtcNow < vence)
        {
            await Task.Delay(TimeSpan.FromSeconds(intervalo));
            var (ok, respuesta) = await Pedir(http, "token", new()
            {
                ["client_id"] = Cliente,
                ["grant_type"] = "urn:ietf:params:oauth:grant-type:device_code",
                ["device_code"] = inicio["device_code"]!.GetValue<string>()
            });
            if (ok)
            {
                http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", respuesta["access_token"]!.GetValue<string>());
                var perfil = await http.GetFromJsonAsync<JsonObject>("https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName");
                if (!new[] { perfil?["mail"]?.ToString(), perfil?["userPrincipalName"]?.ToString() }.Contains(Remitente, StringComparer.OrdinalIgnoreCase))
                    throw new InvalidOperationException("Microsoft autorizó otra cuenta. Vuelve a iniciar sesión con el remitente configurado.");
                Guardar(respuesta["refresh_token"]!.GetValue<string>());
                Console.WriteLine("Outlook autorizado para enviar el correo de alta.");
                return;
            }
            var error = respuesta["error"]?.ToString();
            if (error == "slow_down") intervalo += 5;
            else if (error != "authorization_pending") throw new InvalidOperationException("Microsoft rechazó la autorización: " + error);
        }
        throw new InvalidOperationException("Venció el código de autorización. Ejecuta el asistente nuevamente.");
    }

    async Task<string> Renovar(HttpClient http)
    {
        if (!File.Exists(Archivo)) throw new ErrorApi("Primero autoriza Outlook en ADEXVAL.", 503);
        string refresh;
        try { refresh = Encoding.UTF8.GetString(ProtectedData.Unprotect(await File.ReadAllBytesAsync(Archivo), null, DataProtectionScope.CurrentUser)); }
        catch (CryptographicException) { throw new ErrorApi("Vuelve a autorizar Outlook con la cuenta Windows que ejecuta la web.", 503); }
        var (ok, datos) = await Pedir(http, "token", new()
        {
            ["client_id"] = Cliente,
            ["grant_type"] = "refresh_token",
            ["refresh_token"] = refresh,
            ["scope"] = Permisos
        });
        if (!ok) throw new ErrorApi("Microsoft no renovó la autorización. Vuelve a autorizar Outlook en ADEXVAL.", 503);
        if (datos["refresh_token"] is { } nuevo) Guardar(nuevo.GetValue<string>());
        return datos["access_token"]!.GetValue<string>();
    }

    void Guardar(string refresh)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(Archivo)!);
        var temporal = Archivo + "." + Guid.NewGuid().ToString("N");
        try
        {
            File.WriteAllBytes(temporal, ProtectedData.Protect(Encoding.UTF8.GetBytes(refresh), null, DataProtectionScope.CurrentUser));
            File.Move(temporal, Archivo, true);
        }
        finally { File.Delete(temporal); }
    }

    static async Task<(bool Ok, JsonObject Datos)> Pedir(HttpClient http, string ruta, Dictionary<string, string> campos)
    {
        using var formulario = new FormUrlEncodedContent(campos);
        using var respuesta = await http.PostAsync(Autoridad + ruta, formulario);
        return (respuesta.IsSuccessStatusCode, (await respuesta.Content.ReadFromJsonAsync<JsonObject>())!);
    }
}

