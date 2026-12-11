import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router";
import { client } from "../api";
import { Alert, Button, Page } from "../ui";
import { TagUrl } from "./TagUrl";

export function NewTagPage() {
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
	});

	return (
		<Page title="New tag">
			{/* key: a new tag starts with a fresh Copy button. */}
			{url && (
				<TagUrl key={url} url={url}>
					Tap the sticker afterwards to say what it's on.
				</TagUrl>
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
