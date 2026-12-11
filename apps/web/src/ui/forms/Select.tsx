import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";
// Same look as Input, so every form control matches.
import inputStyles from "./Input.module.css";
import styles from "./Select.module.css";

// The browser's own arrow sits against the border, and Safari ignores padding
// for it, so it's hidden and Lucide's chevron is drawn in its place.
export function Select(props: ComponentProps<"select">) {
	return (
		<span className={styles.wrap}>
			<select className={`${inputStyles.input} ${styles.select}`} {...props} />
			<ChevronDown className={styles.chevron} size={20} />
		</span>
	);
}
