// Barra de la PWA: aviso de conexión (sin internet / reconectado), botón «Instalar app»
// (evento beforeinstallprompt) y aviso de nueva versión disponible.
import { useEffect, useState } from 'react';
import { WifiOff, Wifi, Download, RefreshCw, X } from 'lucide-react';
import styles from './PwaBar.module.css';

export const PwaBar = () => {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [volvio, setVolvio] = useState(false);
  const [instalar, setInstalar] = useState(null);
  const [nueva, setNueva] = useState(null);
  const [oculto, setOculto] = useState(false);

  useEffect(() => {
    let t;
    const on = () => { setOnline(true); setVolvio(true); t = setTimeout(() => setVolvio(false), 3000); };
    const off = () => { setOnline(false); setVolvio(false); };
    const prompt = (e) => { e.preventDefault(); setInstalar(e); };
    const instalada = () => setInstalar(null);
    const nuevaVersion = (e) => setNueva(e.detail);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    window.addEventListener('beforeinstallprompt', prompt);
    window.addEventListener('appinstalled', instalada);
    window.addEventListener('sw-actualizado', nuevaVersion);
    return () => {
      clearTimeout(t);
      window.removeEventListener('online', on); window.removeEventListener('offline', off);
      window.removeEventListener('beforeinstallprompt', prompt); window.removeEventListener('appinstalled', instalada);
      window.removeEventListener('sw-actualizado', nuevaVersion);
    };
  }, []);

  const pedirInstalacion = async () => {
    if (!instalar) return;
    instalar.prompt();
    await instalar.userChoice;
    setInstalar(null);
  };
  const actualizar = () => { nueva?.postMessage?.('SKIP_WAITING'); window.location.reload(); };

  return (
    <>
      {!online && (
        <div className={`${styles.banner} ${styles.off}`} role="status" aria-live="polite">
          <WifiOff size={16} /> Sin conexión: verás lo último que se guardó en tu dispositivo.
        </div>
      )}
      {online && volvio && (
        <div className={`${styles.banner} ${styles.on}`} role="status" aria-live="polite">
          <Wifi size={16} /> Conexión restablecida.
        </div>
      )}
      {(instalar || nueva) && !oculto && (
        <div className={styles.toast} role="dialog" aria-label="Aplicación">
          {nueva ? (
            <button type="button" onClick={actualizar}><RefreshCw size={16} /> Nueva versión: actualizar</button>
          ) : (
            <button type="button" onClick={pedirInstalacion}><Download size={16} /> Instalar app</button>
          )}
          <button type="button" className={styles.close} onClick={() => setOculto(true)} aria-label="Cerrar"><X size={14} /></button>
        </div>
      )}
    </>
  );
};
