import {useEffect, useState, type ReactNode} from 'react';
import {Church, KeyRound, ShieldCheck} from 'lucide-react';
import {api} from './ui';
import BotonInstalar from './instalar';

type EstadoLicencia = {activa: boolean; mensaje: string; codigoInstalacion: string;
  parroquia?: string; vencimientoUtc?: string; permanente: boolean};

export default function LicenciaParroquia({children}: {children?: ReactNode}) {
  const [estado, cambiarEstado] = useState<EstadoLicencia | null>(null);
  const [clave, cambiarClave] = useState('');
  const [error, cambiarError] = useState('');
  const [aviso, cambiarAviso] = useState('');
  const [ocupado, cambiarOcupado] = useState(false);
  const [renovar, cambiarRenovar] = useState(false);
  useEffect(() => {
    let vigente = true;
    const consultar = () => api('licencia').then(datos => {
      if (vigente) { cambiarEstado(datos); cambiarError(''); }
    }).catch(fallo => { if (vigente) cambiarError(fallo.message); });
    consultar();
    const intervalo = window.setInterval(consultar, 60000);
    window.addEventListener('focus', consultar);
    return () => { vigente = false; clearInterval(intervalo); window.removeEventListener('focus', consultar); };
  }, []);

  if (!estado) return <main className={error?"loading":"loading cargando"}><KeyRound size={36}/><h1>Comprobando la licencia</h1>
    <p>{error || 'Un momento, por favor…'}</p>{error && <button className="button primary" onClick={() => location.reload()}>Reintentar</button>}</main>;
  if (estado.activa && children) return <>{children}</>;

  return <main className="pagina-licencia">
    <a className="licencia-volver" href="/">Volver al portal público</a>
    <section className="tarjeta-licencia">
      <span className="licencia-simbolo">{estado.activa ? <ShieldCheck size={30}/> : <KeyRound size={30}/>}</span>
      <span className="eyebrow">COMUNIDAD PARROQUIAL</span>
      <h1>{estado.activa ? 'Tu parroquia está activada.' : 'Activa tu parroquia.'}</h1>
      <p className="licencia-estado" role="status">{estado.mensaje}</p>
      {estado.activa && <div className="licencia-resumen"><strong>{estado.parroquia}</strong>
        <span>{estado.permanente ? 'Licencia permanente · Sin vencimiento' : 'Vence: ' + new Date(estado.vencimientoUtc!).toLocaleString('es-EC')}</span>
        <a className="button primary" href="/admin">Ir al espacio de trabajo</a>
      </div>}
      {estado.activa && !renovar ? <button className="button outline full" onClick={() => cambiarRenovar(true)}>Renovar o cambiar licencia</button> :
        <form className="licencia-pasos" onSubmit={async evento => {
          evento.preventDefault(); cambiarOcupado(true); cambiarError(''); cambiarAviso('');
          try { const respuesta = await api('licencia/activar', {clave}); cambiarEstado(respuesta); cambiarClave(''); cambiarRenovar(false); cambiarAviso('Licencia activada correctamente.'); }
          catch (fallo: any) { cambiarError(fallo.message); }
          finally { cambiarOcupado(false); }
        }}>
          <p className="licencia-instruccion">Pega la clave que te entregaron y pulsa <strong>Activar</strong>.</p>
          <label>Tu clave de activación<input type="text" autoComplete="off" required maxLength={8192} value={clave} onChange={evento => cambiarClave(evento.target.value)} placeholder="Pega tu clave aquí" autoCapitalize="none" spellCheck={false}/></label>
          <button className="button primary full" disabled={ocupado}>{ocupado ? 'Activando…' : 'Activar'}</button>
        </form>}
      {error && <p className="error" role="alert">{error}</p>}{aviso && <p className="info-banner" role="status">{aviso}</p>}
      <details className="licencia-ayuda"><summary>¿Dónde consigo mi clave?</summary><p>El proveedor de la webapp te entrega una clave lista para usar. Solo necesitas copiarla y pegarla aquí.</p><p>La licencia y las cuentas del personal son independientes. Al vencer una licencia, tus datos se conservan.</p></details>
      <details className="licencia-ayuda licencia-anterior"><summary>Información para licencias anteriores</summary><p>Si tu proveedor te pide el código de instalación de la versión anterior, puedes copiarlo desde este campo.</p><label>Código de instalación<input readOnly value={estado.codigoInstalacion} onFocus={evento => evento.target.select()}/></label></details>
      <div className="acciones-acceso"><BotonInstalar/><a href="/" className="button text"><Church size={17}/>Ver portal</a></div>
    </section>
  </main>;
}
