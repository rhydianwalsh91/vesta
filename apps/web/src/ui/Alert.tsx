import type { ReactNode } from "react";
import styles from "./Alert.module.css";

// role="alert" makes screen readers announce the message as soon as it appears.
export function Alert({ children }: { children: ReactNode }) {
	return (
		<p className={styles.alert} role="alert">
			{children}
		</p>
	);
}
