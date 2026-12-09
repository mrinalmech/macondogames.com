import styles from "./bot-trap.module.scss";

// A field people never see and bots that fill every input do. The server
// action refuses a message that fills it.
export function BotTrap() {
  return (
    <div className={styles.trap} aria-hidden="true">
      <label>
        Website
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}
