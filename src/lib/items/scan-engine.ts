// G2 (30 Nov 2026): the code-reading engine of the barcode-detector add-on,
// served by this site itself (a copy of zxing-wasm's reader file), so no
// phone ever fetches it from another website. The version is in the file
// name; a unit test checks the copy matches the installed add-on exactly
// (tests/unit/g2-camera.test.ts). After updating the add-on, copy
// node_modules/zxing-wasm/dist/reader/zxing_reader.wasm to the new name.
export const ZXING_WASM_VERSION_IN_SITE = "3.1.8";
export const ZXING_WASM_PATH = `/vendor/zxing_reader-${ZXING_WASM_VERSION_IN_SITE}.wasm`;
