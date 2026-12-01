import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

// The app can't do Cloudflare Access's email login, so it sends a service token.
// ponytail: EXPO_PUBLIC_ vars are baked into the bundle. Fine for an app that only
// lives on your own phone; revoke the token in Cloudflare if the phone is lost.
const accessHeaders = {
	"CF-Access-Client-Id": process.env.EXPO_PUBLIC_CF_ACCESS_CLIENT_ID ?? "",
	"CF-Access-Client-Secret":
		process.env.EXPO_PUBLIC_CF_ACCESS_CLIENT_SECRET ?? "",
};

// ponytail: plain fetch for the one call. Switch to the typed hono client
// (like apps/web/src/api.ts) when the app calls more of the API.
async function createTag(): Promise<string> {
	const res = await fetch("https://vesta.rwalsh.uk/api/tags", {
		method: "POST",
		headers: accessHeaders,
	});
	// Without a valid token, Access answers with its login page, not JSON.
	if (!res.headers.get("content-type")?.includes("application/json")) {
		throw new Error(
			`No JSON from the API (${res.status}). Check the Access token in apps/mobile/.env.`,
		);
	}
	if (!res.ok) throw new Error(`Couldn't create a tag (${res.status}).`);
	const { url } = (await res.json()) as { url: string };
	return url;
}

export default function App() {
	const [url, setUrl] = useState<string>();
	const [error, setError] = useState<string>();
	const [busy, setBusy] = useState(false);

	async function newTag() {
		setBusy(true);
		setError(undefined);
		try {
			setUrl(await createTag());
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e));
		} finally {
			setBusy(false);
		}
	}

	return (
		<View style={styles.screen}>
			<Text style={styles.title}>New tag</Text>
			{/* ponytail: until NFC writing lands, press and hold to copy it into NFC Tools. */}
			{url && (
				<Text selectable style={styles.url}>
					{url}
				</Text>
			)}
			<Pressable
				accessibilityRole="button"
				disabled={busy}
				onPress={newTag}
				style={[styles.button, busy && styles.disabled]}
			>
				<Text style={styles.buttonText}>
					{url ? "Another tag" : "Create tag"}
				</Text>
			</Pressable>
			{error && (
				<Text accessibilityRole="alert" style={styles.error}>
					{error}
				</Text>
			)}
			<StatusBar style="dark" />
		</View>
	);
}

// Same palette as apps/web/src/index.css.
const ink = "#000f08";
const styles = StyleSheet.create({
	screen: {
		flex: 1,
		justifyContent: "center",
		gap: 16,
		padding: 16,
		backgroundColor: "#ffffff",
	},
	title: { fontSize: 28, fontWeight: "600", color: ink },
	url: { fontFamily: "Menlo", fontSize: 16, color: ink },
	button: {
		minHeight: 48,
		justifyContent: "center",
		alignItems: "center",
		borderRadius: 12,
		backgroundColor: "#31e981",
	},
	disabled: { opacity: 0.6 },
	buttonText: { fontSize: 16, fontWeight: "600", color: ink },
	error: {
		padding: 12,
		borderRadius: 8,
		overflow: "hidden",
		backgroundColor: "#a31621",
		color: "#ffffff",
	},
});
