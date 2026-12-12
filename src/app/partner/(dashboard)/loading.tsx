import styles from './loading.module.css';

// Shown inside the partner shell while a page loads: the shape of a page, so nothing jumps when it arrives
export default function Loading() {
  return (
    <div className={styles.page} aria-busy="true" aria-live="polite">
      <span className={styles.sr}>Loading…</span>
      <div aria-hidden="true" className={styles.banner}>
        <i className={styles.title} />
        <i className={styles.line} />
      </div>
      <div aria-hidden="true" className={styles.cards}>
        <i /><i /><i />
      </div>
      <div aria-hidden="true" className={styles.rows}>
        <i /><i /><i /><i />
      </div>
    </div>
  );
}
