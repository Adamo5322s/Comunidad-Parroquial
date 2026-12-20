import {useLocal} from '../memoria';
import {useRef,useState} from 'react';
import {ArrowLeft,Package,Pencil,Plus,Search,ArrowLeftRight} from 'lucide-react';
import {api,Modal} from '../ui';
import TarjetaArticulo from '../tarjeta-articulo';
import {FotosInventario} from '../galeria-componentes';
import {filtrarArticulos,filtrosIniciales,type FiltrosInventario} from './filtros-inventario';
import {useCambiosPendientes,useSalidaProtegida} from './cambios-pendientes';

export default function Inventarios({inventarios,articulos,categorias,seleccionado,alSeleccionar,administrador,alEditar,alMovimiento,alActualizar}:{inventarios:any[];articulos:any[];categorias:string[];seleccionado:string|null;alSeleccionar:(id:string|null)=>void;administrador:boolean;alEditar:(p:any)=>void;alMovimiento:(p:any)=>void;alActualizar:()=>Promise<void>}){
 const [filtros,cambiarFiltros]=useState<FiltrosInventario>({...filtrosIniciales}),[edicion,cambiarEdicion]=useState<any>(null),[nombre,cambiarNombre]=useState(''),[ocupado,cambiarOcupado]=useState(false),[error,cambiarError]=useState('');
 const formulario=useRef<HTMLFormElement>(null),salir=useSalidaProtegida();
 useLocal('filtrosInventario',filtros,cambiarFiltros,false);
 useLocal('inventario',edicion&&nombre!==(edicion.nombre||'')?{edicion,nombre}:null,b=>{cambiarEdicion(b.edicion);cambiarNombre(b.nombre)},true,administrador);
 const cambios=edicion&&nombre!==(edicion.nombre||'')?[(edicion.id?'Nombre del inventario: '+edicion.nombre+' → '+nombre:'Nuevo inventario: '+nombre)]:[];
 async function guardar(){if(!formulario.current?.reportValidity())return false;cambiarOcupado(true);cambiarError('');try{await api('inventario',{id:edicion.id||'',nombre});await alActualizar();cambiarEdicion(null);return true;}catch(fallo:any){cambiarError(fallo.message);return false;}finally{cambiarOcupado(false);}}
 useCambiosPendientes(cambios,guardar,()=>cambiarEdicion(null),ocupado);
 const abrir=(inventario:any)=>{cambiarEdicion(inventario);cambiarNombre(inventario.nombre||'');cambiarError('');};
 const lista=inventarios.length?inventarios:[{id:'principal',nombre:'Inventario 1'}],actual=lista.find(i=>i.id===seleccionado);
 const campo=(clave:keyof FiltrosInventario,valor:string)=>cambiarFiltros(anteriores=>({...anteriores,[clave]:valor}));
 const filtrados=actual?filtrarArticulos(articulos,actual.id,filtros):[];
 return <div className="gestion-inventarios">{!actual?<>
  <div className="inventarios-intro"><div><h2>Tus inventarios</h2><p>Elige uno para ver sus artículos, registrar movimientos o editar sus fichas.</p></div>{administrador&&<button className="button primary" onClick={()=>abrir({})}><Plus size={18}/>Crear inventario</button>}</div>
  <div className="inventarios-grid">{lista.map(inventario=>{const productos=articulos.filter(p=>(p.inventarioId||'principal')===inventario.id);return <article className="tarjeta-inventario" key={inventario.id}>
   <button type="button" className="abrir-inventario" onClick={()=>{cambiarFiltros({...filtrosIniciales});alSeleccionar(inventario.id);}}><Package size={32}/><h3>{inventario.nombre}</h3><span>{productos.length} artículos</span><small>{productos.reduce((total,p)=>total+p.stock,0)} unidades registradas</small><strong>Abrir inventario</strong></button>
   {administrador&&<button type="button" className="lapiz-zona" aria-label={'Cambiar nombre de '+inventario.nombre} title="Cambiar nombre" onClick={()=>abrir(inventario)}><Pencil size={17}/></button>}
  </article>;})}</div></>:<>
  <div className="inventario-cabecera"><button className="button outline" onClick={()=>alSeleccionar(null)}><ArrowLeft size={17}/>Mis inventarios</button><div><h2>{actual.nombre}</h2>{administrador&&<button className="lapiz-zona en-linea" title="Cambiar nombre" aria-label="Cambiar nombre del inventario" onClick={()=>abrir(actual)}><Pencil size={17}/></button>}</div><button className="button primary" onClick={()=>alEditar({inventarioId:actual.id})}><Plus size={17}/>Nuevo artículo</button></div>
  <section className="panel filtros-inventario"><label className="search"><Search size={18}/><input aria-label="Buscar en este inventario" placeholder="Buscar por nombre, descripción o variante…" value={filtros.busqueda} onChange={evento=>campo('busqueda',evento.target.value)}/></label>
   <div className="controles-inventario"><label>Categoría<select value={filtros.categoria} onChange={e=>campo('categoria',e.target.value)}><option>Todas</option>{categorias.map(c=><option key={c}>{c}</option>)}</select></label>
    <label>Disponibilidad<select value={filtros.disponibilidad} onChange={e=>campo('disponibilidad',e.target.value)}><option value="todos">Todas las existencias</option><option value="disponible">Disponibles</option><option value="pocas">Pocas unidades</option><option value="agotados">Agotados</option></select></label>
    <label>En el portal<select value={filtros.visibilidad} onChange={e=>campo('visibilidad',e.target.value)}><option value="todos">Visibles y ocultos</option><option value="visibles">Solo visibles</option><option value="ocultos">Solo ocultos</option></select></label>
    <label>Precio máximo ($)<input type="number" min="0" step="0.01" placeholder="Sin límite" value={filtros.precioMaximo} onChange={e=>campo('precioMaximo',e.target.value)}/></label>
    <label>Ordenar<select value={filtros.orden} onChange={e=>campo('orden',e.target.value)}><option value="nombre">Nombre: A a Z</option><option value="precioAsc">Menor precio</option><option value="precioDesc">Mayor precio</option><option value="existencias">Menos existencias</option></select></label>
   </div><div className="resultados-inventario"><span>{filtrados.length} de {articulos.filter(p=>(p.inventarioId||'principal')===actual.id).length} artículos</span><button className="button outline small" onClick={()=>cambiarFiltros({...filtrosIniciales})}>Limpiar filtros</button></div>
  </section><div className="product-grid articulos-inventario">{filtrados.map(p=><TarjetaArticulo key={p.id} articulo={p} alAbrir={()=>alEditar(p)} alEditar={()=>alEditar(p)} acciones={<div className="acciones-articulo"><FotosInventario articulo={p}/><div className={'existencias-destacadas '+(!p.stock?'sin-existencias':p.stock<=p.threshold?'existencias-bajas':'')}><strong>{p.stock.toLocaleString('es-EC')}</strong><div><span>Unidades disponibles</span><small>{!p.stock?'Agotado':p.stock<=p.threshold?'Pocas unidades':'En este inventario'}</small></div></div><span>{p.active?'Visible en el portal':'Oculto en el portal'}</span><button className="button outline small" onClick={()=>alMovimiento(p)}><ArrowLeftRight size={16}/>Registrar movimiento</button></div>}/>)}</div>
  {!filtrados.length&&<section className="panel empty"><Package size={30}/><h3>No hay artículos para mostrar</h3><p>Prueba otros filtros o añade el primer artículo de este inventario.</p></section>}
 </>}{edicion&&<Modal title={edicion.id?'Cambiar nombre del inventario':'Crear inventario'} onClose={()=>!ocupado&&salir(()=>cambiarEdicion(null))}><form ref={formulario} onSubmit={evento=>{evento.preventDefault();void guardar();}}><label>Nombre del inventario<input autoFocus required maxLength={120} value={nombre} placeholder="Ej. Inventario 2" onChange={e=>cambiarNombre(e.target.value)}/></label>{error&&<p className="error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="button outline" disabled={ocupado} onClick={()=>salir(()=>cambiarEdicion(null))}>Cancelar</button><button className="button primary" disabled={ocupado}>{ocupado?'Guardando…':'Guardar nombre'}</button></div></form></Modal>}</div>;
}
