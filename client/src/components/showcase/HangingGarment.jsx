import styles from './HangingGarment.module.css';
import GarmentImage from './GarmentImage.jsx';
import { getInfo, getSources } from '../../utils/product.js';

export default function HangingGarment({
  product,
  index,
  active,
  onFocusItem,
  onBlurItem,
  onSelect,
}) {
  const info = getInfo(product, 0, index);

  const swayDur = 3.6 + ((index * 37) % 17) / 10;
  const swayAmp = 1.0 + ((index * 53) % 15) / 14;
  const swayPhase = -((index * 0.83) % 4.5);
  const introDelay = 0.15 + Math.min(index, 14) * 0.09;

  const style = {
    '--intro-delay': `${introDelay}s`,
    '--sway-dur': `${swayDur}s`,
    '--sway-amp': `${swayAmp}deg`,
    '--sway-phase': `${swayPhase}s`,
  };

  return (
    <button
      type="button"
      className={`${styles.item} ${active ? styles.active : ''}`}
      style={style}
      aria-label={`Open ${product.name}`}
      aria-pressed={active}
      onFocus={onFocusItem}
      onBlur={onBlurItem}
      onClick={() => onSelect(product)}
    >
      <span className={styles.swing}>
        <span className={styles.card}>

          {/* SIDE VIEW */}

          <span className={`${styles.pane} ${styles.side}`}>
            <GarmentImage
              className={styles.img}
              sources={getSources(product, 0, 'side')}
              type={product.type}
              color={info.fill}
              view="side"
            />
          </span>

          {/* FRONT VIEW */}

          <span className={`${styles.pane} ${styles.front}`}>
            <GarmentImage
              className={styles.img}
              sources={getSources(product, 0, 'front')}
              type={product.type}
              color={info.fill}
              view="front"
            />
          </span>

        </span>
      </span>
    </button>
  );
}