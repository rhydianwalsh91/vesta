import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { Button } from "../buttons/Button";
import styles from "./Sheet.module.css";

// A panel that slides up from the bottom over the page. It's a native modal
// <dialog>, so the page behind is dimmed and can't be tapped, and Escape closes it.
export function Sheet({
	open,
	onClose,
	title,
	children,
}: {
	open: boolean;
	onClose: () => void;
	title: string;
	children: ReactNode;
}) {
	const dialog = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		const d = dialog.current;
		if (!d) return;
		if (open && !d.open) {
			d.showModal();
			// Ready to type: the dialog would otherwise focus the close button.
			d.querySelector("input")?.focus();
		}
		if (!open && d.open) d.close();
	}, [open]);

	return (
		// The content fills the dialog, so a click on the dialog itself is a tap
		// on the dimmed backdrop. Keyboards close it with Escape instead.
		// biome-ignore lint/a11y/useKeyWithClickEvents: Escape is built in
		<dialog
			ref={dialog}
			className={styles.sheet}
			onClose={onClose}
			onClick={(e) => e.target === e.currentTarget && onClose()}
		>
			<div className={styles.content}>
				<div className={styles.grabber} />
				<div className={styles.header}>
					<h2 className={styles.title}>{title}</h2>
					<Button variant="neutral" icon aria-label="Close" onClick={onClose}>
						<X />
					</Button>
				</div>
				{children}
			</div>
		</dialog>
	);
}
