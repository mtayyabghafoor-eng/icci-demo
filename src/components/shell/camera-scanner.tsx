"use client";
// Scan a label with the camera inside the app (slice UI-7; G2, 30 Nov 2026).
// The browser's own code reader is used where it has one that reads the
// right kind of code (Chrome on most Android phones). Everywhere else
// (iPhones, iPads, Samsung Internet, a PC) the reader that comes with the
// site is used instead (the barcode-detector add-on, owner's choice of
// 30 Nov 2026). It runs on the phone itself: the picture never leaves it,
// and its engine file is served by this site (public/vendor/), not fetched
// from anywhere else.
// Only an ICCI item or place label number is ever taken from a code
// (codeFromScan, slice P1.12); the app then opens its own label page. The
// camera stops as soon as a label is read, when Stop is pressed, or when
// the page is left. Nothing is recorded.
import { useRouter } from "next/navigation";
import { Camera, CameraOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { buttonClass } from "@/components/ui/button";
import { codeFromScan } from "@/lib/items/scan";
import { ZXING_WASM_PATH } from "@/lib/items/scan-engine";

// The browser's code reader is not in TypeScript's built-in list yet.
type Detector = { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type DetectorClass = {
  new (options: { formats: string[] }): Detector;
  getSupportedFormats?: () => Promise<string[]>;
};

/** A camera is there to ask for (a secure page on a device with a camera API). */
function cameraAvailable(): boolean {
  if (typeof window === "undefined") return false;
  return window.isSecureContext && typeof navigator.mediaDevices?.getUserMedia === "function";
}

let engineReady = false;

/** The browser's own reader if it reads every kind asked for; otherwise the site's own. */
async function makeDetector(formats: string[]): Promise<Detector> {
  const Native = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
  if (Native) {
    try {
      const known = (await Native.getSupportedFormats?.()) ?? [];
      if (formats.every((f) => known.includes(f))) return new Native({ formats });
    } catch {
      // A reader that cannot say what it reads: use the site's own.
    }
  }
  const add = await import("barcode-detector/ponyfill");
  if (!engineReady) {
    add.setZXingModuleOverrides({ locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? ZXING_WASM_PATH : prefix + path) });
    engineReady = true;
  }
  return new add.BarcodeDetector({ formats: formats as never });
}

/** What a camera scanner looks for, and where it goes when it finds it. */
export type ScanTarget = {
  /** The reader's kinds of code, for example "qr_code" or "ean_13" (book barcodes). */
  formats: string[];
  /** The value to use from a code, or null if the code is not the right kind. */
  accept: (raw: string) => string | null;
  /** The page to open with the value. */
  hrefFor: (value: string) => string;
  title: string;
  hint: string;
  wrongCode: string;
  testId: string;
  /**
   * D4: scanning many labels in a row (a stocktake). When set, a successful
   * scan remembers it for two minutes, and the camera starts again by itself
   * when the page comes back (permission is already given).
   */
  keepGoing?: string;
  /** D6: use the value on this page (fill a box and send the form) instead of opening a page. */
  onValue?: (value: string) => void;
};

const AGAIN_MS = 2 * 60 * 1000;
/** About 6 seconds of frames the reader could not look at: say so (it keeps trying). */
const FAILED_FRAMES_BEFORE_MESSAGE = 20;

const LABELS: ScanTarget = {
  formats: ["qr_code"],
  accept: codeFromScan,
  hrefFor: (path) => path,
  title: "Scan with this phone",
  hint: "Point the camera at the square code on an ICCI label. It opens by itself.",
  wrongCode: "That code is not an ICCI label. Point the camera at the square code on an ICCI label.",
  testId: "camera-scanner",
};

/** Scans an ICCI label (the QR code) and opens its page. */
export function CameraScanner() {
  return <BarcodeCamera target={LABELS} />;
}

/** The camera scanner itself, for any kind of code (labels, book barcodes in slice P4.3). */
export function BarcodeCamera({ target }: { target: ScanTarget }) {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number | null>(null);
  // G2: one start at a time (a second tap while the camera opens did open it twice).
  const starting = useRef(false);
  // Review fix: whether this scanner is still on the page (a camera that
  // opens after the page was left is switched off at once).
  const here = useRef(true);
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const stop = () => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setOn(false);
  };

  useEffect(() => {
    // Decided in the browser only, after the first drawing of the page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(cameraAvailable());
    here.current = true;
    return () => {
      here.current = false;
      stop();
    };
  }, []);

  const start = async () => {
    if (starting.current || timer.current !== null || !video.current) return;
    starting.current = true;
    setBusy(true);
    setMessage(null);
    try {
      // G2: the reader is made ready first, so a phone that cannot read codes
      // says so before the camera is switched on (never a camera left on).
      let detector: Detector;
      try {
        detector = await makeDetector(target.formats);
      } catch {
        setMessage("This phone's browser cannot read codes with the camera. Type the number instead.");
        return;
      }
      let opened: MediaStream;
      try {
        opened = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      } catch {
        setMessage("The camera could not be opened. Allow camera use for this site, or type the number instead.");
        return;
      }
      if (!here.current) {
        opened.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = opened;
      // G2: the camera view is shown first, then the picture starts (a hidden
      // video did not start on some phones and stayed a blank box).
      flushSync(() => setOn(true));
      const v = video.current;
      if (!v) return stop();
      v.srcObject = stream.current;
      await v.play().catch(() => undefined);

      let reading = false;
      let failed = 0;
      timer.current = window.setInterval(async () => {
        if (reading || !video.current || video.current.readyState < 2) return;
        reading = true;
        try {
          const codes = await detector.detect(video.current);
          failed = 0;
          for (const code of codes) {
            const value = target.accept(code.rawValue);
            if (value) {
              if (target.keepGoing) sessionStorage.setItem(`icci-camera-again-${target.keepGoing}`, String(Date.now()));
              stop();
              if (target.onValue) target.onValue(value);
              else router.push(target.hrefFor(value));
              return;
            }
            setMessage(target.wrongCode);
          }
        } catch {
          // One unreadable frame: try the next one. Many in a row: say so.
          failed += 1;
          if (failed === FAILED_FRAMES_BEFORE_MESSAGE) {
            setMessage("The camera is on but no code can be read yet. Hold the phone steady in good light, or type the number instead.");
          }
        } finally {
          reading = false;
        }
      }, 300);
    } finally {
      starting.current = false;
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!supported || !target.keepGoing) return;
    const key = `icci-camera-again-${target.keepGoing}`;
    const at = Number(sessionStorage.getItem(key) ?? 0);
    sessionStorage.removeItem(key);
    if (at && Date.now() - at < AGAIN_MS) void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the camera becomes available
  }, [supported]);

  if (!supported) return null;
  return (
    <section className="rounded-2xl border border-icci-gold-300 bg-white p-5 shadow-card" data-testid={target.testId}>
      <h2 dir="auto" className="text-lg font-bold">{target.title}</h2>
      <p className="mt-1 text-base text-icci-ink-60">{target.hint}</p>
      <div className={on ? "mt-4 overflow-hidden rounded-xl bg-icci-green-900" : "hidden"}>
        <video ref={video} autoPlay muted playsInline aria-label="Camera view" className="aspect-square w-full object-cover" />
      </div>
      {message && (
        <p role="status" className="mt-3 rounded-xl border border-[var(--icci-warn-text)]/30 bg-[var(--icci-warn-fill)] px-4 py-3 text-base">
          {message}
        </p>
      )}
      <div className="mt-4">
        {on ? (
          <button type="button" onClick={stop} className={buttonClass("outline", "lg", "w-full")}>
            <CameraOff aria-hidden size={18} /> Stop the camera
          </button>
        ) : (
          <button type="button" onClick={start} disabled={busy} className={buttonClass("primary", "lg", "w-full")}>
            <Camera aria-hidden size={18} /> {busy ? "Opening the camera…" : "Start the camera"}
          </button>
        )}
      </div>
    </section>
  );
}
