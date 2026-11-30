// G2 (30 Nov 2026): one way of making a phone photo smaller on the phone
// itself, before it is sent, shared by the item photo, receipt, document and
// signed-sheet boxes. A 12 to 48 megapixel phone photo (often 5 to 12 MB, or
// an iPhone HEIC picture) becomes a JPEG of a sensible size. The decoded
// picture is let go straight after, so a phone does not run short of memory.
// Runs in the browser only.

export const SENT_AS_IS = ["image/jpeg", "image/png", "image/webp"];

/**
 * The picture made smaller if it is larger than `maxSide` pixels on its long
 * side, or turned into a JPEG if it is a kind the server does not take (HEIC).
 * `null` if this browser cannot read the picture at all.
 */
export async function shrinkPicture(
  file: File,
  opts: { maxSide: number; quality: number; name: string; /** Always made afresh (drops hidden details such as where it was taken). */ always?: boolean },
): Promise<File | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  try {
    const long = Math.max(bitmap.width, bitmap.height);
    if (!opts.always && long <= opts.maxSide && SENT_AS_IS.includes(file.type)) return file;
    const scale = Math.min(1, opts.maxSide / long);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", opts.quality));
    // The canvas is emptied too, so its copy of the picture is let go at once.
    canvas.width = 0;
    canvas.height = 0;
    return blob ? new File([blob], opts.name, { type: "image/jpeg" }) : file;
  } finally {
    bitmap.close();
  }
}

/** What to say when a phone picture cannot be read in this browser (for example an iPhone HEIC photo on a PC). */
export const UNREADABLE_PICTURE =
  "This picture cannot be read here (for example an iPhone HEIC photo opened on another device). Take the photo again with “Take a photo”, or save it as a JPEG first.";
