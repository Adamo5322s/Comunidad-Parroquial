using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
public class ErrorApi(string mensaje,int estado=400):Exception(mensaje){public int Estado=estado;}
public static class Seguridad
{
 public static string Id()=>Guid.NewGuid().ToString();
 public static string Token()=>Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
 public static string Huella(string value)=>Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value))).ToLowerInvariant();
 public static string Clave(string value,string sal)=>Convert.ToHexString(Rfc2898DeriveBytes.Pbkdf2(Encoding.UTF8.GetBytes(value),Encoding.UTF8.GetBytes(sal),100000,HashAlgorithmName.SHA256,32)).ToLowerInvariant();
 public static string Texto(JsonObject b,string key,int max=5000,bool obligatorio=false){var s=b[key]?.ToString().Trim()??"";if(s.Length>max)throw new ErrorApi("El campo supera el tamaño permitido: "+key);if(obligatorio&&s.Length==0)throw new ErrorApi("Completa los campos obligatorios.");return s;}
 public static int Numero(JsonObject b,string key,int min=0,int max=100000000){if(!int.TryParse(b[key]?.ToString(),out var n)||n<min||n>max)throw new ErrorApi("Cantidad o valor inválido.");return n;}
 public static bool Bandera(JsonNode? value)=>value?.ToString().ToLowerInvariant() is "true" or "1";
 public static string Correo(JsonObject b){var s=Texto(b,"email",200,true).ToLowerInvariant();if(!Regex.IsMatch(s,@"^[^\s@]+@[^\s@]+\.[^\s@]+$"))throw new ErrorApi("Correo inválido.");return s;}
 public static string Enlace(string s,bool imagen=false){if(s.Length==0)return s;if(imagen&&(s=="/iglesia.jpg"||Regex.IsMatch(s,@"^/api/media/[a-f0-9-]+\.(png|jpg|webp)$")))return s;if(!Uri.TryCreate(s,UriKind.Absolute,out var u)||u.Scheme!="https")throw new ErrorApi("Los enlaces externos deben comenzar con https://");return s;}
 public static JsonObject UsuarioPublico(JsonObject u){var copy=(JsonObject)u.DeepClone();copy.Remove("hash");copy.Remove("salt");return copy;}
 public static void Permiso(JsonObject u,string permiso){if(u["role"]?.ToString()!="admin"&&!Bandera(u[permiso]))throw new ErrorApi("No tienes permiso para esta acción.",403);}
 public static void Administrador(JsonObject u){if(u["role"]?.ToString()!="admin")throw new ErrorApi("Solo el administrador puede realizar esta acción.",403);}
}
