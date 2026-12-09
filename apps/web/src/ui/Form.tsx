import type { ComponentProps } from "react";
import styles from "./Form.module.css";

export function Form(props: ComponentProps<"form">) {
	return <form className={styles.form} {...props} />;
}
