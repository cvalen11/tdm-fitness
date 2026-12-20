import { useEffect, useRef, useState } from "react";
import { createFrameReader } from "../../lib/barcode";

const FRAME_INTERVAL_MS = 120;

/**
 * Live camera barcode scanner: point the phone at a barcode and it reads
 * it automatically. Needs HTTPS (camera access). The camera is stopped as
 * soon as a code is read or the component unmounts.
 */
export default function LiveScanner({
  onDetected,
  onError,
}: {
  onDetected: (barcode: string) => void;
  onError: (message: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const stopCamera = () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (stopped) return stopCamera();
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        const readFrame = await createFrameReader();
        if (stopped) return;
        setReady(true);

        // Accept a code once it's been read in two frames in a row, so a
        // single misread frame can't log the wrong product.
        let lastSeen: string | null = null;
        const tick = async () => {
          if (stopped) return;
          const code = await readFrame(video);
          if (stopped) return;
          if (code && code === lastSeen) {
            stopCamera();
            navigator.vibrate?.(60);
            onDetected(code);
            return;
          }
          lastSeen = code;
          timer = setTimeout(tick, FRAME_INTERVAL_MS);
        };
        tick();
      } catch (e) {
        stopCamera();
        const name = e instanceof DOMException ? e.name : "";
        onError(
          name === "NotAllowedError"
            ? "Camera access was blocked. Allow it for this site in Settings > Safari > Camera, or use a photo / type the number below."
            : name === "NotFoundError"
            ? "No camera was found on this device."
            : "Couldn't start the camera. Use a photo or type the number below."
        );
      }
    })();

    return stopCamera;
    // Runs once per mount; remount to scan again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative overflow-hidden rounded-xl border border-graphite-700 bg-black">
      {/* playsInline + muted are required for iOS Safari to show live video inline. */}
      <video ref={videoRef} playsInline muted className="aspect-[4/3] w-full object-cover" />
      {/* Guide box over the middle band - the part of the frame that's read. */}
      <div className="pointer-events-none absolute inset-x-6 top-1/2 h-1/3 -translate-y-1/2 rounded-lg border-2 border-iron-400/80">
        <div className="absolute inset-x-2 top-1/2 h-0.5 -translate-y-1/2 animate-pulse bg-red-500/70" />
      </div>
      <p className="absolute inset-x-0 bottom-2 text-center text-sm text-chalk-100 drop-shadow">
        {ready ? "Point at the barcode" : "Starting camera…"}
      </p>
    </div>
  );
}
