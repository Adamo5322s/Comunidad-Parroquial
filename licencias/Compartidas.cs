using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace ComunidadParroquial.Licencias;

public sealed record DatosLicencia(string Producto, int Version, string Identificador,
    string Parroquia, string CodigoInstalacion, DateTimeOffset EmisionUtc, DateTimeOffset? VencimientoUtc);
public sealed record SolicitudLicencia(string Producto, string CodigoInstalacion, string Parroquia);
public sealed record ResultadoLicencia(bool Activa, string Mensaje, DatosLicencia? Datos = null);

public static class FormatoLicencia
{
    public const string Producto = "ComunidadParroquial";
    public static readonly JsonSerializerOptions Opciones = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };
    public static bool CodigoValido(string codigo) => Regex.IsMatch(codigo, @"\ACP-[A-F0-9]{64}\z");
    static string Codificar(byte[] datos) => Convert.ToBase64String(datos).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    static byte[] Decodificar(string texto) => Convert.FromBase64String(texto.Replace('-', '+').Replace('_', '/') + new string('=', (4 - texto.Length % 4) % 4));

    public static string Firmar(DatosLicencia datos, ECDsa firmante)
    {
        if (!CodigoValido(datos.CodigoInstalacion) || string.IsNullOrWhiteSpace(datos.Parroquia) || datos.Parroquia.Length > 200)
            throw new ArgumentException("Completa el nombre de la parroquia y un código de instalación válido.");
        if (datos.Producto != Producto || datos.Version != 1 || datos.VencimientoUtc <= datos.EmisionUtc)
            throw new ArgumentException("Los datos o el vencimiento de la licencia no son válidos.");
        var contenido = JsonSerializer.SerializeToUtf8Bytes(datos, Opciones);
        var firma = firmante.SignData(contenido, HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation);
        return "CP1." + Codificar(contenido) + "." + Codificar(firma);
    }

    public static ResultadoLicencia Verificar(string clave, string publicaPem, string instalacion, DateTimeOffset ahora)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(clave) || clave.Length > 8192) return new(false, "Pega una clave de licencia válida.");
            var partes = clave.Trim().Split('.');
            if (partes.Length != 3 || partes[0] != "CP1") return new(false, "La clave no tiene el formato de esta webapp.");
            var contenido = Decodificar(partes[1]);
            var firma = Decodificar(partes[2]);
            using var verificador = ECDsa.Create();
            verificador.ImportFromPem(publicaPem);
            if (verificador.KeySize != 256 || firma.Length != 64 || !verificador.VerifyData(contenido, firma,
                HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation))
                return new(false, "La firma de la licencia no es válida.");
            var datos = JsonSerializer.Deserialize<DatosLicencia>(contenido, Opciones);
            if (datos is null || datos.Producto != Producto || datos.Version != 1 || string.IsNullOrWhiteSpace(datos.Identificador) ||
                string.IsNullOrWhiteSpace(datos.Parroquia) || datos.Parroquia.Length > 200 || !CodigoValido(datos.CodigoInstalacion))
                return new(false, "Esta licencia no corresponde a la webapp parroquial.");
            if (!string.Equals(datos.CodigoInstalacion, instalacion, StringComparison.Ordinal))
                return new(false, "Esta licencia pertenece a otra instalación.");
            if (datos.EmisionUtc > ahora.AddMinutes(5)) return new(false, "Revisa la fecha y hora de esta PC; la licencia tiene una fecha de emisión futura.");
            if (datos.VencimientoUtc <= datos.EmisionUtc) return new(false, "El período de la licencia no es válido.");
            if (datos.VencimientoUtc <= ahora) return new(false, "La licencia venció. Solicita una renovación; tus datos se conservan.", datos);
            return new(true, datos.VencimientoUtc is null ? "Licencia permanente activa." : "Licencia activa.", datos);
        }
        catch (Exception error) when (error is FormatException or CryptographicException or JsonException or ArgumentException)
        {
            return new(false, "No se pudo verificar la clave. Cópiala completa y vuelve a intentarlo.");
        }
    }
}
