import type { ComponentProps } from "react";
// Same look as Input, so every form control matches.
import styles from "./Input.module.css";

export function Select(props: ComponentProps<"select">) {
	return <select className={styles.input} {...props} />;
}
