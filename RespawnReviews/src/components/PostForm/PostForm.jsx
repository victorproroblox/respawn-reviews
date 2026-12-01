// src/components/PostForm/PostForm.jsx
import { Suspense, lazy, useRef, useState } from 'react';
import { ImagePlus, X, AlertCircle, Scissors } from 'lucide-react';
import { Button } from '../Button/Button';
import { GamePicker } from '../GamePicker/GamePicker';
import styles from './PostForm.module.css';

// Editor de video (recorte): se carga solo cuando alguien elige un video
const VideoEditor = lazy(() => import('../VideoEditor/VideoEditor').then((m) => ({ default: m.VideoEditor })));

const MAX_FILE_SIZE_MB = 80; // debe coincidir con el límite del backend (uploadMiddleware.js)

// juegoFijo: si se pasa (ej. desde la ficha de un juego), la publicación queda ligada a ese
// juego automáticamente y no se muestra el buscador de juegos.
export const PostForm = ({ onSubmit, juegoFijo = null }) => {
  const [archivo, setArchivo] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [descripcion, setDescripcion] = useState('');
  const [juego, setJuego] = useState(juegoFijo);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [progreso, setProgreso] = useState(0);
  const [videoPorEditar, setVideoPorEditar] = useState(null); // video que está en el editor
  const [videoOriginal, setVideoOriginal] = useState(null); // el archivo sin recortar, por si quiere editar otra vez
  const fileInputRef = useRef(null);

  const limpiarArchivo = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setArchivo(null);
    setPreviewUrl(null);
    setVideoOriginal(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Deja el archivo (ya recortado o tal cual) listo para publicar
  const aceptarArchivo = (file) => {
    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setError(`El archivo no puede pesar más de ${MAX_FILE_SIZE_MB}MB. Recórtalo para que sea más corto.`);
      return false;
    }
    setError(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setArchivo(file);
    setPreviewUrl(URL.createObjectURL(file));
    return true;
  };

  const handleEditorListo = (resultado) => {
    const original = videoPorEditar;
    setVideoPorEditar(null);
    if (aceptarArchivo(resultado)) setVideoOriginal(original);
  };

  const handleEditorCancelado = () => {
    setVideoPorEditar(null);
    if (!archivo && fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const esImagen = file.type.startsWith('image/');
    const esVideo = file.type.startsWith('video/');

    if (!esImagen && !esVideo) {
      setError('Solo se permiten archivos de imagen o video.');
      return;
    }
    // Los videos pasan primero por el editor (recortar) y no tienen límite de peso hasta después de editarlos
    if (esVideo) {
      setError(null);
      setVideoPorEditar(file);
      return;
    }

    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setError(`El archivo no puede pesar más de ${MAX_FILE_SIZE_MB}MB.`);
      return;
    }

    aceptarArchivo(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!juego) {
      setError('Busca y selecciona a qué juego pertenece esta publicación.');
      return;
    }
    if (!archivo) {
      setError('Adjunta una imagen o un video para publicar.');
      return;
    }
    if (!descripcion.trim()) {
      setError('Escribe una descripción para tu publicación.');
      return;
    }

    setLoading(true);
    setProgreso(0);
    const resultado = await onSubmit(archivo, descripcion.trim(), juego, setProgreso);
    setLoading(false);
    setProgreso(0);

    if (resultado?.ok) {
      setDescripcion('');
      setJuego(juegoFijo);
      limpiarArchivo();
    } else if (resultado?.error) {
      setError(resultado.error);
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      {videoPorEditar && (
        <Suspense fallback={null}>
          <VideoEditor file={videoPorEditar} onCancel={handleEditorCancelado} onConfirm={handleEditorListo} />
        </Suspense>
      )}

      {error && (
        <div className={styles.formError}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {!juegoFijo && (
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>¿De qué juego se trata?</label>
          <GamePicker selected={juego} onSelect={setJuego} />
        </div>
      )}

      {previewUrl ? (
        <div className={styles.previewWrapper}>
          {archivo.type.startsWith('video/') ? (
            <video src={previewUrl} controls className={styles.preview} />
          ) : (
            <img src={previewUrl} alt="Vista previa" className={styles.preview} />
          )}
          <button type="button" className={styles.removePreview} onClick={limpiarArchivo} aria-label="Quitar archivo">
            <X size={16} />
          </button>
          {archivo.type.startsWith('video/') && (
            <button type="button" className={styles.editVideo} onClick={() => setVideoPorEditar(videoOriginal || archivo)}>
              <Scissors size={14} /> Editar video
            </button>
          )}
        </div>
      ) : (
        <label className={styles.dropzone}>
          <ImagePlus size={28} />
          <span>Selecciona una imagen o un video</span>
          <small className={styles.dropHint}>Los videos se pueden recortar antes de subirlos</small>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            onChange={handleFileChange}
            hidden
          />
        </label>
      )}

      <textarea
        className={styles.textarea}
        placeholder="¿Qué estás jugando? Comparte tu opinión con la comunidad..."
        value={descripcion}
        onChange={(e) => setDescripcion(e.target.value)}
        maxLength={1000}
        rows={3}
      />

      <div className={styles.footer}>
        <span className={styles.hint}>Video: +100 pts · Imagen: +50 pts</span>
        <Button type="submit" disabled={loading}>
          {loading ? (progreso > 0 ? `Subiendo... ${progreso}%` : 'Preparando...') : 'Publicar'}
        </Button>
      </div>
    </form>
  );
};
