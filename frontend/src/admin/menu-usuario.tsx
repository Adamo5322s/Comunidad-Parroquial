import {TemaPanel} from './panel';
import {useEffect,useId,useRef,useState} from 'react';
import {ChevronUp,KeyRound,LogOut} from 'lucide-react';

export default function MenuUsuario({usuario,onCambiarClave,onSalir}:{usuario:{name:string;role:string};onCambiarClave:()=>void;onSalir:()=>void}){
 const [abierto,setAbierto]=useState(false),id=useId();
 const contenedor=useRef<HTMLDivElement>(null),boton=useRef<HTMLButtonElement>(null),opcion=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(!abierto)return;opcion.current?.focus();const cerrarFuera=(event:PointerEvent)=>{if(!contenedor.current?.contains(event.target as Node))setAbierto(false);};const cerrarEscape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();setAbierto(false);boton.current?.focus();}};document.addEventListener('pointerdown',cerrarFuera);document.addEventListener('keydown',cerrarEscape);return()=>{document.removeEventListener('pointerdown',cerrarFuera);document.removeEventListener('keydown',cerrarEscape);};},[abierto]);
 return <div className="user-account" ref={contenedor} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setAbierto(false);}}>
  {abierto&&<div className="user-account-menu" id={id} role="menu" aria-label="Opciones de mi cuenta" onKeyDown={event=>{if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();opcion.current?.focus();}}}>
   <span className="user-account-menu-label">Mi cuenta</span>
   <TemaPanel/><button ref={opcion} type="button" role="menuitem" onClick={()=>{setAbierto(false);onCambiarClave();}}><KeyRound size={18}/><span>Cambiar contraseña</span></button>
  </div>}
  <div className="staff-profile">
   <button ref={boton} type="button" className={'user-profile-trigger'+(abierto?' is-open':'')} aria-label={usuario.name+'. Opciones de mi cuenta'} aria-haspopup="menu" aria-expanded={abierto} aria-controls={abierto?id:undefined} onClick={()=>setAbierto(!abierto)} onKeyDown={event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();setAbierto(true);if(abierto)opcion.current?.focus();}}}>
    <span className="user-profile-avatar" aria-hidden="true">{usuario.name.slice(0,1)}</span>
    <span className="user-profile-copy"><strong>{usuario.name}</strong><small>{usuario.role==='admin'?'Administrador':'Empleado'}</small></span>
    <ChevronUp size={17} className={'user-profile-chevron'+(abierto?' expanded':'')} aria-hidden="true"/>
   </button>
   <button type="button" className="icon-button user-signout" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={onSalir}><LogOut size={18}/></button>
  </div>
 </div>;
}
