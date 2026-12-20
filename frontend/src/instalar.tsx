import {useEffect, useState} from 'react';
import {Download, Monitor, Smartphone} from 'lucide-react';
import {Modal} from './ui';

type SolicitudInstalacion = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'}>;
};

let instaladaEnEstaSesion = false;
let solicitudPendiente: SolicitudInstalacion | null = null;
const observadores = new Set<() => void>();
const avisar = () => observadores.forEach(observador => observador());
const consultaModoAplicacion = '(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay), (display-mode: fullscreen)';
const modoAplicacion = () => window.matchMedia(consultaModoAplicacion).matches ||
  (navigator as Navigator & {standalone?: boolean}).standalone === true;

// Se escucha antes de montar la página para no perder la oferta del navegador.
window.addEventListener('beforeinstallprompt', evento => {
  evento.preventDefault();
  solicitudPendiente = evento as SolicitudInstalacion;
  avisar();
});
window.addEventListener('appinstalled', () => {
  instaladaEnEstaSesion = true;
  solicitudPendiente = null;
  avisar();
});

export default function BotonInstalar() {
  const [, actualizar] = useState(0);
  const [mostrarAyuda, cambiarAyuda] = useState(false);
  const [instalando, cambiarInstalando] = useState(false);
  const [mensaje, cambiarMensaje] = useState('');
  useEffect(() => {
    const actualizarEstado = () => actualizar(valor => valor + 1);
    const pantalla = window.matchMedia(consultaModoAplicacion);
    observadores.add(actualizarEstado);
    pantalla.addEventListener('change', actualizarEstado);
    return () => {
      observadores.delete(actualizarEstado);
      pantalla.removeEventListener('change', actualizarEstado);
    };
  }, []);

  async function instalar() {
    if (!solicitudPendiente) { cambiarAyuda(true); return; }
    const solicitud = solicitudPendiente;
    cambiarInstalando(true);
    cambiarMensaje('');
    try {
      await solicitud.prompt();
      const eleccion = await solicitud.userChoice;
      cambiarMensaje(eleccion.outcome === 'accepted'
        ? 'Instalación solicitada. Sigue los pasos del navegador para crear el acceso directo.'
        : 'Instalación cancelada. Puedes volver a intentarlo cuando quieras.');
    } catch {
      cambiarMensaje('El navegador no pudo abrir la instalación. Consulta estos pasos.');
      cambiarAyuda(true);
    } finally {
      solicitudPendiente = null;
      cambiarInstalando(false);
      avisar();
    }
  }

  if (instaladaEnEstaSesion || modoAplicacion()) return null;
  return <>
    <button type="button" className="boton-instalar" onClick={instalar} disabled={instalando}
      title="Instalar la app y crear un acceso directo">
      <Download size={18} aria-hidden="true"/>{instalando ? 'Instalando…' : 'Instalar'}
    </button>
    {mensaje && !mostrarAyuda && <div className="toast" role="status">
      <span>{mensaje}</span><button onClick={() => cambiarMensaje('')} aria-label="Cerrar aviso">Cerrar</button>
    </div>}
    {mostrarAyuda && <Modal title="Instalar la aplicación" onClose={() => cambiarAyuda(false)}>
      <div className="guia-instalacion">
        <p>Abre tu parroquia en su propia ventana, con un acceso desde tu escritorio o pantalla de inicio.</p>
        {mensaje && <p role="status">{mensaje}</p>}
        <h3><Monitor size={20} aria-hidden="true"/> En tu computadora</h3>
        <ol>
          <li>Abre esta misma dirección en <strong>Microsoft Edge o Google Chrome</strong>.</li>
          <li>Pulsa <strong>Instalar</strong> en esta página. Si no aparece la ventana, busca el icono de instalación junto a la dirección o la opción de instalar en el menú <strong>⋮</strong> del navegador.</li>
          <li>Confirma la instalación. Si el navegador ofrece <strong>crear un acceso directo en el escritorio</strong>, selecciona esa opción.</li>
        </ol>
        <p>Si ya la instalaste, búscala por el nombre de tu parroquia en el menú Inicio de Windows o en las aplicaciones de tu navegador.</p>
        <h3><Smartphone size={20} aria-hidden="true"/> En tu celular</h3>
        <p>Android: usa Chrome y elige «Instalar aplicación». iPhone o iPad: usa Safari, pulsa Compartir y «Añadir a pantalla de inicio».</p>
        <div className="instalacion-aviso"><strong>Para usar esta versión local</strong>
          <p>Primero inicia el servidor con INICIAR.bat. SQL Server debe estar encendido; el acceso directo no inicia el servidor.</p>
          <p>La dirección de localhost funciona solo en esta PC. Para abrirla desde un celular necesitas una dirección accesible desde ese equipo.</p>
        </div>
        <button type="button" className="button primary full" onClick={() => cambiarAyuda(false)}>Entendido</button>
      </div>
    </Modal>}
  </>;
}
