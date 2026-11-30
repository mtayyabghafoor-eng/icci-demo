"use client";
// G2 (30 Nov 2026): a file box for "a PDF or a photo" (documents such as a
// maker's plate, a signed policy sheet). A phone photo is made smaller on
// the phone before the form is sent, so a 12 MB camera photo, or an iPhone
// HEIC picture, is accepted instead of refused as too large or the wrong
// kind. A PDF is sent as it is. The form itself is unchanged: the smaller
// photo takes the chosen one's place in this same box.
import { useState } from "react";
import { shrinkPicture, UNREADABLE_PICTURE } from "@/lib/ui/shrink-picture";
import { cx } from "@/lib/ui/text";

const MAX_SIDE = 2400;

export function PdfOrPhotoInput({
  id,
  name,
  required = false,
  describedBy,
  className,
}: {
  id: string;
  name: string;
  required?: boolean;
  describedBy?: string;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function picked(input: HTMLInputElement) {
    const file = input.files?.[0];
    setProblem(null);
    input.setCustomValidity("");
    if (!file || !file.type.startsWith("image/")) return;
    setBusy(true);
    // Review fix: the form cannot be sent until the smaller photo is ready.
    input.setCustomValidity("Wait a moment: the photo is still being prepared.");
    const small = await shrinkPicture(file, { maxSide: MAX_SIDE, quality: 0.85, name: "photo.jpg" });
    input.setCustomValidity("");
    setBusy(false);
    if (!small) {
      input.value = "";
      setProblem(UNREADABLE_PICTURE);
      return;
    }
    if (small !== file) {
      const swap = new DataTransfer();
      swap.items.add(small);
      input.files = swap.files;
    }
  }

  return (
    <>
      <input
        id={id}
        name={name}
        type="file"
        required={required}
        // HEIC is not asked for by name, so an iPhone hands over a JPEG.
        accept="application/pdf,image/*"
        aria-describedby={describedBy}
        onChange={(e) => void picked(e.currentTarget)}
        className={cx("block w-full text-sm", className)}
      />
      {busy && (
        <p role="status" className="mt-1 text-sm text-icci-ink-60">
          Preparing the photo…
        </p>
      )}
      {problem && (
        <p role="alert" className="mt-1 text-base text-icci-error">
          {problem}
        </p>
      )}
    </>
  );
}
