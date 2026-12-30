import styles from './Wordmark.module.css';

/** The name of the game with two inks crossing behind it. It is the same in every language. */
export function Wordmark() {
  return (
    <span className={styles.wordmark} lang="es">
      <span>Tintas</span> <span>Cruzadas</span>
    </span>
  );
}
