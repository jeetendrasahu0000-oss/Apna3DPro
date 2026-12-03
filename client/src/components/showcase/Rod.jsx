import styles from './Rod.module.css';

// Realistic brushed-steel hanging rod with a wall holder (flange + collar) on the left and right.
function Holder({ side }) {
  return (
    <div className={`${styles.holder} ${side === 'left' ? styles.left : styles.right}`}>
      <span className={styles.plate}>
        <i className={styles.screw} />
        <i className={styles.screw} />
      </span>
      <span className={styles.collar} />
      <span className={styles.ring} />
    </div>
  );
}

export default function Rod() {
  return (
    <div className={styles.rod} aria-hidden="true">
      <div className={styles.bar} />
      <Holder side="left" />
      <Holder side="right" />
    </div>
  );
}
