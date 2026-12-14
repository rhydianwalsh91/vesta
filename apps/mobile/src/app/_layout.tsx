import {
	focusManager,
	QueryClient,
	QueryClientProvider,
} from "@tanstack/react-query";
import { Stack, ThemeProvider } from "expo-router";
import { AppState } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { navigationTheme } from "../theme";

// One cache for the whole app; every useQuery reads from it.
const queryClient = new QueryClient();

AppState.addEventListener("change", (state) => {
	focusManager.setFocused(state === "active");
});

// Opened straight from a link (an NFC tag), a sheet still has the tabs under it.
export const unstable_settings = { initialRouteName: "(tabs)" };

export default function RootLayout() {
	return (
		// Swipes and other gestures only work inside this.
		<GestureHandlerRootView style={{ flex: 1 }}>
			<QueryClientProvider client={queryClient}>
				<ThemeProvider value={navigationTheme}>
					<Stack>
						<Stack.Screen name="(tabs)" options={{ headerShown: false }} />
						<Stack.Screen
							name="t/[tagId]"
							options={{
								presentation: "formSheet",
								sheetAllowedDetents: [0.5, 1],
								sheetGrabberVisible: true,
								headerShown: false,
								contentStyle: { backgroundColor: "transparent" },
							}}
						/>
						<Stack.Screen
							name="aisle/[id]"
							options={{
								presentation: "formSheet",
								sheetAllowedDetents: [0.6, 1],
								sheetGrabberVisible: true,
								headerShown: false,
								contentStyle: { backgroundColor: "transparent" },
							}}
						/>
						<Stack.Screen
							name="location/[id]"
							options={{
								presentation: "formSheet",
								sheetAllowedDetents: "fitToContents",
								sheetGrabberVisible: true,
								headerShown: false,
								contentStyle: { backgroundColor: "transparent" },
							}}
						/>
						<Stack.Screen
							name="scan"
							options={{ presentation: "fullScreenModal", headerShown: false }}
						/>
						<Stack.Screen
							name="barcode/[code]"
							options={{
								presentation: "formSheet",
								sheetAllowedDetents: [0.6, 1],
								sheetGrabberVisible: true,
								headerShown: false,
								contentStyle: { backgroundColor: "transparent" },
							}}
						/>
						<Stack.Screen
							name="add"
							options={{
								presentation: "formSheet",
								sheetAllowedDetents: "fitToContents",
								sheetGrabberVisible: true,
								headerShown: false,
								contentStyle: { backgroundColor: "transparent" },
							}}
						/>
						<Stack.Screen
							name="entry/[id]"
							options={{
								// Just as tall as what's in it.
								presentation: "formSheet",
								sheetAllowedDetents: "fitToContents",
								sheetGrabberVisible: true,
								headerShown: false,
								// See-through, so iOS 26 draws the sheet in its own Liquid Glass.
								contentStyle: { backgroundColor: "transparent" },
							}}
						/>
						<Stack.Screen
							name="item/[id]"
							options={{
								// iOS's own sheet: opens at half height, drag up for full.
								presentation: "formSheet",
								sheetAllowedDetents: [0.5, 1],
								sheetGrabberVisible: true,
								headerShown: false,
								// See-through, so iOS 26 draws the sheet in its own Liquid Glass.
								contentStyle: { backgroundColor: "transparent" },
							}}
						/>
					</Stack>
				</ThemeProvider>
			</QueryClientProvider>
		</GestureHandlerRootView>
	);
}
