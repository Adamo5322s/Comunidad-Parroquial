using System.Data;
using System.Text.RegularExpressions;
using Npgsql;
using NpgsqlTypes;

public sealed class ImagenesSql(BaseDatos db, IWebHostEnvironment entorno)
{
    const int LimiteBytes = 5 * 1024 * 1024;
    static readonly Regex NombreValido = new(@"\A[a-f0-9-]{1,80}\.(png|jpg|webp)\z", RegexOptions.CultureInvariant);
    static ReadOnlySpan<byte> FirmaPng => [137, 80, 78, 71, 13, 10, 26, 10];
    string Carpeta => Path.Combine(entorno.ContentRootPath, "datos", "imagenes");

    public async Task Inicializar()
    {
        // La tabla se inicializa con el esquema PostgreSQL.
        if (!Directory.Exists(Carpeta)) return;
        foreach (var archivo in Directory.EnumerateFiles(Carpeta))
        {
            var nombre = Path.GetFileName(archivo);
            if (!NombreValido.IsMatch(nombre) || new FileInfo(archivo).Length > LimiteBytes) continue;
            if (await db.Uno("SELECT Nombre FROM dbo.ImagenesSubidas WHERE Nombre=@nombre", PortalApi.P(("nombre", nombre))) is not null) continue;
            var bytes = await File.ReadAllBytesAsync(archivo);
            var formato = Formato(bytes);
            if (formato is null || !nombre.EndsWith("." + formato.Value.Extension, StringComparison.Ordinal)) continue;
            await using var conexion = await db.Abrir();
            await Insertar(conexion, null, nombre, formato.Value.Tipo, bytes, conservarExistente: true);
        }
    }

    public async Task<string> Subir(IFormFile? archivo, string usuario, CancellationToken cancelar)
    {
        if (archivo is null || archivo.Length == 0 || archivo.Length > LimiteBytes)
            throw new ErrorApi("Selecciona una imagen JPG, PNG o WebP de hasta 5 MB.");
        using var memoria = new MemoryStream((int)archivo.Length);
        await archivo.CopyToAsync(memoria, cancelar);
        var bytes = memoria.ToArray();
        var formato = Formato(bytes) ?? throw new ErrorApi("El archivo no es una imagen admitida.");
        var nombre = Guid.NewGuid().ToString() + "." + formato.Extension;
        await using var conexion = await db.Abrir();
        await using var tx = (NpgsqlTransaction)await conexion.BeginTransactionAsync(cancelar);
        await Insertar(conexion, tx, nombre, formato.Tipo, bytes, cancelar: cancelar);
        await db.Auditar(usuario, "Subió una imagen a PostgreSQL", conexion, tx);
        await tx.CommitAsync(cancelar);
        return "/api/media/" + nombre;
    }

    public async Task<IResult> Servir(string nombre, CancellationToken cancelar)
    {
        if (!NombreValido.IsMatch(nombre)) return Results.NotFound();
        await using var conexion = await db.Abrir();
        await using var cmd = BaseDatos.Comando(conexion,
            "SELECT TipoContenido, Contenido FROM dbo.ImagenesSubidas WHERE Nombre=@nombre",
            PortalApi.P(("nombre", nombre)));
        await using var lector = await cmd.ExecuteReaderAsync(CommandBehavior.SingleRow, cancelar);
        if (!await lector.ReadAsync(cancelar)) return Results.NotFound();
        return Results.File(await lector.GetFieldValueAsync<byte[]>(1, cancelar), lector.GetString(0), enableRangeProcessing: true);
    }

    static async Task Insertar(NpgsqlConnection conexion, NpgsqlTransaction? tx, string nombre, string tipo, byte[] contenido,
        bool conservarExistente = false, CancellationToken cancelar = default)
    {
        const string insert = "INSERT INTO dbo.ImagenesSubidas(Nombre,TipoContenido,Contenido) VALUES(@nombre,@tipo,@contenido)";
        const string importar = insert + " ON CONFLICT (Nombre) DO NOTHING";
        await using var cmd = new NpgsqlCommand(conservarExistente ? importar : insert, conexion, tx);
        cmd.Parameters.Add("@nombre", NpgsqlDbType.Varchar, 85).Value = nombre;
        cmd.Parameters.Add("@tipo", NpgsqlDbType.Varchar, 20).Value = tipo;
        cmd.Parameters.Add("@contenido", NpgsqlDbType.Bytea).Value = contenido;
        await cmd.ExecuteNonQueryAsync(cancelar);
    }

    static (string Extension, string Tipo)? Formato(ReadOnlySpan<byte> bytes)
    {
        if (bytes.StartsWith(FirmaPng)) return ("png", "image/png");
        if (bytes.Length > 3 && bytes[0] == 255 && bytes[1] == 216 && bytes[2] == 255) return ("jpg", "image/jpeg");
        if (bytes.Length >= 12 && bytes[..4].SequenceEqual("RIFF"u8) && bytes[8..12].SequenceEqual("WEBP"u8)) return ("webp", "image/webp");
        return null;
    }
}
