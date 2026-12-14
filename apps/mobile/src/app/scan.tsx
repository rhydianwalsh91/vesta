import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { router, useIsFocused } from "expo-router";
import { type SFSymbol, SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Surface } from "../ui";

// Scan a product's barcode, full screen. Each read opens a sheet over the
// camera: straight to the item if one of yours has that barcode, or "What's
// this?" the first time. Closing that sheet comes back here, ready for the
// next, so you can go along a shelf.
export default function ScanScreen() {
	const [permission, requestPermission] = useCameraPermissions();
	const insets = useSafeAreaInsets();
	// Under a sheet, the camera pauses and stops reading.
	const focused = useIsFocused();
	const [torch, setTorch] = useState(false);
	// One read at a time: the camera reports the same code many times a second.
	const reading = useRef(false);
	useEffect(() => {
		if (focused) reading.current = false;
	}, [focused]);

	const found = (code: string) => {
		if (reading.current) return;
		reading.current = true;
		Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
		router.push({ pathname: "/barcode/[code]", params: { code } });
	};
	// For when the camera can't read it: the digits under the bars.
	const typeIt = () =>
		Alert.prompt(
			"Enter the code",
			"The 8 to 14 digits under the barcode.",
			(text) => {
				const digits = text.trim();
				if (/^\d{8,14}$/.test(digits)) found(digits);
				else Alert.alert("That isn't a barcode", "It's 8 to 14 digits.");
			},
			"plain-text",
			"",
			"number-pad",
		);

	return (
		<View style={styles.screen}>
			{permission?.granted ? (
				<>
					<CameraView
						style={StyleSheet.absoluteFill}
						facing="back"
						active={focused}
						enableTorch={torch}
						// The codes on things you buy; QR codes etc. can't misfire.
						barcodeScannerSettings={{
							barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"],
						}}
						onBarcodeScanned={({ data }) => focused && found(data)}
					/>
					<View style={styles.viewfinder} />
				</>
			) : (
				permission && (
					<View style={styles.ask}>
						<Text style={styles.text}>
							Vesta needs the camera to read barcodes.
						</Text>
						<Button
							label="Allow the camera"
							primary
							onPress={requestPermission}
						/>
					</View>
				)
			)}
			<View style={[styles.top, { top: insets.top + 8 }]}>
				<Round icon="xmark" label="Close" onPress={() => router.back()} />
				{permission?.granted && (
					<Round
						icon={torch ? "flashlight.on.fill" : "flashlight.off.fill"}
						label={torch ? "Torch off" : "Torch on"}
						onPress={() => setTorch(!torch)}
					/>
				)}
			</View>
			<View style={[styles.bottom, { bottom: insets.bottom + 24 }]}>
				<Text style={styles.text}>Point the camera at a barcode</Text>
				<Pressable onPress={typeIt} hitSlop={8}>
					<Text style={styles.link}>Enter code manually</Text>
				</Pressable>
			</View>
		</View>
	);
}

// A round glass button over the camera.
function Round({
	icon,
	label,
	onPress,
}: {
	icon: SFSymbol;
	label: string;
	onPress: () => void;
}) {
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityLabel={label}
			onPress={onPress}
		>
			<Surface style={styles.round}>
				<SymbolView name={icon} tintColor="white" size={20} />
			</Surface>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	screen: { flex: 1, backgroundColor: "black" },
	viewfinder: {
		position: "absolute",
		alignSelf: "center",
		top: "38%",
		width: 280,
		height: 160,
		borderRadius: 24,
		borderCurve: "continuous",
		borderWidth: 3,
		borderColor: "rgba(255, 255, 255, 0.85)",
	},
	ask: { flex: 1, justifyContent: "center", gap: 16, padding: 32 },
	top: {
		position: "absolute",
		left: 16,
		right: 16,
		flexDirection: "row",
		justifyContent: "space-between",
	},
	round: {
		width: 44,
		height: 44,
		borderRadius: 22,
		alignItems: "center",
		justifyContent: "center",
	},
	bottom: {
		position: "absolute",
		left: 0,
		right: 0,
		alignItems: "center",
		gap: 10,
	},
	text: { fontSize: 17, color: "white", textAlign: "center" },
	link: { fontSize: 17, fontWeight: "600", color: "white" },
});
