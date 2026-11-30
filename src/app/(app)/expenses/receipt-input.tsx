"use client";
// The receipt button (slice P5.2; docs/PHASE-5.md section 2): take a photo
// with the camera, OR choose photos or PDFs already on the device (saved
// from WhatsApp or an email), up to 3 files. Unlike the item photo button,
// pictures stay sharp enough to read a long till receipt: they are only made
// smaller above 3,000 pixels on the long side. The server checks every file
// again by its content.
import { Camera, FileText, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { buttonClass } from "@/components/ui";
import { shrinkPicture, UNREADABLE_PICTURE } from "@/lib/ui/shrink-picture";

const MAX_SIDE = 3000;
export const RECEIPT_MAX_FILES = 3;

type Picked = { file: File; preview: string | null };

/**
 * A picture made smaller only if it is very large (G2: or turned into a JPEG
 * if it is a kind the server does not take); a PDF is left as it is. `null`
 * if the picture cannot be read in this browser.
 */
async function prepare(file: File, n: number): Promise<File | null> {
  if (!file.type.startsWith("image/")) return file;
  return shrinkPicture(file, { maxSide: MAX_SIDE, quality: 0.9, name: `receipt-${n}.jpg` });
}

export function ReceiptInput({ onChange, disabled = false }: { onChange: (files: File[]) => void; disabled?: boolean }) {
  const [picked, setPicked] = useState<Picked[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const full = picked.length >= RECEIPT_MAX_FILES;

  // F0: each preview is let go when its own photo is removed, and the rest
  // when the form goes away. (Letting go of all of them at every change broke
  // the first photo's preview as soon as a second was added.)
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const live = previews.current;
    return () => live.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  async function add(input: HTMLInputElement) {
    const list = [...(input.files ?? [])];
    // Review fix: one pick at a time, so two quick picks never overwrite each other.
    if (!list.length || busy) return;
    setBusy(true);
    setProblem(null);
    const room = RECEIPT_MAX_FILES - picked.length;
    const next = [...picked];
    for (const f of list.slice(0, room)) {
      const ready = await prepare(f, next.length + 1);
      if (!ready) {
        setProblem(UNREADABLE_PICTURE);
        continue;
      }
      const preview = ready.type.startsWith("image/") ? URL.createObjectURL(ready) : null;
      if (preview) previews.current.add(preview);
      next.push({ file: ready, preview });
    }
    // G2: the picker is cleared only after the files have been read.
    input.value = "";
    setBusy(false);
    setPicked(next);
    onChange(next.map((p) => p.file));
  }

  function remove(i: number) {
    const gone = picked[i]?.preview;
    if (gone) {
      URL.revokeObjectURL(gone);
      previews.current.delete(gone);
    }
    const next = picked.filter((_, k) => k !== i);
    setPicked(next);
    onChange(next.map((p) => p.file));
  }

  const button = buttonClass("outline", "md", "max-md:min-h-12 w-full sm:w-auto cursor-pointer");
  return (
    <div data-testid="receipt-input">
      <div className="flex flex-wrap gap-2">
        <label className={`${button} ${full || disabled || busy ? "pointer-events-none opacity-50" : ""}`}>
          <Camera aria-hidden size={18} />
          {busy ? "Preparing…" : "Take a photo"}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            disabled={full || disabled || busy}
            data-testid="receipt-camera"
            onChange={(e) => void add(e.currentTarget)}
          />
        </label>
        <label className={`${button} ${full || disabled || busy ? "pointer-events-none opacity-50" : ""}`}>
          <FileText aria-hidden size={18} />
          Choose photos or PDFs
          <input
            type="file"
            // G2: HEIC is not asked for by name, so an iPhone hands over a JPEG.
            accept="image/*,application/pdf"
            multiple
            className="sr-only"
            disabled={full || disabled || busy}
            data-testid="receipt-choose"
            onChange={(e) => void add(e.currentTarget)}
          />
        </label>
      </div>
      <p className="mt-1.5 text-sm text-icci-ink-60">
        Up to {RECEIPT_MAX_FILES} files, 10 MB each: a photo, or a picture or PDF saved from WhatsApp or an email.
      </p>
      {problem && (
        <p role="alert" className="mt-2 text-base text-icci-error">
          {problem}
        </p>
      )}
      {picked.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-3" data-testid="receipt-picked">
          {picked.map((p, i) => (
            <li key={`${p.file.name}-${i}`} className="relative">
              {p.preview ? (
                // eslint-disable-next-line @next/next/no-img-element -- a local preview, not a web image
                <img src={p.preview} alt={`Receipt file ${i + 1}`} className="h-28 w-24 rounded-xl border border-icci-line object-cover" />
              ) : (
                <span className="flex h-28 w-24 flex-col items-center justify-center gap-1 rounded-xl border border-icci-line bg-icci-panel px-1 text-center text-xs">
                  <FileText aria-hidden size={22} />
                  <span dir="auto" className="line-clamp-3 break-all">{p.file.name}</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={`Remove receipt file ${i + 1}`}
                className="absolute -top-3 -right-3 flex h-11 w-11 items-center justify-center rounded-full border border-icci-line bg-white shadow-sm"
              >
                <X aria-hidden size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
