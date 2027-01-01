import { listScale } from "@/lib/type-colors";
import styles from "./trial.module.css";

export function Ribbon({ id }: { id: string }) {
  // Identity survives sorting, changes to membership and personal renames.
  const value = Array.from(id).reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) >>> 0, 0);
  return <span aria-hidden className={styles.ribbon} style={{ background: `var(--${listScale(value)}-9)` }} />;
}
