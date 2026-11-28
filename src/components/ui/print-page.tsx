// F0 (28 Nov 2026): sticker sheets print edge to edge, with no page margin,
// so the labels land on the Avery stickers. Every other printout keeps the
// normal 12 mm margin (globals.css). Put this on a page that prints sticker
// sheets; it applies only while that page is open.
export function SheetPrintPage() {
  return <style>{"@media print { @page { size: A4; margin: 0; } }"}</style>;
}
