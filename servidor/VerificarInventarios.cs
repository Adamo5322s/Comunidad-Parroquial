using System.Data;
using System.Text.Json.Nodes;

public static class VerificarInventarios
{
 // Prueba transaccional local: no crea cuentas, no conserva artículos de prueba.
 public static async Task Ejecutar(BaseDatos db)
 {
  await using var conexion=await db.Abrir();
  using var transaccion=conexion.BeginTransaction(IsolationLevel.Serializable);
  var sufijo=Guid.NewGuid().ToString("N");
  var parametros=new JsonObject{["primero"]="prueba-a-"+sufijo,["segundo"]="prueba-b-"+sufijo,["producto"]="prueba-p-"+sufijo,["movimiento"]="prueba-m-"+sufijo,["nombre"]="Verificación temporal "+sufijo};
  try{
   var actor=await db.Uno("SELECT IdUsuario AS id FROM dbo.Usuarios WHERE activo LIMIT 1",null,conexion,transaccion); if(actor==null)throw new InvalidOperationException("Se necesita un usuario activo para comprobar movimientos."); parametros["actor"]=actor["id"]!.DeepClone(); var categoria=await db.Uno("SELECT IdCategoria AS id FROM dbo.Categorias LIMIT 1",null,conexion,transaccion);
   if(categoria==null){await db.Ejecutar("INSERT INTO dbo.Categorias(Nombre,Orden) VALUES(@nombre,999)",parametros,conexion,transaccion);categoria=await db.Uno("SELECT IdCategoria AS id FROM dbo.Categorias WHERE Nombre=@nombre",parametros,conexion,transaccion);}
   parametros["categoria"]=categoria!["id"]!.DeepClone();
   await db.Ejecutar("INSERT INTO dbo.Inventarios(IdInventario,Nombre) VALUES(@primero,@primero),(@segundo,@segundo); INSERT INTO dbo.Productos(IdProducto,Nombre,Descripcion,IdCategoria,PrecioCentavos,UmbralAlerta,Variante,ImagenUrl,Visible,IdInventario) VALUES(@producto,@nombre,'',@categoria,100,2,'','',false,@primero); CALL dbo.registrar_movimiento(@movimiento,@producto,'entrada',7,'Prueba transaccional',@actor); UPDATE dbo.Inventarios SET Nombre=@nombre WHERE IdInventario=@primero; UPDATE dbo.Productos SET IdInventario=@segundo WHERE IdProducto=@producto;",parametros,conexion,transaccion);
   var resultado=await db.Uno("SELECT p.Existencias AS existencias,p.IdInventario AS actual,m.IdInventario AS historico,i.Nombre AS nombre FROM dbo.Productos p JOIN dbo.MovimientosInventario m ON m.IdProducto=p.IdProducto JOIN dbo.Inventarios i ON i.IdInventario=m.IdInventario WHERE p.IdProducto=@producto",parametros,conexion,transaccion);
   if(resultado?["existencias"]?.GetValue<int>()!=7||resultado["actual"]?.ToString()!=parametros["segundo"]?.ToString()||resultado["historico"]?.ToString()!=parametros["primero"]?.ToString()||resultado["nombre"]?.ToString()!=parametros["nombre"]?.ToString())throw new Exception("La separación entre inventarios o el historial no es correcto.");
   var huerfanos=await db.Uno("SELECT COUNT(*)::int AS cantidad FROM dbo.Productos p LEFT JOIN dbo.Inventarios i ON i.IdInventario=p.IdInventario WHERE i.IdInventario IS NULL",null,conexion,transaccion);
   if(huerfanos?["cantidad"]?.GetValue<int>()!=0)throw new Exception("Hay artículos sin inventario.");
   await transaccion.RollbackAsync();
   Console.WriteLine("VERIFICACION DE INVENTARIOS CORRECTA. Nombres, existencias e historial conservados. Prueba revertida sin guardar datos.");
  }catch{await transaccion.RollbackAsync();throw;}
 }
}

