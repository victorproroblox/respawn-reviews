// src/components/VideoEditor/VideoEditor.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, Scissors, Volume2, VolumeX, Loader2, X, AlertCircle } from 'lucide-react';
import { Button } from '../Button/Button';
import styles from './VideoEditor.module.css';

// Editor de video sencillo que se abre ANTES de subir un clip: permite recortar el inicio y el
// final (y quitar el audio). Usa FFmpeg compilado a WebAssembly (ffmpeg.wasm, una herramienta ya
// existente), así que el recorte se hace en el navegador del usuario: el servidor solo recibe
// el clip ya recortado (más ligero y rápido de subir).
const DURACION_MINIMA = 0.5; // segundos

const formatoTiempo = (s) => {
  if (!Number.isFinite(s)) return '0:00.0';
  const m = Math.floor(s / 60);
  const resto = (s - m * 60).toFixed(1).padStart(4, '0');
  return `${m}:${resto}`;
};

// Contenedor de salida según el archivo original (se copia el video sin recodificarlo)
const salidaPara = (file) => {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (ext === 'webm') return { ext: 'webm', type: 'video/webm' };
  return { ext: 'mp4', type: 'video/mp4' };
};

export const VideoEditor = ({ file, onCancel, onConfirm }) => {
  const videoRef = useRef(null);
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const [duracion, setDuracion] = useState(0);
  const [inicio, setInicio] = useState(0);
  const [fin, setFin] = useState(0);
  const [sinAudio, setSinAudio] = useState(false);
  const [reproduciendo, setReproduciendo] = useState(false);
  const [estado, setEstado] = useState('editando'); // editando | procesando
  const [progreso, setProgreso] = useState(0);
  const [error, setError] = useState(null);

  const cortaTodo = inicio <= 0.05 && fin >= duracion - 0.05;
  const hayCambios = !cortaTodo || sinAudio;

  const alCargarMetadatos = () => {
    const d = videoRef.current.duration;
    if (!Number.isFinite(d)) {
      setError('No se pudo leer este video. Puedes subirlo tal cual.');
      return;
    }
    setDuracion(d);
    setFin(d);
  };

  // El video se reproduce en bucle solo dentro del tramo elegido
  const alAvanzar = () => {
    const v = videoRef.current;
    if (v.currentTime >= fin) {
      v.pause();
      v.currentTime = inicio;
      setReproduciendo(false);
    }
  };

  const alternarReproduccion = () => {
    const v = videoRef.current;
    if (v.paused) {
      if (v.currentTime < inicio || v.currentTime >= fin - 0.05) v.currentTime = inicio;
      v.play();
    } else {
      v.pause();
    }
  };

  const moverInicio = (valor) => {
    const nuevo = Math.min(Number(valor), fin - DURACION_MINIMA);
    setInicio(Math.max(nuevo, 0));
    videoRef.current.currentTime = Math.max(nuevo, 0);
  };

  const moverFin = (valor) => {
    const nuevo = Math.max(Number(valor), inicio + DURACION_MINIMA);
    setFin(Math.min(nuevo, duracion));
    videoRef.current.currentTime = Math.max(Math.min(nuevo, duracion) - 1, inicio);
  };

  const marcarInicioAqui = () => moverInicio(videoRef.current.currentTime);
  const marcarFinAqui = () => moverFin(videoRef.current.currentTime);

  const recortar = async () => {
    if (!hayCambios) {
      onConfirm(file);
      return;
    }
    setError(null);
    setEstado('procesando');
    setProgreso(0);
    videoRef.current?.pause();

    let ffmpeg = null;
    try {
      // Se descarga solo cuando el usuario realmente recorta (son ~30 MB la primera vez)
      const [{ FFmpeg }, { fetchFile }, coreURL, wasmURL] = await Promise.all([
        import('@ffmpeg/ffmpeg'),
        import('@ffmpeg/util'),
        import('@ffmpeg/core?url').then((m) => m.default),
        import('@ffmpeg/core/wasm?url').then((m) => m.default),
      ]);

      ffmpeg = new FFmpeg();
      ffmpeg.on('progress', ({ progress }) => setProgreso(Math.min(100, Math.max(0, Math.round(progress * 100)))));
      await ffmpeg.load({ coreURL, wasmURL });

      const extEntrada = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4';
      const entrada = `entrada.${extEntrada}`;
      const { ext, type } = salidaPara(file);
      const salida = `salida.${ext}`;

      await ffmpeg.writeFile(entrada, await fetchFile(file));

      const args = ['-ss', inicio.toFixed(2), '-i', entrada, '-t', (fin - inicio).toFixed(2), '-c', 'copy'];
      if (sinAudio) args.push('-an');
      args.push('-avoid_negative_ts', 'make_zero', '-movflags', '+faststart', salida);

      const codigo = await ffmpeg.exec(args);
      if (codigo !== 0) throw new Error('ffmpeg terminó con error');

      const datos = await ffmpeg.readFile(salida);
      if (!datos || datos.length === 0) throw new Error('El recorte quedó vacío');

      const nombreBase = file.name.replace(/\.[^.]+$/, '');
      const recortado = new File([datos], `${nombreBase}-recortado.${ext}`, { type });
      onConfirm(recortado);
    } catch (err) {
      console.error('Error al recortar el video:', err);
      setError('No se pudo recortar este video en tu navegador. Puedes subirlo sin editar.');
      setEstado('editando');
    } finally {
      ffmpeg?.terminate();
    }
  };

  const procesando = estado === 'procesando';
  const porcentajeInicio = duracion ? (inicio / duracion) * 100 : 0;
  const porcentajeFin = duracion ? (fin / duracion) * 100 : 100;

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Editor de video">
      <div className={styles.modal}>
        <header className={styles.header}>
          <h3><Scissors size={18} /> Recorta tu clip</h3>
          <button type="button" className={styles.close} onClick={onCancel} aria-label="Cancelar" disabled={procesando}>
            <X size={18} />
          </button>
        </header>

        <div className={styles.videoWrap}>
          <video
            ref={videoRef}
            src={url}
            className={styles.video}
            playsInline
            muted={sinAudio}
            onLoadedMetadata={alCargarMetadatos}
            onTimeUpdate={alAvanzar}
            onPlay={() => setReproduciendo(true)}
            onPause={() => setReproduciendo(false)}
            onClick={alternarReproduccion}
          />
          {procesando && (
            <div className={styles.processing}>
              <Loader2 className={styles.spinner} size={34} />
              <p>Recortando tu clip… {progreso > 0 ? `${progreso}%` : ''}</p>
              <small>La primera vez descarga el editor (unos segundos).</small>
            </div>
          )}
        </div>

        {duracion > 0 && (
          <>
            <div className={styles.timeline}>
              <div className={styles.track} />
              <div className={styles.selected} style={{ left: `${porcentajeInicio}%`, width: `${porcentajeFin - porcentajeInicio}%` }} />
              <input
                type="range" min={0} max={duracion} step={0.1} value={inicio}
                onChange={(e) => moverInicio(e.target.value)}
                className={styles.range} aria-label="Inicio del clip" disabled={procesando}
              />
              <input
                type="range" min={0} max={duracion} step={0.1} value={fin}
                onChange={(e) => moverFin(e.target.value)}
                className={styles.range} aria-label="Final del clip" disabled={procesando}
              />
            </div>

            <div className={styles.times}>
              <span>Inicio <strong>{formatoTiempo(inicio)}</strong></span>
              <span className={styles.length}>Duración del clip: <strong>{formatoTiempo(fin - inicio)}</strong> de {formatoTiempo(duracion)}</span>
              <span>Final <strong>{formatoTiempo(fin)}</strong></span>
            </div>

            <div className={styles.tools}>
              <button type="button" className={styles.tool} onClick={alternarReproduccion} disabled={procesando}>
                {reproduciendo ? <Pause size={16} /> : <Play size={16} />} {reproduciendo ? 'Pausar' : 'Vista previa'}
              </button>
              <button type="button" className={styles.tool} onClick={marcarInicioAqui} disabled={procesando}>Inicio aquí</button>
              <button type="button" className={styles.tool} onClick={marcarFinAqui} disabled={procesando}>Final aquí</button>
              <button
                type="button"
                className={`${styles.tool} ${sinAudio ? styles.toolOn : ''}`}
                onClick={() => setSinAudio((v) => !v)}
                disabled={procesando}
                aria-pressed={sinAudio}
              >
                {sinAudio ? <VolumeX size={16} /> : <Volume2 size={16} />} {sinAudio ? 'Sin audio' : 'Con audio'}
              </button>
            </div>
          </>
        )}

        {error && (
          <div className={styles.error}><AlertCircle size={16} /> <span>{error}</span></div>
        )}

        <footer className={styles.footer}>
          <Button type="button" variant="outline" onClick={() => onConfirm(file)} disabled={procesando}>
            Subir sin editar
          </Button>
          <Button type="button" onClick={recortar} disabled={procesando || duracion === 0}>
            {hayCambios ? 'Recortar y usar' : 'Usar este video'}
          </Button>
        </footer>
      </div>
    </div>
  );
};
