export type FiltrosInventario={busqueda:string;categoria:string;disponibilidad:string;visibilidad:string;precioMaximo:string;orden:string};
export const filtrosIniciales:FiltrosInventario={busqueda:'',categoria:'Todas',disponibilidad:'todos',visibilidad:'todos',precioMaximo:'',orden:'nombre'};
const normalizar=(valor:string)=>valor.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').trim();
export function filtrarArticulos(articulos:any[],inventario:string,filtros:FiltrosInventario){
 const lista=articulos.filter(p=>(p.inventarioId||'principal')===inventario&&(filtros.categoria==='Todas'||p.category===filtros.categoria)&&
  (!filtros.busqueda||normalizar(p.name+' '+(p.description||'')+' '+(p.variant||'')).includes(normalizar(filtros.busqueda)))&&
  (filtros.disponibilidad==='todos'||(filtros.disponibilidad==='disponible'?p.stock>0:filtros.disponibilidad==='pocas'?p.stock>0&&p.stock<=p.threshold:p.stock===0))&&
  (filtros.visibilidad==='todos'||(filtros.visibilidad==='visibles'?!!p.active:!p.active))&&(!filtros.precioMaximo||p.price<=Number(filtros.precioMaximo)*100));
 return lista.sort((a,b)=>filtros.orden==='precioAsc'?a.price-b.price:filtros.orden==='precioDesc'?b.price-a.price:filtros.orden==='existencias'?a.stock-b.stock:a.name.localeCompare(b.name,'es'));
}
