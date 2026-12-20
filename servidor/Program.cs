using Microsoft.AspNetCore.HttpOverrides;
using Npgsql;
using System.Net;
using System.Text.Json;

var builder=WebApplication.CreateBuilder(args);
builder.Configuration.AddJsonFile("appsettings.Local.json",optional:true,reloadOnChange:false);
builder.WebHost.UseUrls(builder.Configuration["Urls"]??"http://127.0.0.1:5080");
builder.WebHost.ConfigureKestrel(o=>o.Limits.MaxRequestBodySize=6*1024*1024);
builder.Services.AddHttpClient("licencias", opciones=>{opciones.Timeout=TimeSpan.FromSeconds(8);opciones.MaxResponseContentBufferSize=65536;opciones.DefaultRequestHeaders.Add("ngrok-skip-browser-warning","true");}).ConfigurePrimaryHttpMessageHandler(()=>new HttpClientHandler{AllowAutoRedirect=false});
builder.Services.AddSingleton<LicenciaServidor>();builder.Services.AddSingleton<BaseDatos>();builder.Services.AddSingleton<PortalApi>();
builder.Services.Configure<ForwardedHeadersOptions>(o=>{o.ForwardedHeaders=ForwardedHeaders.XForwardedProto|ForwardedHeaders.XForwardedHost;o.KnownProxies.Add(IPAddress.Loopback);o.KnownProxies.Add(IPAddress.IPv6Loopback);});
builder.Services.AddHttpClient("correo-alta", opciones => opciones.Timeout = TimeSpan.FromSeconds(20));
builder.Services.AddSingleton<CorreoAlta>();
builder.Services.AddSingleton<ImagenesSql>();
builder.Services.AddSingleton<SantiLocal>();
builder.Services.AddHttpClient("santi-local", opciones =>
{
 opciones.Timeout = TimeSpan.FromSeconds(110);
 opciones.MaxResponseContentBufferSize = 16384;
}).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false, UseProxy = false });
var app=builder.Build();app.UseForwardedHeaders();
if (args.Contains("--autorizar-correo"))
{
 try { await app.Services.GetRequiredService<CorreoAlta>().Autorizar(); }
 catch (Exception error) { Console.Error.WriteLine("No se completó la autorización: " + error.Message); Environment.ExitCode = 1; }
 return;
}
app.Use(async(ctx,next)=>{ctx.Response.Headers.XContentTypeOptions="nosniff";ctx.Response.Headers["Referrer-Policy"]="strict-origin-when-cross-origin";try{await next();}catch(ErrorApi e){ctx.Response.StatusCode=e.Estado;await ctx.Response.WriteAsJsonAsync(new{error=e.Message});}catch(NpgsqlException e){app.Logger.LogWarning("No se pudo completar una operación SQL. Número: {Numero}",e.SqlState);ctx.Response.StatusCode=503;await ctx.Response.WriteAsJsonAsync(new{error="No se pudo acceder a PostgreSQL. Ejecuta INICIAR.bat y revisa la conexión en pgAdmin."});}catch(JsonException){ctx.Response.StatusCode=400;await ctx.Response.WriteAsJsonAsync(new{error="Solicitud inválida."});}catch(Exception e){app.Logger.LogError(e,"Error al procesar una solicitud");ctx.Response.StatusCode=500;await ctx.Response.WriteAsJsonAsync(new{error="No se pudo completar la operación. Revisa la consola del servidor."});}});
var db=app.Services.GetRequiredService<BaseDatos>();
if(args.Contains("--verificar-inventarios")){
 try{await db.Inicializar(app.Environment.ContentRootPath);await db.Inicializar(app.Environment.ContentRootPath);await VerificarInventarios.Ejecutar(db);}
 catch(Exception e){Console.Error.WriteLine("No se completó la verificación de inventarios: "+e.Message);Environment.ExitCode=1;}
 return;
}
try{await db.Inicializar(app.Environment.ContentRootPath);await app.Services.GetRequiredService<ImagenesSql>().Inicializar();app.Logger.LogInformation("PostgreSQL conectado. Base de datos: ComunidadParroquial.");}catch(Exception e){app.Logger.LogWarning(e,"No se pudo completar la conexión o creación de tablas en PostgreSQL. Revisa el servicio y la conexión configurada.");}
try { await app.Services.GetRequiredService<SantiLocal>().Inicializar(); }
catch (NpgsqlException error) { app.Logger.LogWarning("No se pudo preparar la memoria de Santi en SQL ({Codigo}).",error.SqlState); }
var api=app.Services.GetRequiredService<PortalApi>();Directory.CreateDirectory(api.DatosDir);var keyFile=Path.Combine(api.DatosDir,"clave-inicial.txt");if(!File.Exists(keyFile))await File.WriteAllTextAsync(keyFile,Seguridad.Token());
// Operación local de mantenimiento: nunca se expone como una ruta HTTP.
if(args.Contains("--reiniciar-usuarios")){
 try{
  var archivo=Path.Combine(app.Environment.ContentRootPath,"ReiniciarUsuariosPostgreSQL.sql");
  if(!File.Exists(archivo))archivo=Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath,"../base-datos/ReiniciarUsuariosPostgreSQL.sql"));
  var resultado=await db.Uno(await File.ReadAllTextAsync(archivo));
  Console.WriteLine(resultado?.ToJsonString());
  Console.WriteLine("Cuentas eliminadas. Abre /admin para crear el nuevo administrador. La clave está en datos/clave-inicial.txt.");
 }catch(Exception e){Console.Error.WriteLine("No se completó el reinicio de usuarios: "+e.Message);Environment.ExitCode=1;}
 return;
}
app.UseDefaultFiles();app.UseStaticFiles();
// Solo el propietario habilita este puente público. La gestión privada nunca se reenvía.
app.MapMethods("/centro-licencias/api/{accion}", new[]{"GET","POST"}, async(HttpContext contexto, string accion, IHttpClientFactory fabrica)=>{
 if(!builder.Configuration.GetValue<bool>("CentroLicencias:Habilitado"))return Results.NotFound();
 if(!((accion=="estado"&&HttpMethods.IsGet(contexto.Request.Method))||((accion=="activaciones"||accion=="verificaciones")&&HttpMethods.IsPost(contexto.Request.Method))))return Results.NotFound();
 if(contexto.Request.ContentLength>16384)return Results.StatusCode(413);
 using var peticion=new HttpRequestMessage(new HttpMethod(contexto.Request.Method),"http://127.0.0.1:5090/api/"+accion);
 if(HttpMethods.IsPost(contexto.Request.Method)){peticion.Content=new StreamContent(contexto.Request.Body);peticion.Content.Headers.ContentType=new System.Net.Http.Headers.MediaTypeHeaderValue("application/json");}
 try {using var respuesta=await fabrica.CreateClient("licencias").SendAsync(peticion,contexto.RequestAborted);return Results.Content(await respuesta.Content.ReadAsStringAsync(),"application/json",statusCode:(int)respuesta.StatusCode);}
 catch(HttpRequestException){return Results.Json(new{error="El centro de licencias no está disponible."},statusCode:503);}
});
app.MapMethods("/centro-licencias/{**ruta}",new[]{"GET","POST"},()=>Results.NotFound());
app.MapMethods("/api/{**ruta}",new[]{"GET","POST"},async(HttpContext ctx,PortalApi portal)=>await portal.Atender(ctx));
app.MapFallbackToFile("index.html");
if(args.Contains("--inicializar")){try{await db.Inicializar(app.Environment.ContentRootPath);Console.WriteLine("Base de datos creada y verificada en PostgreSQL.");}catch(Exception e){Console.Error.WriteLine("No se pudo inicializar PostgreSQL: "+e.Message);Environment.ExitCode=1;}return;}
await app.RunAsync();

