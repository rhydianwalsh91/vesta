import { type ReactNode, useState } from "react";
import { Alert, Button } from "../ui";
import styles from "./TagUrl.module.css";

// A tag's URL to copy into NFC Tools: iPhone browsers can't write NFC (no Web
// NFC). children says what to do once the sticker is written.
export function TagUrl({
	url,
	children,
}: {
	url: string;
	children: ReactNode;
}) {
	const [copied, setCopied] = useState<boolean>();
	return (
		<>
			<p className={styles.tagUrl}>{url}</p>
			<Button
				variant="primary"
				onClick={() =>
					navigator.clipboard.writeText(url).then(
						() => setCopied(true),
						() => setCopied(false),
					)
				}
			>
				{copied ? "Copied" : "Copy"}
			</Button>
			{copied === false && (
				<Alert>Couldn't copy. Tap the link above to select it instead.</Alert>
			)}
			<p>
				In NFC Tools: Write, Add a record, URL, paste it, then Write and hold
				the sticker to your phone. {children}
			</p>
		</>
	);
}
