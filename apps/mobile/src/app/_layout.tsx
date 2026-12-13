import {
	focusManager,
	QueryClient,
	QueryClientProvider,
} from "@tanstack/react-query";
import { Stack, ThemeProvider } from "expo-router";
import { AppState } from "react-native";
import { navigationTheme } from "../theme";

// One cache for the whole app; every useQuery reads from it.
const queryClient = new QueryClient();

AppState.addEventListener("change", (state) => {
	focusManager.setFocused(state === "active");
});

export default function RootLayout() {
	return (
		<QueryClientProvider client={queryClient}>
			{}
			<ThemeProvider value={navigationTheme}>
				<Stack>
					{}
					<Stack.Screen name="(tabs)" options={{ headerShown: false }} />
				</Stack>
			</ThemeProvider>
		</QueryClientProvider>
	);
}
