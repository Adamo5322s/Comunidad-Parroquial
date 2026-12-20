using Npgsql;
using System.Data;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using static Seguridad;

public sealed class PortalApi(BaseDatos db,IWebHostEnvironment entorno,LicenciaServidor licencias,CorreoAlta correoAlta,ImagenesSql imagenes,SantiLocal santi)
{
 readonly JsonObject semilla=JsonNode.Parse(File.ReadAllText(File.Exists(Path.Combine(entorno.ContentRootPath,"semilla.json"))?Path.Combine(entorno.ContentRootPath,"semilla.json"):Path.Combine(AppContext.BaseDirectory,"semilla.json")))!.AsObject();
 public string DatosDir {get;}=Path.GetFullPath(Path.Combine(entorno.ContentRootPath,"datos"));
 public static JsonObject P(params (string clave,object? valor)[] values){var obj=new JsonObject();foreach(var(k,v)in values)obj[k]=JsonSerializer.SerializeToNode(v);return obj;}
 static JsonObject O(JsonNode? n)=>n?.AsObject()??new();
 static string S(JsonNode? n)=>n?.ToString()??"";
 static string Fecha(DateTime d)=>d.ToString("yyyy-MM-ddTHH:mm:ss.fff");
 JsonObject Predeterminados()=>semilla["settings"]!.DeepClone().AsObject();
 public async Task<JsonObject> Configuracion(NpgsqlConnection? c=null,NpgsqlTransaction? tx=null){var row=await db.Uno("SELECT ContenidoJson AS contenido FROM dbo.ConfiguracionParroquial WHERE IdConfiguracion=1",null,c,tx);var s=Predeterminados();if(row!=null)foreach(var k in O(JsonNode.Parse(S(row["contenido"]))))s[k.Key]=k.Value?.DeepClone();var cats=await db.Consultar("SELECT Nombre AS nombre FROM dbo.Categorias ORDER BY Orden,IdCategoria",null,c,tx);if(cats.Count>0)s["categories"]=new JsonArray(cats.Select(x=>JsonValue.Create(S(x!["nombre"])) as JsonNode).ToArray());if(row!=null)s["_revision"]=Huella(S(row["contenido"]));return s;}
 public async Task<JsonObject?> Usuario(HttpContext ctx){if(!ctx.Request.Cookies.TryGetValue("parish_session",out var token))return null;return await db.Uno(BaseDatos.Usuarios+" WHERE u.Activo=true AND EXISTS(SELECT 1 FROM dbo.Sesiones s WHERE s.IdUsuario=u.IdUsuario AND s.HuellaToken=@token AND s.VencimientoUtc>timezone('UTC',now()))",P(("token",Huella(token))));}
 async Task GuardarConfiguracion(JsonObject s,string revision,string actor,NpgsqlConnection? c=null,NpgsqlTransaction? tx=null){var row=await db.Uno("SELECT ContenidoJson AS contenido FROM dbo.ConfiguracionParroquial WHERE IdConfiguracion=1 FOR UPDATE",null,c,tx);if(row==null||Huella(S(row["contenido"]))!=revision)throw new ErrorApi("Otra persona cambió la configuración. Recarga antes de guardar.",409);s.Remove("_revision");var n=await db.Ejecutar("UPDATE dbo.ConfiguracionParroquial SET ContenidoJson=@datos,FechaActualizacionUtc=timezone('UTC',now()) WHERE IdConfiguracion=1 AND ContenidoJson=@anterior",P(("datos",s.ToJsonString()),("anterior",S(row["contenido"]))),c,tx);if(n==0)throw new ErrorApi("La configuración cambió. Recarga antes de continuar.",409);await db.Auditar(actor,"Actualizó la configuración del portal",c,tx);}
 public async Task<IResult> Atender(HttpContext ctx)
 {
  var route=(ctx.Request.RouteValues["ruta"]?.ToString()??"").Trim('/');var write=HttpMethods.IsPost(ctx.Request.Method);
  ctx.Response.Headers.CacheControl="no-store";ctx.Response.Headers.XContentTypeOptions="nosniff";
  if(write){var origin=ctx.Request.Headers.Origin.ToString();if(!Uri.TryCreate(origin,UriKind.Absolute,out var u)||!string.Equals(u.Authority,ctx.Request.Host.Value,StringComparison.OrdinalIgnoreCase)||u.Scheme!=ctx.Request.Scheme)throw new ErrorApi("Origen no autorizado.",403);}
  if(route=="estado"){try{var r=await db.Uno("SELECT current_database() AS \"baseDatos\",COALESCE(inet_server_addr()::text,'local') AS servidor,to_regclass('dbo.imagenessubidas') IS NOT NULL AS \"imagenesEnSql\",EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='dbo' AND table_name='productos' AND column_name='imagenesgaleria') AS \"galeriasEnSql\",to_regclass('dbo.santiinterpretaciones') IS NOT NULL AS \"santiEnSql\",(SELECT COUNT(*)::int FROM information_schema.tables WHERE table_schema='dbo' AND table_name IN('usuarios','configuracionparroquial','categorias','productos','sacramentos','convocatorias','movimientosinventario','sesiones','invitaciones','auditoria','intentosacceso','inventarios')) AS tablas");var count=r?["tablas"]?.GetValue<int>()??0;return Results.Json(new{conectado=count==12,baseDatos=r?["baseDatos"]?.ToString(),servidor=r?["servidor"]?.ToString(),tablasVerificadas=count,tablasEsperadas=12,imagenesEnSql=r?["imagenesEnSql"]?.GetValue<bool>()??false,galeriasEnSql=r?["galeriasEnSql"]?.GetValue<bool>()??false,santiEnSql=r?["santiEnSql"]?.GetValue<bool>()??false,motor="PostgreSQL",modo="local",mensaje=count==12?"Base de datos y tablas verificadas.":"Faltan tablas. Reinicia para completar la creación o revisa el esquema PostgreSQL."});}catch{return Results.Json(new{conectado=false,baseDatos="ComunidadParroquial",modo="local",mensaje="PostgreSQL no está conectado. Revisa el servicio y la conexión configurada."});}}
  if(route.StartsWith("media/"))return await imagenes.Servir(route[6..],ctx.RequestAborted);
  if(route=="public"){try{var s=await Configuracion();if(s["anuncios"] is JsonArray avisos)s["anuncios"]=new JsonArray(avisos.OfType<JsonObject>().Where(AnuncioPublicado).Select(a=>a.DeepClone()).ToArray());var configured=await db.Uno("SELECT IdConfiguracion AS id FROM dbo.ConfiguracionParroquial")!=null;var products=configured?await db.Consultar(BaseDatos.Productos+" WHERE p.Visible=true ORDER BY p.Nombre"):semilla["products"]!.DeepClone();var agenda=configured?await db.Consultar(BaseDatos.Convocatorias):semilla["campaigns"]!.AsArray();if(configured)IntegrarAgenda(s,agenda);return Results.Json(new{settings=s,products,services=configured?await db.Consultar(BaseDatos.Sacramentos+" WHERE Visible=true"):semilla["services"]!.DeepClone(),campaigns=agenda,configured,databaseReady=true});}catch(NpgsqlException){var s=Predeterminados();return Results.Json(new{settings=s,products=semilla["products"],services=semilla["services"],campaigns=semilla["campaigns"],configured=false,databaseReady=false});}}
  if(route=="santi/interpretar"&&write)
  {
   const int limite=4096;
   if(ctx.Request.ContentLength>limite)throw new ErrorApi("La pregunta es demasiado larga.",413);
   var medida=ctx.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpMaxRequestBodySizeFeature>();
   if(medida is { IsReadOnly:false })medida.MaxRequestBodySize=limite;
   var consulta=O(await JsonNode.ParseAsync(ctx.Request.Body,cancellationToken:ctx.RequestAborted));
   return await santi.Interpretar(Texto(consulta,"pregunta",300,true),ctx.RequestAborted);
  }
  if(route=="manifest"){JsonObject s;try{s=await Configuracion();}catch{s=Predeterminados();}return Results.Json(new{id="/",name=S(s["name"]),short_name=S(s["name"]),lang="es",start_url="/",scope="/",display="standalone",background_color="#faf8f4",theme_color=S(s["accent"]),icons=new[]{new{src="/icon-192.png",sizes="192x192",type="image/png"},new{src="/icon-512.png",sizes="512x512",type="image/png"}}},contentType:"application/manifest+json");}
  if(route=="licencia")return Results.Json(await licencias.ResumenAsync());
  if(route=="licencia/solicitud"){
   var nombre=ctx.Request.Query["parroquia"].ToString();if(nombre.Length>200)throw new ErrorApi("El nombre es demasiado largo.");
   var solicitud=new ComunidadParroquial.Licencias.SolicitudLicencia(ComunidadParroquial.Licencias.FormatoLicencia.Producto,licencias.CodigoInstalacion,nombre);
   return Results.File(JsonSerializer.SerializeToUtf8Bytes(solicitud,ComunidadParroquial.Licencias.FormatoLicencia.Opciones),"application/json","Solicitud-parroquial.solicitud");
  }
  if(route=="licencia/activar"&&write){
   if(!LicenciaServidor.EsSolicitudLocal(ctx)&&(await licencias.EstadoAsync()).Activa){var responsable=await Usuario(ctx);if(responsable is null)throw new ErrorApi("Inicia sesión como administrador para cambiar la licencia activa.",403);Administrador(responsable);}
   if(ctx.Request.ContentLength>12000)throw new ErrorApi("La clave es demasiado grande.",413);
   var datos=O(await JsonNode.ParseAsync(ctx.Request.Body));await licencias.Activar(Texto(datos,"clave",8192,true));return Results.Json(await licencias.ResumenAsync());
  }
  if(route!="session"&&route!="logout"&&!(await licencias.EstadoAsync()).Activa)throw new ErrorApi("La licencia de la parroquia está pendiente o vencida. Abre Licencia de la parroquia para activarla.",402);
  JsonObject? user;try{user=await Usuario(ctx);if(route=="session")return Results.Json(new{user=user==null?null:UsuarioPublico(user),setup=await db.Uno("SELECT IdUsuario AS id FROM dbo.Usuarios LIMIT 1")==null,contenidoExistente=await db.Uno("SELECT IdConfiguracion AS id FROM dbo.ConfiguracionParroquial LIMIT 1")!=null,databaseReady=true});}catch(NpgsqlException){if(route=="session")return Results.Json(new{user=(object?)null,setup=false,databaseReady=false});throw;}
  if(route=="upload"&&write){if(user==null)throw new ErrorApi("Inicia sesión para subir imágenes.",401);var form=await ctx.Request.ReadFormAsync(ctx.RequestAborted);return Results.Json(new{url=await imagenes.Subir(form.Files.GetFile("image"),S(user["id"]),ctx.RequestAborted)});}
  JsonObject b=new();if(write){if(ctx.Request.ContentLength>100000)throw new ErrorApi("Solicitud demasiado grande.",413);b=O(await JsonNode.ParseAsync(ctx.Request.Body));}
  if(route=="invitation"){var token=ctx.Request.Query["token"].ToString();var row=await db.Uno("SELECT u.Nombre AS name,u.Correo AS email,CASE u.TipoUsuario WHEN 'administrador' THEN 'admin' ELSE 'employee' END AS role FROM dbo.Invitaciones i JOIN dbo.Usuarios u ON u.IdUsuario=i.IdUsuario WHERE i.HuellaToken=@token AND i.VencimientoUtc>timezone('UTC',now())",P(("token",Huella(token))));if(row==null)throw new ErrorApi("El enlace venció o ya fue utilizado.",410);return Results.Json(row);}
  if(route=="activate"&&write){var token=Huella(Texto(b,"token",200,true));var pass=Texto(b,"password",256,true);if(pass.Length<12)throw new ErrorApi("Usa una contraseña de al menos 12 caracteres.");await using var c=await db.Abrir();using var tx=c.BeginTransaction(IsolationLevel.Serializable);var invite=await db.Uno("SELECT IdUsuario AS usuario FROM dbo.Invitaciones WHERE HuellaToken=@token AND VencimientoUtc>timezone('UTC',now()) FOR UPDATE",P(("token",token)),c,tx);if(invite==null)throw new ErrorApi("El enlace venció o ya fue utilizado.",410);var sal=Id();await db.Ejecutar("UPDATE dbo.Usuarios SET HashContrasena=@hash,Sal=@sal,Activo=true WHERE IdUsuario=@id; DELETE FROM dbo.Invitaciones WHERE IdUsuario=@id;",P(("hash",Clave(pass,sal)),("sal",sal),("id",S(invite["usuario"]))),c,tx);await db.Auditar(S(invite["usuario"]),"Activó su cuenta mediante invitación",c,tx);await tx.CommitAsync();return Results.Json(new{ok=true});}
  if(write && route is "recuperar-clave" or "restablecer-clave")return await RecuperarClave(b,route);
  if((route=="setup"||route=="login")&&write)return await Ingresar(ctx,b,route);
  if(user==null)throw new ErrorApi("Inicia sesión para continuar.",401);var actor=S(user["id"]);var admin=S(user["role"])=="admin";
  if(route=="santi/secretario" && write){Administrador(user);ctx.Response.Headers.CacheControl="no-store";return await Secretario.Interpretar(Texto(b,"pregunta",450,true),ctx.RequestServices.GetRequiredService<IConfiguration>(),ctx.RequestServices.GetRequiredService<IHttpClientFactory>(),ctx.RequestAborted);}
  if(route=="logout"&&write){await db.Ejecutar("DELETE FROM dbo.Sesiones WHERE HuellaToken=@t",P(("t",Huella(ctx.Request.Cookies["parish_session"]??""))));ctx.Response.Cookies.Delete("parish_session");return Results.Json(new{ok=true});}
  if(route=="admin"){var staff=admin?await db.Consultar("SELECT u.IdUsuario AS id,u.Nombre AS name,u.Correo AS email,CASE u.TipoUsuario WHEN 'administrador' THEN 'admin' ELSE 'employee' END AS role,CAST(u.PuedeEditarContenido AS int) AS content,CAST(u.PuedeCambiarPrecios AS int) AS prices,CAST(u.PuedeVerReportes AS int) AS reports,CAST(u.Activo AS int) AS active,CAST(floor(extract(epoch from i.VencimientoUtc AT TIME ZONE 'UTC')*1000) AS bigint) AS \"invitationExpires\" FROM dbo.Usuarios u LEFT JOIN dbo.Invitaciones i ON i.IdUsuario=u.IdUsuario ORDER BY u.Nombre"):new JsonArray();var movimientos=admin||Bandera(user["reports"])?await db.Consultar("SELECT m.IdMovimiento AS id,m.IdProducto AS product_id,m.TipoMovimiento AS type,m.Unidades AS quantity,m.PrecioUnitarioCentavos AS unit_price,dbo.total_centavos(m.PrecioUnitarioCentavos,m.Unidades) AS total_centavos,m.Motivo AS reason,m.IdInventario AS \"inventarioId\",(SELECT i.Nombre FROM dbo.Inventarios i WHERE i.IdInventario=m.IdInventario) AS \"inventarioNombre\",m.IdUsuario AS actor,m.FechaUtc AS created,p.Nombre AS product,c.Nombre AS category,COALESCE(u.Nombre,'Usuario eliminado') AS employee FROM dbo.MovimientosInventario m JOIN dbo.Productos p ON p.IdProducto=m.IdProducto JOIN dbo.Categorias c ON c.IdCategoria=p.IdCategoria LEFT JOIN dbo.Usuarios u ON u.IdUsuario=m.IdUsuario ORDER BY m.FechaUtc DESC"):new JsonArray();return Results.Json(new{inventarios=await db.Consultar("SELECT IdInventario AS id,Nombre AS nombre FROM dbo.Inventarios ORDER BY FechaCreacionUtc,IdInventario"),products=await db.Consultar(BaseDatos.Productos+" ORDER BY p.Nombre"),settings=await Configuracion(),services=await db.Consultar(BaseDatos.Sacramentos),campaigns=await db.Consultar(BaseDatos.Convocatorias),staff,recordatorios=admin?await db.Consultar("SELECT id,titulo,notas,to_char(fecha,'YYYY-MM-DD') AS fecha,coalesce(to_char(hora,'HH24:MI'),'') AS hora,hecho,revision FROM dbo.Recordatorios ORDER BY fecha,hora,titulo"):null,movements=movimientos,audit=admin?await db.Consultar("SELECT a.IdRegistro AS id,a.Accion AS action,a.FechaUtc AS created,COALESCE(u.Nombre,'Usuario eliminado') AS employee FROM dbo.Auditoria a LEFT JOIN dbo.Usuarios u ON u.IdUsuario=a.IdUsuario ORDER BY a.FechaUtc DESC LIMIT 200"):new JsonArray()});}
  if(route=="password"&&write){if(Clave(Texto(b,"current",256,true),S(user["salt"]))!=S(user["hash"]))throw new ErrorApi("Contraseña actual incorrecta.");var pass=Texto(b,"password",256,true);if(pass.Length<12)throw new ErrorApi("La contraseña debe tener al menos 12 caracteres.");var sal=Id();await db.Ejecutar("UPDATE dbo.Usuarios SET HashContrasena=@hash,Sal=@sal WHERE IdUsuario=@id; DELETE FROM dbo.Sesiones WHERE IdUsuario=@id AND HuellaToken<>@token",P(("hash",Clave(pass,sal)),("sal",sal),("id",actor),("token",Huella(ctx.Request.Cookies["parish_session"]??""))));await db.Auditar(actor,"Cambió su contraseña");return Results.Json(new{ok=true});}
  if(route=="inventario"&&write)return await GuardarInventario(b,user);
  if(route=="movement"&&write)return await Movimiento(b,user);
  if(route=="staff"&&write)return await Personal(ctx,b,user);
  if(route=="eliminar-convocatoria"&&write){
   Administrador(user);
   var clave=Texto(b,"id",80,true);
   await using var cx=await db.Abrir();
   using var trans=cx.BeginTransaction();
   if(await db.Ejecutar("DELETE FROM dbo.Convocatorias WHERE IdConvocatoria=@id",P(("id",clave)),cx,trans)!=1)
     throw new ErrorApi("La convocatoria ya no existe.",404);
   await db.Auditar(actor,"Eliminó la convocatoria "+clave,cx,trans);
   await trans.CommitAsync();
   return Results.Json(new{ok=true});
  }
  if(route=="recordatorio"&&write)return await Recordatorio(b,user);
  if(route=="anuncios"&&write)return await GuardarAnuncios(b,user);
  if(route=="settings"&&write)return await Ajustes(b,user);
  if(route=="category"&&write)return await Categoria(b,user);
  if(route=="product"&&write){var id=Texto(b,"id",80);if(id=="")id=Id();var old=await db.Uno(BaseDatos.Productos+" WHERE p.IdProducto=@id",P(("id",id)));var price=Numero(b,"price");if(!admin&&!Bandera(user["prices"])&&price!=(old?["price"]?.GetValue<int>()??0))throw new ErrorApi("No tienes permiso para cambiar precios.",403);await GuardarProducto(b,id,db,null,null);await db.Auditar(actor,(old==null?"Creó":"Editó")+" el artículo: "+Texto(b,"name",200,true));return Results.Json(new{ok=true});}
  if((route=="service"||route=="campaign")&&write){Permiso(user,"content");var id=Texto(b,"id",80);if(id=="")id=Id();var old=await db.Uno(route=="service"?BaseDatos.Sacramentos+" WHERE IdSacramento=@id":BaseDatos.Convocatorias+" WHERE IdConvocatoria=@id",P(("id",id)));if(!admin&&!Bandera(user["prices"])&&Texto(b,"contribution")!=S(old?["contribution"]))throw new ErrorApi("No tienes permiso para cambiar aportes.",403);await GuardarServicio(b,id,route);await db.Auditar(actor,"Actualizó "+(route=="service"?Texto(b,"name"):Texto(b,"title")));return Results.Json(new{ok=true});}
  throw new ErrorApi("Ruta no encontrada.",404);
 }
 async Task<IResult> RecuperarClave(JsonObject datos, string ruta)
 {
  var correo = Correo(datos);
  var cuenta = await db.Uno(BaseDatos.Usuarios + " WHERE lower(u.Correo)=lower(@correo) AND u.Activo=true", P(("correo",correo)));
  var id = S(cuenta?["id"]);
  var hashAnterior = S(cuenta?["hash"]);
  var finalidad = "recuperacion:" + id + ":" + hashAnterior;
  if (ruta == "recuperar-clave")
   return Results.Json(new { solicitudCorreo = await correoAlta.Enviar(correo, finalidad, cuenta is not null) });
  var nueva = Texto(datos,"password",256,true);
  if(nueva.Length<12)throw new ErrorApi("Usa una contraseña de al menos 12 caracteres.");
  await correoAlta.Confirmar(Texto(datos,"solicitudCorreo",48,true),correo,Texto(datos,"codigoCorreo",6,true),finalidad);
  var sal = Id();
  await using var conexion = await db.Abrir();
  await using var tx = (NpgsqlTransaction)await conexion.BeginTransactionAsync();
  var filas = await db.Ejecutar("UPDATE dbo.Usuarios SET HashContrasena=@hash,Sal=@sal WHERE IdUsuario=@id AND lower(Correo)=lower(@correo) AND Activo=true AND HashContrasena=@anterior",
   P(("id",id),("correo",correo),("hash",Clave(nueva,sal)),("sal",sal),("anterior",hashAnterior)),conexion,tx);
  if(filas!=1)throw new ErrorApi("Solicita un nuevo código de recuperación.");
  await db.Ejecutar("DELETE FROM dbo.Sesiones WHERE IdUsuario=@id; DELETE FROM dbo.Invitaciones WHERE IdUsuario=@id",P(("id",id)),conexion,tx);
  await db.Auditar(id,"Recuperó su contraseña por correo",conexion,tx);
  await tx.CommitAsync();
  return Results.Json(new { ok = true });
 }
 async Task<IResult> Ingresar(HttpContext ctx,JsonObject b,string route)
 {
  var email=Correo(b);var pass=Texto(b,"password",256,true);var origin=Huella((ctx.Connection.RemoteIpAddress?.ToString()??"local")+route);var now=DateTime.UtcNow;
  var attempt=await db.Uno("SELECT Cantidad AS cantidad,VencimientoUtc AS vencimiento FROM dbo.IntentosAcceso WHERE HuellaOrigen=@id",P(("id",origin)));
  if(attempt!=null&&DateTime.Parse(S(attempt["vencimiento"])).ToUniversalTime()>now&&attempt["cantidad"]!.GetValue<int>()>=6)throw new ErrorApi("Demasiados intentos. Intenta en 15 minutos.",429);
  await db.Ejecutar("INSERT INTO dbo.IntentosAcceso(HuellaOrigen,Cantidad,VencimientoUtc) VALUES(@id,1,timezone('UTC',now()) + interval '15 minutes') ON CONFLICT(HuellaOrigen) DO UPDATE SET Cantidad=CASE WHEN IntentosAcceso.VencimientoUtc<timezone('UTC',now()) THEN 1 ELSE IntentosAcceso.Cantidad+1 END,VencimientoUtc=CASE WHEN IntentosAcceso.VencimientoUtc<timezone('UTC',now()) THEN EXCLUDED.VencimientoUtc ELSE IntentosAcceso.VencimientoUtc END;",P(("id",origin)));
  JsonObject? u;
  if(route=="setup"){
   await using var c=await db.Abrir();using var tx=c.BeginTransaction(IsolationLevel.Serializable);
   if(await db.Uno("SELECT IdUsuario AS id FROM dbo.Usuarios LIMIT 1 FOR UPDATE",null,c,tx)!=null)throw new ErrorApi("El administrador ya fue creado.",409);
   var archivo=Path.Combine(DatosDir,"clave-inicial.txt");var key=File.Exists(archivo)?(await File.ReadAllTextAsync(archivo)).Trim():"";if(key==""||Huella(Texto(b,"key",200))!=Huella(key))throw new ErrorApi("Clave de activación incorrecta.",403);if(pass.Length<12)throw new ErrorApi("Usa una contraseña de al menos 12 caracteres.");
   var solicitudCorreo=Texto(b,"solicitudCorreo",48);
   if(solicitudCorreo==""){
    _=Texto(b,"name",200,true);
    await tx.CommitAsync();
    return Results.Json(new{solicitudCorreo=await correoAlta.Enviar(email)});
   }
   await correoAlta.Confirmar(solicitudCorreo,email,Texto(b,"codigoCorreo",6,true));
   var id="administrador-inicial";var sal=Id();await db.Ejecutar("INSERT INTO dbo.Usuarios(IdUsuario,Correo,Nombre,HashContrasena,Sal,TipoUsuario,PuedeEditarContenido,PuedeCambiarPrecios,PuedeVerReportes,Activo) VALUES(@id,@email,@name,@hash,@salt,'administrador',true,true,true,true)",P(("id",id),("email",email),("name",Texto(b,"name",200,true)),("hash",Clave(pass,sal)),("salt",sal)),c,tx);
   var contenidoExistente=await db.Uno("SELECT IdConfiguracion AS id FROM dbo.ConfiguracionParroquial LIMIT 1",null,c,tx)!=null;
   if(!contenidoExistente){
   var s=Predeterminados();await db.Ejecutar("INSERT INTO dbo.ConfiguracionParroquial(IdConfiguracion,ContenidoJson) VALUES(1,@datos)",P(("datos",s.ToJsonString())),c,tx);var index=0;foreach(var cat in s["categories"]!.AsArray())await db.Ejecutar("INSERT INTO dbo.Categorias(Nombre,Orden) VALUES(@nombre,@orden)",P(("nombre",S(cat)),("orden",index++)),c,tx);
   if(b["demo"]==null||Bandera(b["demo"]))foreach(var n in semilla["products"]!.AsArray()){var p=O(n);await GuardarProducto(p,S(p["id"]),db,c,tx);var stock=Numero(p,"stock");if(stock>0){await db.Ejecutar("CALL dbo.registrar_movimiento(@mov,@id,'entrada',@cantidad,'Existencias iniciales de ejemplo',@usuario)",P(("cantidad",stock),("id",S(p["id"])),("mov",Id()),("precio",Numero(p,"price")),("usuario",id)),c,tx);}}
   foreach(var n in semilla["services"]!.AsArray())await GuardarServicio(O(n),S(n!["id"]),"service",c,tx);
   if(b["demo"]==null||Bandera(b["demo"]))foreach(var n in semilla["campaigns"]!.AsArray())await GuardarServicio(O(n),S(n!["id"]),"campaign",c,tx);
   }
   await db.Auditar(id,contenidoExistente?"Creó el nuevo administrador conservando el contenido":"Creó el administrador y la configuración inicial",c,tx);await tx.CommitAsync();u=await db.Uno(BaseDatos.Usuarios+" WHERE u.IdUsuario=@id",P(("id",id)));
  }else{u=await db.Uno(BaseDatos.Usuarios+" WHERE lower(u.Correo)=lower(@email) AND u.Activo=true",P(("email",email)));if(u==null||Clave(pass,S(u["salt"]))!=S(u["hash"]))throw new ErrorApi("Correo o contraseña incorrectos.",401);}
  var token=Token();await db.Ejecutar("INSERT INTO dbo.Sesiones(HuellaToken,IdUsuario,VencimientoUtc) VALUES(@token,@id,(timezone('UTC',now()) + interval '8 hour')); DELETE FROM dbo.Sesiones WHERE VencimientoUtc<timezone('UTC',now()); DELETE FROM dbo.IntentosAcceso WHERE HuellaOrigen=@origen;",P(("token",Huella(token)),("id",S(u!["id"])),("origen",origin)));
  ctx.Response.Cookies.Append("parish_session",token,new CookieOptions{HttpOnly=true,SameSite=SameSiteMode.Lax,Secure=ctx.Request.IsHttps,Path="/",MaxAge=TimeSpan.FromHours(8)});return Results.Json(new{user=UsuarioPublico(u!)});
 }
 static async Task GuardarProducto(JsonObject b,string id,BaseDatos db,NpgsqlConnection? c,NpgsqlTransaction? tx){var inventario=Texto(b,"inventarioId",80);if(inventario==""){var anterior=await db.Uno("SELECT IdInventario AS inventario FROM dbo.Productos WHERE IdProducto=@id",P(("id",id)),c,tx);inventario=S(anterior?["inventario"]);if(inventario=="")inventario="principal";}if(await db.Uno("SELECT IdInventario FROM dbo.Inventarios WHERE IdInventario=@id",P(("id",inventario)),c,tx)==null)throw new ErrorApi("Selecciona un inventario válido.");var category=Texto(b,"category",100,true);var cat=await db.Uno("SELECT IdCategoria AS id FROM dbo.Categorias WHERE lower(Nombre)=lower(@categoria)",P(("categoria",category)),c,tx);if(cat==null)throw new ErrorApi("Selecciona una categoría vigente.");var imagen = Enlace(Texto(b,"image",2000),true);
  string? galeria = null;
  if (b.ContainsKey("imagenes"))
  {
   if (b["imagenes"] is not JsonArray fotos || fotos.Count > 8)
    throw new ErrorApi("Puedes guardar hasta ocho fotos por artículo.");
   var urls = new List<string>();
   foreach (var foto in fotos)
   {
    if (foto is not JsonValue valor || !valor.TryGetValue<string>(out var url) || url.Length > 2000 || url.Trim().Length == 0)
     throw new ErrorApi("Una de las fotos no tiene una dirección válida.");
    urls.Add(Enlace(url.Trim(),true));
   }
   imagen = urls.FirstOrDefault() ?? "";
   galeria = JsonSerializer.Serialize(urls);
  }
  var p=P(("galeria",galeria),("inventario",inventario),("id",id),("nombre",Texto(b,"name",200,true)),("descripcion",Texto(b,"description")),("categoria",cat["id"]!.GetValue<int>()),("precio",Numero(b,"price")),("umbral",Numero(b,"threshold")),("variante",Texto(b,"variant",500)),("imagen",imagen),("visible",b["active"]==null||Bandera(b["active"])));
  await db.Ejecutar("INSERT INTO dbo.Productos(IdInventario,IdProducto,Nombre,Descripcion,IdCategoria,PrecioCentavos,UmbralAlerta,Variante,ImagenUrl,ImagenesGaleria,Visible) VALUES(@inventario,@id,@nombre,@descripcion,@categoria,@precio,@umbral,@variante,@imagen,@galeria,@visible) ON CONFLICT(IdProducto) DO UPDATE SET IdInventario=@inventario,Nombre=@nombre,Descripcion=@descripcion,IdCategoria=@categoria,PrecioCentavos=@precio,UmbralAlerta=@umbral,Variante=@variante,ImagenesGaleria=CASE WHEN EXCLUDED.ImagenesGaleria IS NOT NULL THEN EXCLUDED.ImagenesGaleria WHEN Productos.ImagenUrl<>EXCLUDED.ImagenUrl THEN NULL ELSE Productos.ImagenesGaleria END,ImagenUrl=@imagen,Visible=@visible;",p,c,tx);
 }
 async Task GuardarServicio(JsonObject b,string id,string route,NpgsqlConnection? c=null,NpgsqlTransaction? tx=null)
 {
  var image=Enlace(Texto(b,"image",2000),true);if(route=="service"){await db.Ejecutar("INSERT INTO dbo.Sacramentos(IdSacramento,Nombre,Presentacion,Requisitos,PreparacionHorarios,Aporte,DocumentoUrl,ImagenUrl,Visible) VALUES(@id,@nombre,@intro,@requisitos,@horarios,@aporte,@doc,@imagen,@visible) ON CONFLICT(IdSacramento) DO UPDATE SET Nombre=@nombre,Presentacion=@intro,Requisitos=@requisitos,PreparacionHorarios=@horarios,Aporte=@aporte,DocumentoUrl=@doc,ImagenUrl=@imagen,Visible=@visible;",P(("id",id),("nombre",Texto(b,"name",200,true)),("intro",Texto(b,"intro")),("requisitos",Texto(b,"requirements",10000,true)),("horarios",Texto(b,"schedule")),("aporte",Texto(b,"contribution")),("doc",Enlace(Texto(b,"documentUrl",2000))),("imagen",image),("visible",b["active"]==null||Bandera(b["active"]))),c,tx);return;}
  var start=Texto(b,"start",10,true);var end=Texto(b,"end",10,true);var date=Texto(b,"date",10,true);if(!DateOnly.TryParseExact(start,"yyyy-MM-dd",out var d1)||!DateOnly.TryParseExact(end,"yyyy-MM-dd",out var d2)||!DateOnly.TryParseExact(date,"yyyy-MM-dd",out var d3)||d1>d2||d2>d3)throw new ErrorApi("Revisa el orden y formato de las fechas.");var status=Texto(b,"status",30,true);if(!new[]{"auto","cerrada","cancelada","finalizada"}.Contains(status))throw new ErrorApi("Estado inválido.");var service=Texto(b,"service",80,true);if(await db.Uno("SELECT IdSacramento AS id FROM dbo.Sacramentos WHERE IdSacramento=@id",P(("id",service)),c,tx)==null)throw new ErrorApi("Selecciona un sacramento válido.");
  await db.Ejecutar("INSERT INTO dbo.Convocatorias(IdConvocatoria,Titulo,Descripcion,IdSacramento,InicioInscripcion,CierreInscripcion,FechaCelebracion,Preparacion,Requisitos,Aporte,Cupos,Estado,ImagenUrl,Anunciar) VALUES(@id,@titulo,@descripcion,@servicio,@inicio::date,@cierre::date,@fecha::date,@preparacion,@requisitos,@aporte,@cupos,@estado,@imagen,@anunciar) ON CONFLICT(IdConvocatoria) DO UPDATE SET Titulo=@titulo,Descripcion=@descripcion,IdSacramento=@servicio,InicioInscripcion=@inicio::date,CierreInscripcion=@cierre::date,FechaCelebracion=@fecha::date,Preparacion=@preparacion,Requisitos=@requisitos,Aporte=@aporte,Cupos=@cupos,Estado=@estado,ImagenUrl=@imagen,Anunciar=@anunciar;",P(("id",id),("titulo",Texto(b,"title",200,true)),("descripcion",Texto(b,"description")),("servicio",service),("inicio",start),("cierre",end),("fecha",date),("preparacion",Texto(b,"preparation")),("requisitos",Texto(b,"requirements",10000)),("aporte",Texto(b,"contribution")),("cupos",Numero(b,"capacity")),("estado",status),("anunciar",image.Length>0 && Bandera(b["anunciar"]) && status!="cancelada" && status!="finalizada"),("imagen",image)),c,tx);
 }
 async Task<IResult> GuardarInventario(JsonObject b,JsonObject usuario){
  Administrador(usuario);var id=Texto(b,"id",80);var nombre=Texto(b,"nombre",120,true);
  await using var conexion=await db.Abrir();using var transaccion=conexion.BeginTransaction(IsolationLevel.Serializable);
  if(await db.Uno("SELECT IdInventario FROM dbo.Inventarios WHERE lower(Nombre)=lower(@nombre) AND IdInventario<>@id FOR UPDATE",P(("nombre",nombre),("id",id)),conexion,transaccion)!=null)throw new ErrorApi("Ya existe un inventario con ese nombre.",409);
  if(id==""){id="inventario-"+Id();await db.Ejecutar("INSERT INTO dbo.Inventarios(IdInventario,Nombre) VALUES(@id,@nombre)",P(("id",id),("nombre",nombre)),conexion,transaccion);}
  else if(await db.Ejecutar("UPDATE dbo.Inventarios SET Nombre=@nombre WHERE IdInventario=@id",P(("id",id),("nombre",nombre)),conexion,transaccion)==0)throw new ErrorApi("El inventario no existe.",404);
  await db.Auditar(S(usuario["id"]),"Guardó el inventario: "+nombre,conexion,transaccion);await transaccion.CommitAsync();return Results.Json(new{ok=true,id});
 }
 async Task<IResult> Movimiento(JsonObject b,JsonObject u){var id=Texto(b,"productId",80,true);var type=Texto(b,"type",20,true);if(!new[]{"entrada","venta","salida","ajuste"}.Contains(type))throw new ErrorApi("Movimiento inválido.");var q=Numero(b,"quantity",type=="ajuste"?-1000000:1,1000000);if(q==0)throw new ErrorApi("La cantidad no puede ser cero.");if(type is "venta" or "salida")q=-q;var reason=Texto(b,"reason",1000,true);await using var c=await db.Abrir();using var tx=c.BeginTransaction(IsolationLevel.Serializable);var p=await db.Uno("SELECT IdInventario AS inventario,Nombre AS nombre,PrecioCentavos AS precio,Existencias AS existencias FROM dbo.Productos WHERE IdProducto=@id FOR UPDATE",P(("id",id)),c,tx);if(p==null)throw new ErrorApi("El artículo no existe.");if((long)p["existencias"]!.GetValue<int>()+q<0)throw new ErrorApi("Existencias insuficientes. Actualiza el inventario.",409);await db.Ejecutar("CALL dbo.registrar_movimiento(@mov,@id,@tipo,@q,@motivo,@usuario)",P(("q",q),("id",id),("mov",Id()),("tipo",type),("motivo",reason),("usuario",S(u["id"]))),c,tx);await tx.CommitAsync();return Results.Json(new{ok=true});}
 async Task<IResult> Personal(HttpContext ctx,JsonObject b,JsonObject u){Administrador(u);var id=Texto(b,"id",80);if(id=="")id=Id();var old=await db.Uno(BaseDatos.Usuarios+" WHERE u.IdUsuario=@id",P(("id",id)));var invite=Bandera(b["invite"]);var role=Texto(b,"role")=="admin"?"administrador":"empleado";var active=!invite&&(b["active"]==null||Bandera(b["active"]));if(id==S(u["id"])&&(role!="administrador"||!active))throw new ErrorApi("No puedes desactivar tu propia cuenta ni quitarte el rol administrador.");var name=Texto(b,"name",200,true);var email=Correo(b);var sal=S(old?["salt"]);var hash=S(old?["hash"]);var pass=Texto(b,"password",256);if(invite||pass!=""||old==null){if(invite)pass=Token();if(pass.Length<12)throw new ErrorApi("La contraseña debe tener al menos 12 caracteres.");sal=Id();hash=Clave(pass,sal);}await using var c=await db.Abrir();using var tx=c.BeginTransaction(IsolationLevel.Serializable);await db.Ejecutar("INSERT INTO dbo.Usuarios(IdUsuario,Nombre,Correo,HashContrasena,Sal,TipoUsuario,PuedeEditarContenido,PuedeCambiarPrecios,PuedeVerReportes,Activo) VALUES(@id,@nombre,@correo,@hash,@sal,@tipo,@contenido,@precios,@reportes,@activo) ON CONFLICT(IdUsuario) DO UPDATE SET Nombre=@nombre,Correo=@correo,HashContrasena=@hash,Sal=@sal,TipoUsuario=@tipo,PuedeEditarContenido=@contenido,PuedeCambiarPrecios=@precios,PuedeVerReportes=@reportes,Activo=@activo; DELETE FROM dbo.Sesiones WHERE IdUsuario=@id; DELETE FROM dbo.Invitaciones WHERE IdUsuario=@id;",P(("id",id),("nombre",name),("correo",email),("hash",hash),("sal",sal),("tipo",role),("contenido",Bandera(b["content"])),("precios",Bandera(b["prices"])),("reportes",Bandera(b["reports"])),("activo",active)),c,tx);string? token=null;var expiry=DateTime.UtcNow.AddHours(48);if(invite){token=Token();await db.Ejecutar("INSERT INTO dbo.Invitaciones(HuellaToken,IdUsuario,VencimientoUtc,CreadaPor) VALUES(@token,@id,@vence::timestamp,@actor)",P(("token",Huella(token)),("id",id),("vence",Fecha(expiry)),("actor",S(u["id"]))),c,tx);}await db.Auditar(S(u["id"]),"Actualizó la cuenta: "+email,c,tx);await tx.CommitAsync();return Results.Json(token==null?new JsonObject{["ok"]=true}:new JsonObject{["ok"]=true,["invitationUrl"]=$"{ctx.Request.Scheme}://{ctx.Request.Host}/activar?token={token}",["expires"]=new DateTimeOffset(expiry).ToUnixTimeMilliseconds()});}
 static void IntegrarAgenda(JsonObject s,JsonArray citas)
 {
   var avisos=s["anuncios"] as JsonArray;
   if(avisos==null){avisos=new JsonArray();s["anuncios"]=avisos;}
   foreach(var cita in citas.OfType<JsonObject>().OrderBy(c=>S(c["date"])))
   {
     if(!Bandera(cita["anunciar"])||string.IsNullOrWhiteSpace(S(cita["image"]))||S(cita["status"]) is "cancelada" or "finalizada")continue;
     var fecha=S(cita["date"]);
     var aviso=new JsonObject{["id"]="convocatoria-"+S(cita["id"]),["titulo"]=S(cita["title"]),["imagen"]=S(cita["image"]),["fecha"]=fecha,["vence"]=fecha,["publicado"]=true,["descripcion"]=S(cita["description"])};
     if(AnuncioPublicado(aviso))avisos.Add(aviso);
   }
 }
 internal static bool AnuncioPublicado(JsonObject anuncio)
 {
  var vence = S(anuncio["vence"]);
  var hoy = TimeZoneInfo.ConvertTimeBySystemTimeZoneId(DateTimeOffset.UtcNow,"SA Pacific Standard Time").ToString("yyyy-MM-dd",System.Globalization.CultureInfo.InvariantCulture);
  return Bandera(anuncio["publicado"]) && (vence == "" || string.CompareOrdinal(vence,hoy)>=0);
 }
 async Task<IResult> Recordatorio(JsonObject b,JsonObject usuario)
 {
  Administrador(usuario);
  var id=Texto(b,"id",80);
  var borrar=Bandera(b["eliminar"]);
  var nuevo=id=="";
  if(nuevo && borrar)throw new ErrorApi("Falta el recordatorio.");
  var p=P(("id",nuevo?Id():id),("revision",nuevo?0:Numero(b,"revision",1,int.MaxValue)));
  string sql;
  if(borrar)sql="DELETE FROM dbo.Recordatorios WHERE id=@id AND revision=@revision";
  else{
   var fecha=Texto(b,"fecha",10,true);
   var hora=Texto(b,"hora",5);
   if(!DateOnly.TryParseExact(fecha,"yyyy-MM-dd",out _)||hora!=""&&!TimeOnly.TryParseExact(hora,"HH:mm",out _))throw new ErrorApi("Revisa la fecha y la hora.");
   p["titulo"]=Texto(b,"titulo",150,true);p["notas"]=Texto(b,"notas",2000);
   p["fecha"]=fecha;p["hora"]=hora;p["hecho"]=Bandera(b["hecho"]);
   sql=nuevo?"INSERT INTO dbo.Recordatorios(id,titulo,notas,fecha,hora,hecho) VALUES(@id,@titulo,@notas,@fecha::date,NULLIF(@hora,'')::time,@hecho)"
    :"UPDATE dbo.Recordatorios SET titulo=@titulo,notas=@notas,fecha=@fecha::date,hora=NULLIF(@hora,'')::time,hecho=@hecho,revision=revision+1 WHERE id=@id AND revision=@revision";
  }
  await using var c=await db.Abrir();
  using var tx=c.BeginTransaction();
  if(await db.Ejecutar(sql,p,c,tx)!=1)throw new ErrorApi("Este recordatorio cambió. Actualiza el calendario.",409);
  await db.Auditar(S(usuario["id"]),borrar?"Eliminó un recordatorio":nuevo?"Creó un recordatorio":"Actualizó un recordatorio",c,tx);
  await tx.CommitAsync();
  return Results.Json(new{ok=true});
 }
 async Task<IResult> GuardarAnuncios(JsonObject datos,JsonObject usuario)
 {
  Administrador(usuario);
  if(datos["anuncios"] is not JsonArray anuncios || anuncios.Count>20)
   throw new ErrorApi("Puedes guardar hasta 20 anuncios.");
  var lista = new JsonArray();
  foreach(var item in anuncios)
  {
   if(item is not JsonObject anuncio)throw new ErrorApi("Anuncio inválido.");
   var vence=Texto(anuncio,"vence",10);
   if(vence!=""&&!DateOnly.TryParseExact(vence,"yyyy-MM-dd",System.Globalization.CultureInfo.InvariantCulture,System.Globalization.DateTimeStyles.None,out _))
    throw new ErrorApi("La fecha de vencimiento no es válida.");
   var imagen=Texto(anuncio,"imagen",150,true);
   if(!Regex.IsMatch(imagen,@"\A/api/media/[a-f0-9-]{1,80}\.(png|jpg|webp)\z"))
    throw new ErrorApi("Sube una imagen para cada anuncio.");
   var fecha=Texto(anuncio,"fecha",10);
   if(fecha!=""&&!DateOnly.TryParseExact(fecha,"yyyy-MM-dd",System.Globalization.CultureInfo.InvariantCulture,System.Globalization.DateTimeStyles.None,out _))
    throw new ErrorApi("La fecha del evento no es válida.");
   var hora=Texto(anuncio,"hora",5);
   if(hora!=""&&!Regex.IsMatch(hora,@"\A(?:[01][0-9]|2[0-3]):[0-5][0-9]\z"))
    throw new ErrorApi("La hora del evento no es válida.");
   lista.Add(P(("fecha",fecha),("hora",hora),("mapa",Enlace(Texto(anuncio,"mapa",2000))),("titulo",Texto(anuncio,"titulo",120,true)),("descripcion",Texto(anuncio,"descripcion",4000,true)),
    ("imagen",imagen),("cuando",Texto(anuncio,"cuando",120)),("lugar",Texto(anuncio,"lugar",160)),
    ("vence",vence),("publicado",Bandera(anuncio["publicado"]))));
  }
  await using var c=await db.Abrir();
  using var tx=c.BeginTransaction(IsolationLevel.Serializable);
  var settings=await Configuracion(c,tx);
  var anteriores=settings["anuncios"] as JsonArray ?? new JsonArray();
  var imagenesRetiradas=anteriores.OfType<JsonObject>().Select(a=>S(a["imagen"]))
   .Except(lista.OfType<JsonObject>().Select(a=>S(a["imagen"])),StringComparer.OrdinalIgnoreCase);
  settings["anuncios"]=lista;
  await GuardarConfiguracion(settings,Texto(datos,"_revision",64,true),S(usuario["id"]),c,tx);
  foreach(var ruta in imagenesRetiradas)
  {
   if(!Regex.IsMatch(ruta,@"\A/api/media/[a-f0-9-]{1,80}\.(png|jpg|webp)\z"))continue;
   var nombre=ruta["/api/media/".Length..];
   await db.Ejecutar("""
    DELETE FROM dbo.ImagenesSubidas WHERE lower(Nombre)=lower(@nombre)
     AND NOT EXISTS(SELECT 1 FROM dbo.ConfiguracionParroquial WHERE strpos(ContenidoJson,@ruta)>0)
     AND NOT EXISTS(SELECT 1 FROM dbo.Productos WHERE strpos(ImagenUrl,@ruta)>0 OR strpos(ImagenesGaleria,@ruta)>0)
     AND NOT EXISTS(SELECT 1 FROM dbo.Sacramentos WHERE strpos(ImagenUrl,@ruta)>0 OR strpos(DocumentoUrl,@ruta)>0)
     AND NOT EXISTS(SELECT 1 FROM dbo.Convocatorias WHERE strpos(ImagenUrl,@ruta)>0)
    """,P(("nombre",nombre),("ruta",ruta)),c,tx);
  }
  await tx.CommitAsync();
  return Results.Json(new{ok=true});
 }
 async Task<IResult> Ajustes(JsonObject b,JsonObject u){Administrador(u);await using var c=await db.Abrir();using var tx=c.BeginTransaction(IsolationLevel.Serializable);var s=await Configuracion(c,tx);var revision=Texto(b,"_revision",64,true);foreach(var item in Predeterminados())if(item.Value is JsonValue v&&v.TryGetValue<string>(out _)&&b.ContainsKey(item.Key))s[item.Key]=Texto(b,item.Key,8000);s["name"]=Texto(s,"name",200,true);foreach(var k in new[]{"logo","priestImage","heroImage","contactImage"})s[k]=Enlace(Texto(s,k,2000),true);s["mapUrl"]=Enlace(Texto(s,"mapUrl",2000));s["example"]=Bandera(b["example"]);var whatsapp=Texto(s,"whatsapp",20);if(whatsapp!=""&&!Regex.IsMatch(whatsapp,@"^\d{8,15}$"))throw new ErrorApi("WhatsApp: escribe de 8 a 15 dígitos con código de país.");var color=Texto(s,"accent",7);if(!Regex.IsMatch(color,@"^#[a-fA-F0-9]{6}$"))throw new ErrorApi("Color inválido.");var rgb=new[]{1,3,5}.Select(i=>Convert.ToInt32(color.Substring(i,2),16)/255.0).Select(v=>v<=.04045?v/12.92:Math.Pow((v+.055)/1.055,2.4)).ToArray();if(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.183)throw new ErrorApi("Elige un color más oscuro para que los botones sean legibles.");foreach(var k in new[]{"heroPrimaryTarget","heroSecondaryTarget"})if(!new[]{"catalogo","sacramentos","convocatorias","contacto"}.Contains(S(s[k])))throw new ErrorApi("Destino de botón inválido.");var sections=b["homeSections"] as JsonArray??throw new ErrorApi("Secciones inválidas.");if(sections.Count>20)throw new ErrorApi("Puedes publicar hasta 20 secciones.");var ids=new HashSet<string>();var sanitized=new JsonArray();foreach(var node in sections){var x=O(node);var id=Texto(x,"id",80,true);var type=Texto(x,"type",30,true);if(!ids.Add(id)||!new[]{"catalogo","sacramentos","convocatorias","parroco","custom"}.Contains(type))throw new ErrorApi("Sección inválida o duplicada.");sanitized.Add(new JsonObject{["id"]=id,["type"]=type,["title"]=Texto(x,"title",200,true),["kicker"]=Texto(x,"kicker",200),["description"]=Texto(x,"description",8000),["image"]=Enlace(Texto(x,"image",2000),true),["visible"]=Bandera(x["visible"])});}s["homeSections"]=sanitized;var featured=b["featuredProductIds"] as JsonArray??new();if(featured.Count>4)throw new ErrorApi("Selecciona hasta 4 artículos destacados.");s["featuredProductIds"]=featured.DeepClone();await GuardarConfiguracion(s,revision,S(u["id"]),c,tx);await tx.CommitAsync();return Results.Json(new{ok=true});}
 async Task<IResult> Categoria(JsonObject b,JsonObject u){Administrador(u);await using var c=await db.Abrir();using var tx=c.BeginTransaction(IsolationLevel.Serializable);var row=await db.Uno("SELECT ContenidoJson AS contenido FROM dbo.ConfiguracionParroquial WHERE IdConfiguracion=1 FOR UPDATE",null,c,tx);if(row==null||Huella(S(row["contenido"]))!=Texto(b,"revision",64,true))throw new ErrorApi("La configuración cambió. Recarga las categorías.",409);var s=await Configuracion(c,tx);var names=s["categories"]!.AsArray().Select(S).ToList();var name=Texto(b,"name",100,true);var action=Texto(b,"action",20,true);var old=Texto(b,"old",100);if(action=="create"){if(names.Any(x=>x.Equals(name,StringComparison.OrdinalIgnoreCase)))throw new ErrorApi("Ya existe esa categoría.");if(names.Count>=50)throw new ErrorApi("Puedes crear hasta 50 categorías.");names.Add(name);await db.Ejecutar("INSERT INTO dbo.Categorias(Nombre,Orden) VALUES(@nombre,@orden)",P(("nombre",name),("orden",names.Count-1)),c,tx);}else if(action=="rename"){var index=names.IndexOf(old);if(index<0)throw new ErrorApi("La categoría ya no existe.");if(names.Any(x=>x!=old&&x.Equals(name,StringComparison.OrdinalIgnoreCase)))throw new ErrorApi("Ya existe esa categoría.");names[index]=name;await db.Ejecutar("UPDATE dbo.Categorias SET Nombre=@nuevo WHERE lower(Nombre)=lower(@viejo)",P(("nuevo",name),("viejo",old)),c,tx);}else if(action=="delete"){if(await db.Uno("SELECT p.IdProducto AS id FROM dbo.Productos p JOIN dbo.Categorias c ON c.IdCategoria=p.IdCategoria WHERE lower(c.Nombre)=lower(@nombre) LIMIT 1",P(("nombre",name)),c,tx)!=null)throw new ErrorApi("Primero reasigna los artículos de esta categoría, incluidos los ocultos.");if(!names.Remove(name))throw new ErrorApi("La categoría no existe.");await db.Ejecutar("DELETE FROM dbo.Categorias WHERE lower(Nombre)=lower(@nombre)",P(("nombre",name)),c,tx);}else if(action=="move"){var i=names.IndexOf(name);var j=i+(Texto(b,"direction")=="up"?-1:1);if(i<0||j<0||j>=names.Count)throw new ErrorApi("No se puede mover la categoría.");(names[i],names[j])=(names[j],names[i]);}else throw new ErrorApi("Acción inválida.");for(var i=0;i<names.Count;i++)await db.Ejecutar("UPDATE dbo.Categorias SET Orden=@orden WHERE lower(Nombre)=lower(@nombre)",P(("orden",i),("nombre",names[i])),c,tx);s["categories"]=new JsonArray(names.Select(n=>JsonValue.Create(n) as JsonNode).ToArray());await GuardarConfiguracion(s,Texto(b,"revision",64,true),S(u["id"]),c,tx);await db.Auditar(S(u["id"]),"Categoría: "+action+" · "+name,c,tx);await tx.CommitAsync();return Results.Json(new{ok=true});}
}




