import styles from './Scene.module.css';
import Platform from './Platform.jsx';

// Background of both screens: sky + 3-D platform + 3 parallax cloud layers that
// drift LEFT -> RIGHT forever. The clouds are pre-rendered seamless textures
// (public/clouds/*.webp) so the loop has no gap, jump or flicker, and
// pointer-events are disabled so they never block clicks on the clothes.
export default function Scene() {
  return (
    <div className={styles.scene} aria-hidden="true">
      <div className={styles.sky} />

      <div className={`${styles.layer} ${styles.back}`}>
        <div className={styles.track} />
      </div>

      <Platform />

      <div className={`${styles.layer} ${styles.mid}`}>
        <div className={styles.track} />
      </div>

      <div className={styles.mist} />

      <div className={`${styles.layer} ${styles.front}`}>
        <div className={styles.track} />
      </div>
    </div>
  );
}
