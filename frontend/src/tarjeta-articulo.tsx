import {ArrowUpRight,MessageCircle,Pencil} from 'lucide-react';
import {money,ProductArt} from './ui';
import type {ReactNode} from 'react';
import {fotosArticulo} from './galeria-articulo.js';
export default function TarjetaArticulo({articulo:p,alAbrir,alConsultar,alEditar,acciones,mostrarEstado=true}:{articulo:any;alAbrir:()=>void;alConsultar?:()=>void;alEditar?:()=>void;acciones?:ReactNode;mostrarEstado?:boolean}){
 return <article className="product-card tarjeta-articulo">
  <button type="button" className="product-picture" aria-label={'Ver detalles de '+p.name} onClick={alAbrir}>{mostrarEstado&&<span className={'stock '+(!p.stock?'out':p.stock<=p.threshold?'low':'')}>{!p.stock?'Agotado':p.stock<=p.threshold?'Pocas unidades':'Disponible'}</span>}<ProductArt product={p}/>{fotosArticulo(p).length>1&&<span className="galeria-cuenta">{fotosArticulo(p).length} fotos</span>}<span className="picture-arrow"><ArrowUpRight size={18}/></span></button>
  {alEditar&&<button type="button" className="lapiz-zona lapiz-articulo" title={'Editar '+p.name} aria-label={'Editar '+p.name} onClick={alEditar}><Pencil size={17}/></button>}
  <div className="product-copy"><span className="eyebrow">{p.category}</span><button type="button" className="text-title" onClick={alAbrir}>{p.name}</button><p>{p.variant}</p><div className="price-row"><strong>{money(p.price)}</strong>{alConsultar&&<button type="button" className="icon-button" onClick={alConsultar} aria-label={'Consultar por WhatsApp: '+p.name}><MessageCircle size={19}/></button>}</div>{acciones}</div>
 </article>;
}
