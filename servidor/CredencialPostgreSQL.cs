using Npgsql;
using System.Security.Cryptography;
using System.Text;

internal static class CredencialPostgreSQL
{
    public static string Completar(string configurada, string carpetaDatos)
    {
        var cadena = new NpgsqlConnectionStringBuilder(configurada);
        if (!string.IsNullOrEmpty(cadena.Password)) return cadena.ConnectionString;
        var ruta = Path.Combine(AppContext.BaseDirectory, carpetaDatos, "postgresql.dpapi");
        if (!File.Exists(ruta)) throw new InvalidOperationException("Falta la credencial local de PostgreSQL. Ejecuta el iniciador de migración.");
        cadena.Password = Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(ruta), null, DataProtectionScope.CurrentUser));
        return cadena.ConnectionString;
    }
}
