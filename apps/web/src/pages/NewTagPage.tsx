import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { client } from "../api";

// Always the real domain, even in dev: this URL goes on a physical sticker.
const tagUrl = (id: string) => `https://vesta.rwalsh.uk/t/${id}`;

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
			return tagUrl((await res.json()).id);
		},
		onMutate: () => setCopied(undefined),
	});

	return (
		<>
			<h1>New tag</h1>
			{url && (
				<>
					<p className="tag-url">{url}</p>
					<button
						type="button"
						className="primary"
						onClick={() =>
							navigator.clipboard.writeText(url).then(
								() => setCopied(true),
								() => setCopied(false),
							)
						}
					>
						{copied ? "Copied" : "Copy"}
					</button>
					{copied === false && (
						<p className="error" role="alert">
							Couldn't copy. Tap the link above to select it instead.
						</p>
					)}
					<p>
						In NFC Tools: Write, Add a record, URL, paste it, then Write and
						hold the sticker to your phone. Tap the sticker afterwards to say
						what it's on.
					</p>
				</>
			)}
			<button
				type="button"
				className={url ? undefined : "primary"}
				disabled={isPending}
				onClick={() => mutate()}
			>
				{url ? "Another tag" : "Create tag"}
			</button>
			{isError && (
				<p className="error" role="alert">
					Couldn't create a tag.
				</p>
			)}
			<Link to="/list">View list</Link>
		</>
	);
}
