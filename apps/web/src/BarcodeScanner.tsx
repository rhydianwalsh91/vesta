import { BarcodeDetector, prepareZXingModule } from "barcode-detector/ponyfill";
import { useEffect, useEffectEvent, useRef, useState } from "react";
// Must be the zxing-wasm version barcode-detector uses (package.json pins it).
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";
import styles from "./BarcodeScanner.module.css";
import { Button, TorchIcon } from "./ui";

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
// How long the viewfinder flashes after a read, before onDetect.
const FLASH_MS = 300;

// The back camera filling the screen, with a viewfinder in the middle,
// reading barcodes until it finds one: then the viewfinder flashes and the
// phone buzzes (where it can). A torch button shows if the camera has one.
// Kept apart from the pantry so another feature (a food diary) could reuse it.
export default function BarcodeScanner({
	onDetect,
}: {
	onDetect: (barcode: string) => void;
}) {
	const video = useRef<HTMLVideoElement>(null);
	const [error, setError] = useState<string>();
	const [found, setFound] = useState(false);
	// The camera, once it's known to have a torch; and whether that's on.
	const [torch, setTorch] = useState<MediaStreamTrack>();
	const [lit, setLit] = useState(false);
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
			setError("The camera only works over HTTPS. Enter the code instead.");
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
				const [track] = s.getVideoTracks();
				// Not every browser lists torch in its types, or has one at all.
				if (track && "torch" in (track.getCapabilities?.() ?? {}))
					setTorch(track);
				// A few looks a second is plenty, and leaves the phone responsive.
				const look = async () => {
					if (stopped) return;
					const [hit] = await detector.detect(v).catch(() => []);
					if (hit && !stopped) {
						stop();
						setFound(true);
						navigator.vibrate?.(40);
						timer = window.setTimeout(() => detected(hit.rawValue), FLASH_MS);
					} else timer = window.setTimeout(look, 200);
				};
				look();
			})
			.catch(() =>
				setError(
					"Couldn't open the camera. Allow it in Settings, or enter the code instead.",
				),
			);
		return stop;
	}, []);

	return (
		<div className={styles.scanner}>
			{error ? (
				<p className={styles.error} role="alert">
					{error}
				</p>
			) : (
				// playsInline and muted: without them, iPhone plays it full screen
				// or not at all.
				<video
					ref={video}
					className={styles.video}
					playsInline
					muted
					aria-label="Camera: point it at a barcode"
				/>
			)}
			{!error && <div className={styles.viewfinder} data-found={found} />}
			{torch && (
				<span className={styles.torch}>
					<Button
						variant="neutral"
						icon
						aria-label="Torch"
						aria-pressed={lit}
						onClick={() =>
							torch
								.applyConstraints({
									advanced: [{ torch: !lit } as MediaTrackConstraintSet],
								})
								.then(
									() => setLit(!lit),
									() => setTorch(undefined),
								)
						}
					>
						<TorchIcon />
					</Button>
				</span>
			)}
		</div>
	);
}
