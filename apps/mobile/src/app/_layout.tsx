import { Stack, ThemeProvider } from "expo-router";
import { navigationTheme } from "../theme";

// The root of the app: one stack (a pile of screens) that every screen sits in.
// The tab bar is its first screen. Sheets like Add will slide up over it later.
export default function RootLayout() {
	return (
		// Every stack inside reads its colours from here.
		<ThemeProvider value={navigationTheme}>
			<Stack>
				{/* Each tab draws its own header, so the root stack shows none. */}
				<Stack.Screen name="(tabs)" options={{ headerShown: false }} />
			</Stack>
		</ThemeProvider>
	);
}
