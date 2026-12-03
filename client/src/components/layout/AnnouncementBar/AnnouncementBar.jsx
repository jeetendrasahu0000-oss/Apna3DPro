import styles from './AnnouncementBar.module.css';

const messages = [
  'Welcome to Apna Mens Wear',
  'Premium menswear',
  'New collection available',
  'Style. Fashion. You.',
];

export default function AnnouncementBar() {
  return (
    <div className={styles.bar} role="region" aria-label="Announcements">
      <div className={styles.track}>
        {[0, 1].map((copy) => (
          <div
            className={styles.group}
            key={copy}
            aria-hidden={copy === 1 ? 'true' : undefined}
          >
            {messages.map((message) => (
              <span className={styles.message} key={message}>
                {message}
                <span className={styles.separator} aria-hidden="true" />
              </span>
            ))}
          </div>
        ))}
      </div>

      <span className={styles.srOnly}>
        Welcome to Apna Mens Wear. Premium menswear. New collection available.
      </span>
    </div>
  );
}