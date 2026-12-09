import type { ComponentProps } from "react";
import styles from "./Form.module.css";

// inline: one row, with the first control taking the spare width (a box and its button).
export function Form({
	inline = false,
	...props
}: ComponentProps<"form"> & { inline?: boolean }) {
	return <form className={styles.form} data-inline={inline} {...props} />;
}
