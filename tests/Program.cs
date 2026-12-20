using System.Text.Json.Nodes;
int numero=0; void Caso(string nombre, Action prueba) { numero++; if(args.Length>0 && !args.Contains(numero.ToString()))return; prueba(); Console.WriteLine($"OK {numero} | {nombre}"); }
void Verifica(bool ok) { if(!ok) throw new Exception("Resultado inesperado."); }
void Rechaza(Action accion,int estado) { try { accion(); } catch(ErrorApi e) when(e.Estado==estado) { Console.WriteLine($"  Error esperado {e.Estado} | {e.Message}");return; } throw new Exception("Se esperaba rechazo "+estado); }
Caso("Correo válido e inválido", () => {
    Verifica(Seguridad.Correo(new JsonObject {["email"]=" Usuario@EXAMPLE.COM "})=="usuario@example.com");
    Rechaza(()=>Seguridad.Correo(new JsonObject{["email"]="sin-arroba"}),400);
});
Caso("Verificación PBKDF2 con sal", () => {
    var hash=Seguridad.Clave("Frase de prueba 123!", "sal1");
    Verifica(hash.Length==64 && hash==Seguridad.Clave("Frase de prueba 123!", "sal1"));
    Verifica(hash!=Seguridad.Clave("Otra frase 123!", "sal1") && hash!=Seguridad.Clave("Frase de prueba 123!", "sal2"));
});
Caso("Roles y acceso", () => {
    var u=new JsonObject{["role"]="employee",["content"]=false};
    Rechaza(()=>Seguridad.Administrador(u),403);
    Rechaza(()=>Seguridad.Permiso(u,"content"),403);
    u["content"]=true;
    Seguridad.Permiso(u,"content");
    Seguridad.Administrador(new JsonObject{["role"]="admin"});
});
Caso("Datos públicos de usuario", () => {
    var u=new JsonObject{["hash"]="ficticio",["salt"]="ficticio",["email"]="usuario@example.com"};
    var v=Seguridad.UsuarioPublico(u);
    Verifica(!v.ContainsKey("hash")&&!v.ContainsKey("salt")&&v.ContainsKey("email")&&u.ContainsKey("hash"));
});
Caso("Validación de cantidades y URL de imágenes", () => {
    Verifica(Seguridad.Numero(new JsonObject{["stock"]=0},"stock")==0);
    Rechaza(()=>Seguridad.Numero(new JsonObject{["stock"]=-1},"stock"),400);
    Verifica(Seguridad.Enlace("/api/media/a1.png",true)=="/api/media/a1.png");
    Rechaza(()=>Seguridad.Enlace("http://example.com/foto.png",true),400);
});
