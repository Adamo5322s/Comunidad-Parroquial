import {useContenido} from '../memoria';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Check,Church,ExternalLink,Eye} from 'lucide-react';
import {api} from '../ui';
import ImageField from './image-field';
import {cambiosContenido} from './cambios-contenido';
import {useCambiosPendientes} from './cambios-pendientes';

export default function DatosParroquia({initial,onSaved}:{initial:any;onSaved:()=>Promise<void>}){
 const [datos,cambiarDatos]=useState<any>(()=>structuredClone(initial)),[ocupado,cambiarOcupado]=useState(false),[error,cambiarError]=useState(''),[mensaje,cambiarMensaje]=useState(''),[subidas,cambiarSubidas]=useState(0);
 const original=useRef(initial),formulario=useRef<HTMLFormElement>(null);
 useContenido('datos',initial,datos,cambiarDatos,original);
 const cambios=cambiosContenido(original.current,datos);
 const modificar=(clave:string,valor:any)=>{cambiarDatos((antes:any)=>({...antes,[clave]:valor}));cambiarMensaje('');};
 const descartar=()=>{cambiarDatos(structuredClone(original.current));cambiarError('');};
 async function guardar(){
  if(ocupado||subidas||!formulario.current?.reportValidity())return false;
  cambiarOcupado(true);cambiarError('');cambiarMensaje('');
  try{await api('settings',datos);await onSaved();cambiarMensaje('Datos guardados. El portal público ya está actualizado.');return true;}
  catch(fallo:any){cambiarError(fallo.message);return false;}finally{cambiarOcupado(false);}
 }
 useCambiosPendientes(cambios,guardar,descartar,ocupado||subidas>0);
 const texto=(clave:string,etiqueta:string,multilinea=false)=><label key={clave} className={multilinea?'span2':''}><span>{etiqueta}</span>{multilinea?<textarea rows={3} value={datos[clave]||''} onChange={e=>modificar(clave,e.target.value)}/>:<input required={clave==='name'} maxLength={clave==='name'?200:8000} value={datos[clave]||''} onChange={e=>modificar(clave,e.target.value)}/>}</label>;
 const imagen=(clave:string,etiqueta:string)=><ImageField label={etiqueta} value={datos[clave]||''} onUploadChange={delta=>cambiarSubidas(n=>Math.max(0,n+delta))} onChange={valor=>modificar(clave,valor)}/>;
 const boton=<button className="button primary" disabled={ocupado||subidas>0}>{ocupado?'Guardando…':'Guardar cambios'}<Check size={17}/></button>;
 return <form ref={formulario} onSubmit={(e:FormEvent)=>{e.preventDefault();void guardar();}} className="content-editor datos-parroquia">
  <div className="editor-savebar"><p><Eye size={16}/>{subidas?'Subiendo imágenes…':cambios.length?'Tienes cambios sin guardar.':'Edita los datos y guarda para actualizar el portal.'}</p><a className="button outline" href="/" target="_blank" rel="noreferrer">Ver portal <ExternalLink size={15}/></a>{boton}</div>
  {error&&<p className="error" role="alert">{error}</p>}{mensaje&&<p className="editor-success" role="status"><Check size={16}/>{mensaje}</p>}
  <section className="panel editor-panel"><div className="editor-section-heading"><Church size={22}/><div><h2>Identidad de la parroquia</h2><p>El nombre, logo y lema que verá la comunidad.</p></div></div>
   <div className="form-grid">{texto('name','Nombre de la iglesia o parroquia')}{texto('brandTagline','Lema bajo el nombre')}{texto('subtitle','Presentación breve')}{texto('footerText','Texto del pie de página')}</div>
   <div className="identity-preview"><span className="identity-logo">{datos.logo?<img src={datos.logo} alt="Logo de la parroquia"/>:<Church size={32}/>}</span><div><strong>{datos.name}</strong><small>{datos.brandTagline}</small></div></div>
   {imagen('logo','Logo / foto de perfil de la parroquia')}
   <div className="form-grid color-options"><label><span>Color principal</span><input type="color" value={datos.accent} onChange={e=>modificar('accent',e.target.value)}/><small>Usa un color oscuro para que los botones se lean bien.</small></label><label className="checkbox-label"><input type="checkbox" checked={!!datos.example} onChange={e=>modificar('example',e.target.checked)}/>Mostrar aviso de contenido de ejemplo</label></div>
  </section>
  <section className="panel editor-panel"><h2>Párroco</h2><p className="muted">Estos datos se mostrarán en Contacto y en la sección del párroco de Inicio.</p><div className="form-grid">{texto('priestName','Nombre del párroco')}{texto('priestPhone','Teléfono público del párroco')}</div>{imagen('priestImage','Fotografía del párroco')}</section>
  <section className="panel editor-panel"><h2>Contacto y horarios</h2><div className="form-grid">{texto('address','Dirección de la parroquia')}{texto('phone','Teléfono de secretaría')}{texto('whatsapp','WhatsApp con código de país, sin + ni espacios')}{texto('mapUrl','Enlace al mapa (https://)')}{texto('hours','Horario de secretaría')}{texto('mass','Horarios de misa',true)}</div></section>
  <div className="editor-bottom">{boton}</div>
 </form>;
}
