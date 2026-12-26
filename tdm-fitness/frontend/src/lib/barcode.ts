// Reads a product barcode (UPC/EAN) from a photo. Uses the browser's
// built-in BarcodeDetector where it exists (Android Chrome), otherwise the
// ZXing library - iOS Safari has no BarcodeDetector. ZXing is imported
// lazily so it only downloads when you actually scan.

const MAX_SIDE = 1600;

type DetectorLike = { detect(source: CanvasImageSource): Promise<{ rawValue: string }[]> };
type DetectorCtor = new (opts: { formats: string[] }) => DetectorLike;

export async function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // Safe: the decoded image stays usable after the URL is revoked.
    URL.revokeObjectURL(url);
  }
}

/** Draw the photo onto a canvas, downscaled (phone photos are huge) and optionally rotated. */
export function toCanvas(img: HTMLImageElement, rotate90: boolean, maxSide = MAX_SIDE): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const canvas = document.createElement("canvas");
  canvas.width = rotate90 ? h : w;
  canvas.height = rotate90 ? w : h;
  const ctx = canvas.getContext("2d")!;
  if (rotate90) {
    ctx.translate(h, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.drawImage(img, 0, 0, w, h);
  return canvas;
}

async function tryNative(canvas: HTMLCanvasElement): Promise<string | null> {
  const Detector = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
  if (!Detector) return null;
  try {
    const detector = new Detector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
    const found = await detector.detect(canvas);
    return found[0]?.rawValue ?? null;
  } catch {
    return null;
  }
}

async function tryZxing(canvases: HTMLCanvasElement[]): Promise<string | null> {
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import("@zxing/browser"),
    import("@zxing/library"),
  ]);
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
  ]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  const reader = new BrowserMultiFormatReader(hints);

  for (const canvas of canvases) {
    try {
      return reader.decodeFromCanvas(canvas).getText();
    } catch {
      // NotFoundException - try the next orientation/size.
    }
  }
  return null;
}

/** Returns the barcode digits, or null if none could be read. */
export async function readBarcodeFromPhoto(file: File): Promise<string | null> {
  const img = await loadImage(file);
  const upright = toCanvas(img, false);

  const native = await tryNative(upright);
  if (native) return native;

  // ZXing reads 1D barcodes along rows, so also try the photo rotated
  // (barcode shot sideways) and smaller (a very close-up, blurry shot).
  return tryZxing([upright, toCanvas(img, true), toCanvas(img, false, 800)]);
}

// --- Live scanning (camera video) ---

/** True when the browser allows live camera access (HTTPS or localhost). */
export function canScanLive(): boolean {
  return window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
}

/**
 * Returns a function that tries to read a barcode from the current video
 * frame (null = none in this frame). Native BarcodeDetector where present,
 * otherwise ZXing on a canvas copy of the frame.
 */
export async function createFrameReader(): Promise<(video: HTMLVideoElement) => Promise<string | null>> {
  const Detector = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
  if (Detector) {
    try {
      const detector = new Detector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
      return async (video) => {
        try {
          return (await detector.detect(video))[0]?.rawValue ?? null;
        } catch {
          return null;
        }
      };
    } catch {
      // Fall through to ZXing.
    }
  }

  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import("@zxing/browser"),
    import("@zxing/library"),
  ]);
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
  ]);
  const reader = new BrowserMultiFormatReader(hints);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

  return async (video) => {
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return null;
    // Only the middle band of the frame (where the on-screen guide is):
    // less to process per frame, so scanning stays quick on a phone.
    const bandH = Math.round(h * 0.5);
    const scale = Math.min(1, 960 / w);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(bandH * scale);
    ctx.drawImage(video, 0, Math.round((h - bandH) / 2), w, bandH, 0, 0, canvas.width, canvas.height);
    try {
      return reader.decodeFromCanvas(canvas).getText();
    } catch {
      return null;
    }
  };
}
