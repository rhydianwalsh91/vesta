import type { ReactNode } from "react";
import styles from "./List.module.css";

export function List({ children }: { children: ReactNode }) {
	return <ul className={styles.list}>{children}</ul>;
}
