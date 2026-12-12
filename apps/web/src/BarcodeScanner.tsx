import { BarcodeDetector, prepareZXingModule } from "barcode-detector/ponyfill";
import { useEffect, useEffectEvent, useRef, useState } from "react";
// Must be the zxing-wasm version barcode-detector uses (package.json pins it).
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";
import styles from "./BarcodeScanner.module.css";
import { Alert } from "./ui";

// iPhone Safari has no BarcodeDetector, so this is the polyfill: a ~1 MB
// .wasm decoder. Served by Vesta rather than the default CDN. The page loads
// this file lazily, so the decoder only downloads when a scanner opens.
prepareZXingModule({
	overrides: {
		locateFile: (path, prefix) =>
			path.endsWith(".wasm") ? wasmUrl : prefix + path,
	},
});
// The codes on things you buy. QR codes etc. are left out so they can't misfire.
const detector = new BarcodeDetector({
	formats: ["ean_13", "ean_8", "upc_a", "upc_e"],
});

// The back camera, reading barcodes until it finds one. Kept apart from the
// pantry so another feature (a food diary) could reuse it.
export default function BarcodeScanner({
	onDetect,
}: {
	onDetect: (barcode: string) => void;
}) {
	const video = useRef<HTMLVideoElement>(null);
	const [error, setError] = useState<string>();
	// The latest onDetect, without restarting the camera when it changes.
	const detected = useEffectEvent(onDetect);

	useEffect(() => {
		let stopped = false;
		let stream: MediaStream | undefined;
		let timer: number | undefined;
		const stop = () => {
			stopped = true;
			clearTimeout(timer);
			for (const track of stream?.getTracks() ?? []) track.stop();
		};

		// Browsers only offer the camera over HTTPS (or on localhost).
		if (!navigator.mediaDevices) {
			setError("The camera only works over HTTPS. Type the number instead.");
			return;
		}
		navigator.mediaDevices
			.getUserMedia({ video: { facingMode: "environment" } })
			.then(async (s) => {
				stream = s;
				const v = video.current;
				if (stopped || !v) return stop();
				v.srcObject = s;
				await v.play();
				// A few looks a second is plenty, and leaves the phone responsive.
				const look = async () => {
					if (stopped) return;
					const [found] = await detector.detect(v).catch(() => []);
					if (found && !stopped) {
						stop();
						detected(found.rawValue);
					} else timer = window.setTimeout(look, 200);
				};
				look();
			})
			.catch(() =>
				setError(
					"Couldn't open the camera. Allow it in Settings, or type the number instead.",
				),
			);
		return stop;
	}, []);

	if (error) return <Alert>{error}</Alert>;
	// playsInline and muted: without them, iPhone plays it full screen or not at all.
	return (
		<video
			ref={video}
			className={styles.video}
			playsInline
			muted
			aria-label="Camera: point it at a barcode"
		/>
	);
}
