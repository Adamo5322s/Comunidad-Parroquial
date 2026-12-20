using Npgsql;
using NpgsqlTypes;
using System.Text.Json.Nodes;

public sealed class BaseDatos(IConfiguration config)
{
    public string Cadena => CredencialPostgreSQL.Completar(config.GetConnectionString("Parroquia")
        ?? throw new InvalidOperationException("Falta la conexión con PostgreSQL."), "datos");

    public async Task<NpgsqlConnection> Abrir()
    {
        var conexion = new NpgsqlConnection(Cadena);
        try { await conexion.OpenAsync(); return conexion; }
        catch { await conexion.DisposeAsync(); throw; }
    }

    public static NpgsqlCommand Comando(NpgsqlConnection conexion, string sql, JsonObject? parametros = null, NpgsqlTransaction? tx = null)
    {
        var comando = new NpgsqlCommand(sql, conexion, tx);
        if (parametros is null) return comando;
        foreach (var (nombre, valor) in parametros)
        {
            var parametro = new NpgsqlParameter("@" + nombre, NpgsqlDbType.Text);
            if (valor is null)
                parametro.Value = DBNull.Value;
            else if (valor is JsonValue j && j.TryGetValue<bool>(out var bandera))
                { parametro.NpgsqlDbType = NpgsqlDbType.Boolean; parametro.Value = bandera; }
            else if (valor is JsonValue entero && entero.TryGetValue<int>(out var n))
                { parametro.NpgsqlDbType = NpgsqlDbType.Integer; parametro.Value = n; }
            else if (valor is JsonValue largo && largo.TryGetValue<long>(out var l))
                { parametro.NpgsqlDbType = NpgsqlDbType.Bigint; parametro.Value = l; }
            else if (valor is JsonValue real && real.TryGetValue<double>(out var d))
                { parametro.NpgsqlDbType = NpgsqlDbType.Double; parametro.Value = d; }
            else
                parametro.Value = valor is JsonValue ? valor.ToString() : valor.ToJsonString();
            comando.Parameters.Add(parametro);
        }
        return comando;
    }

    public async Task<JsonArray> Consultar(string sql, JsonObject? p = null, NpgsqlConnection? c = null, NpgsqlTransaction? tx = null)
    {
        var propia = c is null;
        c ??= await Abrir();
        try
        {
            await using var cmd = Comando(c, sql, p, tx);
            await using var r = await cmd.ExecuteReaderAsync();
            var lista = new JsonArray();
            while (await r.ReadAsync())
            {
                var fila = new JsonObject();
                for (var i = 0; i < r.FieldCount; i++)
                {
                    var nombre = r.GetName(i);
                    if (r.IsDBNull(i)) { fila[nombre] = null; continue; }
                    fila[nombre] = r.GetValue(i) switch
                    {
                        DateTime fecha => JsonValue.Create(DateTime.SpecifyKind(fecha, DateTimeKind.Utc).ToString("yyyy-MM-ddTHH:mm:ss.fffZ")),
                        DateOnly fecha => JsonValue.Create(fecha.ToString("yyyy-MM-dd")),
                        bool b => JsonValue.Create(b),
                        int n => JsonValue.Create(n),
                        long n => JsonValue.Create(n),
                        decimal n => JsonValue.Create(n),
                        var valor => JsonValue.Create(valor.ToString())
                    };
                }
                lista.Add(fila);
            }
            return lista;
        }
        finally { if (propia) await c.DisposeAsync(); }
    }

    public async Task<JsonObject?> Uno(string sql, JsonObject? p = null, NpgsqlConnection? c = null, NpgsqlTransaction? tx = null)
        => (await Consultar(sql, p, c, tx)).FirstOrDefault() as JsonObject;

    public async Task<int> Ejecutar(string sql, JsonObject? p = null, NpgsqlConnection? c = null, NpgsqlTransaction? tx = null)
    {
        var propia = c is null;
        c ??= await Abrir();
        try { await using var cmd = Comando(c, sql, p, tx); return await cmd.ExecuteNonQueryAsync(); }
        finally { if (propia) await c.DisposeAsync(); }
    }

    public async Task Inicializar(string directorio)
    {
        const string verificar = "SELECT dbo.disponibilidad(0,0),dbo.total_centavos(0,0),'dbo.registrar_movimiento(text,text,text,integer,text,text)'::regprocedure";
        await using var conexion = await Abrir();
        await using var cmd = new NpgsqlCommand(verificar, conexion) { CommandTimeout = 60 };
        await cmd.ExecuteNonQueryAsync();
        await Ejecutar("INSERT INTO dbo.Inventarios(IdInventario,Nombre) VALUES('principal','Inventario 1') ON CONFLICT (IdInventario) DO NOTHING");
    }

    public Task Auditar(string usuario, string accion, NpgsqlConnection? c = null, NpgsqlTransaction? tx = null)
        => Ejecutar("INSERT INTO dbo.Auditoria(IdRegistro,IdUsuario,Accion) VALUES(@id,@usuario,@accion)",
            new() { ["id"] = Guid.NewGuid().ToString(), ["usuario"] = usuario, ["accion"] = accion }, c, tx);

    public const string Usuarios = "SELECT u.IdUsuario AS id,u.Correo AS email,u.Nombre AS name,u.HashContrasena AS hash,u.Sal AS salt,CASE u.TipoUsuario WHEN 'administrador' THEN 'admin' ELSE 'employee' END AS role,CAST(u.PuedeEditarContenido AS int) AS content,CAST(u.PuedeCambiarPrecios AS int) AS prices,CAST(u.PuedeVerReportes AS int) AS reports,CAST(u.Activo AS int) AS active FROM dbo.Usuarios u";
    public const string Productos = "SELECT p.IdInventario AS \"inventarioId\",(SELECT i.Nombre FROM dbo.Inventarios i WHERE i.IdInventario=p.IdInventario) AS \"inventarioNombre\",p.IdProducto AS id,p.Nombre AS name,p.Descripcion AS description,c.Nombre AS category,p.PrecioCentavos AS price,dbo.disponibilidad(p.Existencias,p.UmbralAlerta) AS disponibilidad,p.Existencias AS stock,p.UmbralAlerta AS threshold,p.Variante AS variant,p.ImagenUrl AS image,p.ImagenesGaleria AS \"imagenesGaleria\",CAST(p.Visible AS int) AS active FROM dbo.Productos p JOIN dbo.Categorias c ON c.IdCategoria=p.IdCategoria";
    public const string Sacramentos = "SELECT IdSacramento AS id,Nombre AS name,Presentacion AS intro,Requisitos AS requirements,PreparacionHorarios AS schedule,Aporte AS contribution,DocumentoUrl AS \"documentUrl\",ImagenUrl AS image,Visible AS active FROM dbo.Sacramentos";
    public const string Convocatorias = "SELECT IdConvocatoria AS id,Titulo AS title,Descripcion AS description,IdSacramento AS service,to_char(InicioInscripcion,'YYYY-MM-DD') AS start,to_char(CierreInscripcion,'YYYY-MM-DD') AS \"end\",to_char(FechaCelebracion,'YYYY-MM-DD') AS date,Preparacion AS preparation,Requisitos AS requirements,Aporte AS contribution,Cupos AS capacity,Estado AS status,ImagenUrl AS image,Anunciar AS anunciar FROM dbo.Convocatorias";
}


