import { Search } from "lucide-react";
import type { ComponentProps } from "react";
import styles from "./Input.module.css";

export function Input(props: ComponentProps<"input">) {
	return <input className={styles.input} {...props} />;
}

// A search box: magnifier on the left, iOS's own clear button on the right.
export function SearchInput(props: Omit<ComponentProps<"input">, "type">) {
	return (
		<span className={styles.search}>
			<Search size={18} aria-hidden />
			<input className={styles.input} type="search" {...props} />
		</span>
	);
}
