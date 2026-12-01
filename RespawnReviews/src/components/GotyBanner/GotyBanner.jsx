// src/components/GotyBanner/GotyBanner.jsx
import { Trophy, ExternalLink } from 'lucide-react';
import styles from './GotyBanner.module.css';

// Página oficial donde se vota por el Juego del Año (The Game Awards)
export const GOTY_VOTE_URL = 'https://thegameawards.com/';

// Banner de la página principal: todo el bloque es un enlace que abre la página oficial de votación.
export const GotyBanner = () => (
  <a
    className={styles.banner}
    href={GOTY_VOTE_URL}
    target="_blank"
    rel="noopener noreferrer"
    aria-label="Vota por el Juego del Año en la página oficial de The Game Awards (se abre en una pestaña nueva)"
  >
    <span className={styles.glow} aria-hidden="true" />
    <span className={styles.trophy} aria-hidden="true"><Trophy size={34} /></span>

    <span className={styles.text}>
      <span className={styles.kicker}>Temporada de premios</span>
      <strong className={styles.title}>¡Vota por el Juego del Año!</strong>
      <span className={styles.subtitle}>Elige a tu favorito en la página oficial de The Game Awards.</span>
    </span>

    <span className={styles.cta}>
      Votar ahora <ExternalLink size={16} />
    </span>
  </a>
);
