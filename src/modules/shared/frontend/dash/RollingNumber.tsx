import styles from './RollingNumber.module.css';

// A scoreboard number: each digit spins round once and lands. Pure CSS, so a zero moves too.
export default function RollingNumber({ value }: { value: string }) {
  return (
    <strong className={styles.number}>
      {/* Screen readers get the plain figure; the spinning digits are hidden from them */}
      <span className={styles.spoken}>{value}</span>
      {/* No thousands commas on the big figures */}
      {[...value.replace(/,/g, '')].map((char, i) =>
        /\d/.test(char) ? (
          <b key={i} aria-hidden="true" className={styles.reel}>
            <i style={{ '--to': 10 + Number(char), animationDelay: `${i * 0.12}s` } as React.CSSProperties}>
              {Array.from({ length: 20 }, (_, n) => <em key={n}>{n % 10}</em>)}
            </i>
          </b>
        ) : (
          <b key={i} aria-hidden="true">{char}</b>
        ),
      )}
    </strong>
  );
}
