import type { ReactNode } from "react";
import styles from "./Page.module.css";

// React 19 moves a <title> rendered anywhere up into <head>, so each page names its tab.
// action sits at the end of the title's line (an (i) for how to use the page).
export function Page({
	title,
	action,
	children,
}: {
	title: string;
	action?: ReactNode;
	children: ReactNode;
}) {
	return (
		<>
			<title>{title}</title>
			{action ? (
				<div className={styles.header}>
					<h1>{title}</h1>
					{action}
				</div>
			) : (
				<h1>{title}</h1>
			)}
			{children}
		</>
	);
}
