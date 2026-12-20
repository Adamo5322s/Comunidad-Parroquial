import {descartarActivos} from '../memoria';
import {createContext,useCallback,useContext,useEffect,useId,useMemo,useRef,useState,type ReactNode} from 'react';
import {Modal} from '../ui';

type Registro={cambios:string[];guardar:()=>Promise<boolean>;descartar:()=>void;bloqueado:boolean};
type Control={registrar:(id:string,leer:()=>Registro)=>()=>void;notificar:()=>void;salir:(accion:()=>void,externa?:boolean)=>void};
const Contexto=createContext<Control|null>(null);

export function ProteccionCambios({children}:{children:ReactNode}){
 const registros=useRef(new Map<string,()=>Registro>()),accion=useRef<(()=>void)|null>(null),externa=useRef(false),omitir=useRef(false);
 const [,actualizar]=useState(0),[abierto,cambiarAbierto]=useState(false),[guardando,cambiarGuardando]=useState(false),[error,cambiarError]=useState('');
 const notificar=useCallback(()=>actualizar(n=>n+1),[]);
 const pendientes=useCallback(()=>[...registros.current.values()].map(leer=>leer()).filter(r=>r.cambios.length||r.bloqueado),[]);
 const registrar=useCallback((id:string,leer:()=>Registro)=>{registros.current.set(id,leer);notificar();return()=>{registros.current.delete(id);notificar();};},[notificar]);
 const salir=useCallback((siguiente:()=>void,fuera=false)=>{
  if(!pendientes().length){siguiente();return;}
  accion.current=siguiente;externa.current=fuera;cambiarError('');cambiarAbierto(true);
 },[pendientes]);
 useEffect(()=>{
  const cerrar=(evento:BeforeUnloadEvent)=>{if(omitir.current){omitir.current=false;return;}if(pendientes().length){evento.preventDefault();evento.returnValue='';}};
  const enlace=(evento:MouseEvent)=>{if(evento.defaultPrevented||evento.button!==0||evento.ctrlKey||evento.metaKey||evento.shiftKey||evento.altKey)return;
   const destino=(evento.target as Element).closest?.('a[href]') as HTMLAnchorElement|null;
   if(!destino||destino.target==='_blank'||destino.hasAttribute('download')||destino.closest('.portal-en-edicion')||!/^https?:/.test(destino.href)||!pendientes().length)return;
   evento.preventDefault();evento.stopPropagation();salir(()=>location.assign(destino.href),true);
  };
  window.addEventListener('beforeunload',cerrar);document.addEventListener('click',enlace,true);
  return()=>{window.removeEventListener('beforeunload',cerrar);document.removeEventListener('click',enlace,true);};
 },[pendientes,salir]);
 const continuar=()=>{const siguiente=accion.current;accion.current=null;omitir.current=externa.current;cambiarAbierto(false);siguiente?.();};
 const lista=pendientes(),cambios=lista.flatMap(r=>r.cambios),bloqueado=lista.some(r=>r.bloqueado);
 const control=useMemo(()=>({registrar,notificar,salir}),[registrar,notificar,salir]);
 return <Contexto.Provider value={control}>{children}{abierto&&<Modal title="¿Quieres guardar los cambios?" onClose={()=>!guardando&&cambiarAbierto(false)}>
  <p>Tienes cambios pendientes. Elige qué hacer antes de salir.</p><ul className="lista-cambios">{cambios.map((cambio,i)=><li key={i}>{cambio}</li>)}</ul>
  {bloqueado&&<p className="info-banner">Espera a que termine la operación o la subida de imágenes.</p>}{error&&<p role="alert" className="error">{error}</p>}
  <div className="acciones-cambios"><button className="button outline" disabled={guardando} onClick={()=>cambiarAbierto(false)}>Seguir editando</button>
   <button className="button outline" disabled={guardando||bloqueado} onClick={()=>{descartarActivos();lista.forEach(r=>r.descartar());continuar();}}>Salir sin guardar</button>
   <button className="button primary" disabled={guardando||bloqueado} onClick={async()=>{cambiarGuardando(true);cambiarError('');try{for(const registro of lista)if(!(await registro.guardar()))throw Error('No se guardaron los cambios. Sigue editando para revisar los campos indicados.');descartarActivos();continuar();}catch(fallo:any){cambiarError(fallo.message);}finally{cambiarGuardando(false);}}}>{guardando?'Guardando…':'Guardar y salir'}</button>
  </div></Modal>}</Contexto.Provider>;
}
export function useSalidaProtegida(){const contexto=useContext(Contexto);return contexto?.salir??((accion:()=>void)=>accion());}
export function useCambiosPendientes(cambios:string[],guardar:()=>Promise<boolean>,descartar:()=>void,bloqueado=false){
 const contexto=useContext(Contexto),id=useId(),actual=useRef<Registro>({cambios,guardar,descartar,bloqueado});actual.current={cambios,guardar,descartar,bloqueado};
 useEffect(()=>contexto?.registrar(id,()=>actual.current),[contexto?.registrar,id]);
 const firma=JSON.stringify(cambios);
 useEffect(()=>{contexto?.notificar();},[contexto?.notificar,firma,bloqueado]);
}
