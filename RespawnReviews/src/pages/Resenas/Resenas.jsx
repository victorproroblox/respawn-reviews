// src/pages/Resenas/Resenas.jsx
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, MessageSquareText, Gamepad2, ArrowRight } from 'lucide-react';
import { fetchTodasCalificaciones } from '../../services/calificacionesApi';
import { StarRating } from '../../components/StarRating/StarRating';
import { Avatar } from '../../components/Avatar/Avatar';
import { Button } from '../../components/Button/Button';
import styles from './Resenas.module.css';

const POR_CATEGORIA_EN_VISTA_GENERAL = 3;
const TODAS = 'Todas';

const formatearFecha = (iso) =>
  new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });

const ORDENES = {
  recientes: { label: 'Más recientes', fn: (a, b) => new Date(b.creado_en) - new Date(a.creado_en) },
  mejores: { label: 'Mejor calificadas', fn: (a, b) => Number(b.puntuacion) - Number(a.puntuacion) || new Date(b.creado_en) - new Date(a.creado_en) },
  peores: { label: 'Menor calificación', fn: (a, b) => Number(a.puntuacion) - Number(b.puntuacion) || new Date(b.creado_en) - new Date(a.creado_en) },
};

const TarjetaResena = ({ r }) => (
  <article className={styles.card}>
    <Link to={`/game/${r.juego_api_id}`} className={styles.game}>
      <Gamepad2 size={16} />
      <span>{r.juego_nombre || 'Juego'}</span>
    </Link>
    <StarRating value={Number(r.puntuacion)} size={16} />
    <p className={styles.comment}>{r.comentario}</p>
    <footer className={styles.footer}>
      <Avatar src={r.usuario_avatar_url} alt={r.usuario_nombre} size={26} />
      <span className={styles.author}>{r.usuario_nombre}</span>
      <time className={styles.date} dateTime={r.creado_en}>{formatearFecha(r.creado_en)}</time>
    </footer>
  </article>
);

export const Resenas = () => {
  const [resenas, setResenas] = useState(null); // null = cargando
  const [error, setError] = useState(null);
  const [categoria, setCategoria] = useState(TODAS);
  const [orden, setOrden] = useState('recientes');

  useEffect(() => {
    let cancelado = false;
    fetchTodasCalificaciones()
      .then((data) => { if (!cancelado) setResenas(data.calificaciones || []); })
      .catch((err) => { if (!cancelado) setError(err.message); });
    return () => { cancelado = true; };
  }, []);

  // Categorías con su cantidad de reseñas, de la más grande a la más chica ("Sin categoría" al final)
  const categorias = useMemo(() => {
    const conteo = new Map();
    (resenas || []).forEach((r) => conteo.set(r.juego_genero, (conteo.get(r.juego_genero) || 0) + 1));
    return [...conteo.entries()].sort((a, b) => {
      if (a[0] === 'Sin categoría') return 1;
      if (b[0] === 'Sin categoría') return -1;
      return b[1] - a[1] || a[0].localeCompare(b[0], 'es');
    });
  }, [resenas]);

  const ordenadas = useMemo(() => [...(resenas || [])].sort(ORDENES[orden].fn), [resenas, orden]);

  const grupos = useMemo(() => {
    const mapa = new Map();
    ordenadas.forEach((r) => {
      if (!mapa.has(r.juego_genero)) mapa.set(r.juego_genero, []);
      mapa.get(r.juego_genero).push(r);
    });
    return categorias.map(([nombre]) => [nombre, mapa.get(nombre) || []]);
  }, [ordenadas, categorias]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Reseñas de la comunidad</h1>
          <p className={styles.subtitle}>Lo que opinan los gamers, organizado por categoría de juego.</p>
        </div>
        <Link to="/games"><Button variant="outline">Califica un juego</Button></Link>
      </header>

      {error ? (
        <p className={styles.state}>{error}</p>
      ) : resenas === null ? (
        <div className={styles.state}><Loader2 className={styles.spinner} size={34} /></div>
      ) : resenas.length === 0 ? (
        <div className={styles.state}>
          <MessageSquareText size={34} />
          <p>Todavía no hay reseñas. <Link to="/games">Sé el primero en calificar un juego</Link>.</p>
        </div>
      ) : (
        <>
          <div className={styles.toolbar}>
            <div className={styles.chips} role="tablist" aria-label="Categorías">
              {[[TODAS, resenas.length], ...categorias].map(([nombre, total]) => (
                <button
                  key={nombre}
                  type="button"
                  role="tab"
                  aria-selected={categoria === nombre}
                  className={`${styles.chip} ${categoria === nombre ? styles.chipActive : ''}`}
                  onClick={() => setCategoria(nombre)}
                >
                  {nombre} <span className={styles.count}>{total}</span>
                </button>
              ))}
            </div>
            <label className={styles.sort}>
              <span>Ordenar por</span>
              <select value={orden} onChange={(e) => setOrden(e.target.value)}>
                {Object.entries(ORDENES).map(([clave, o]) => <option key={clave} value={clave}>{o.label}</option>)}
              </select>
            </label>
          </div>

          {categoria === TODAS ? (
            grupos.map(([nombre, lista]) => (
              <section key={nombre} className={styles.group}>
                <div className={styles.groupHeader}>
                  <h2>{nombre} <span className={styles.count}>{lista.length}</span></h2>
                  {lista.length > POR_CATEGORIA_EN_VISTA_GENERAL && (
                    <button type="button" className={styles.more} onClick={() => setCategoria(nombre)}>
                      Ver las {lista.length} <ArrowRight size={15} />
                    </button>
                  )}
                </div>
                <div className={styles.grid}>
                  {lista.slice(0, POR_CATEGORIA_EN_VISTA_GENERAL).map((r) => <TarjetaResena key={r.id} r={r} />)}
                </div>
              </section>
            ))
          ) : (
            <section className={styles.group}>
              <div className={styles.groupHeader}>
                <h2>{categoria} <span className={styles.count}>{(grupos.find(([n]) => n === categoria)?.[1] || []).length}</span></h2>
              </div>
              <div className={styles.grid}>
                {(grupos.find(([n]) => n === categoria)?.[1] || []).map((r) => <TarjetaResena key={r.id} r={r} />)}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
