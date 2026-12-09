import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { client } from "../api";
import { Alert, Button, Page } from "../ui";
import styles from "./NewTagPage.module.css";

// iPhone browsers can't write NFC (no Web NFC), so the URL is copied into NFC Tools.
export function NewTagPage() {
	const [copied, setCopied] = useState<boolean>();
	const {
		mutate,
		data: url,
		isPending,
		isError,
	} = useMutation({
		mutationFn: async () => {
			const res = await client.api.tags.$post();
			if (!res.ok) throw new Error(`POST /api/tags failed: ${res.status}`);
			return (await res.json()).url;
		},
		onMutate: () => setCopied(undefined),
	});

	return (
		<Page title="New tag">
			{url && (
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
						<Alert>
							Couldn't copy. Tap the link above to select it instead.
						</Alert>
					)}
					<p>
						In NFC Tools: Write, Add a record, URL, paste it, then Write and
						hold the sticker to your phone. Tap the sticker afterwards to say
						what it's on.
					</p>
				</>
			)}
			<Button
				variant={url ? "default" : "primary"}
				disabled={isPending}
				onClick={() => mutate()}
			>
				{url ? "Another tag" : "Create tag"}
			</Button>
			{isError && <Alert>Couldn't create a tag.</Alert>}
			<Link to="/shopping">View list</Link>
		</Page>
	);
}
