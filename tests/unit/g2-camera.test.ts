// G2: the camera's code reader. The site's own copy of the reading engine
// must be exactly the installed add-on's file, so phones never load an old or
// different one, and nothing is fetched from another website.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ZXING_WASM_PATH, ZXING_WASM_VERSION_IN_SITE } from "@/lib/items/scan-engine";

const sha = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");

describe("G2 camera code reader", () => {
  it("serves the same engine file as the installed add-on", () => {
    const installed = JSON.parse(readFileSync("node_modules/zxing-wasm/package.json", "utf8")) as { version: string };
    expect(ZXING_WASM_VERSION_IN_SITE).toBe(installed.version);
    expect(sha(`public${ZXING_WASM_PATH}`)).toBe(sha("node_modules/zxing-wasm/dist/reader/zxing_reader.wasm"));
  });
});
