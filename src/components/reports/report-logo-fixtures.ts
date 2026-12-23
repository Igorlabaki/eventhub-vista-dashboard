import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function pngDataUrl(name: string) {
  const bytes = readFileSync(resolve(__dirname, "fixtures", name));
  return `data:image/png;base64,${bytes.toString("base64")}`;
}

export const HORIZONTAL_PNG = pngDataUrl("logo-horizontal.png");
export const VERTICAL_PNG = pngDataUrl("logo-vertical.png");
export const TRANSPARENT_PNG = pngDataUrl("logo-transparent.png");
export const CORRUPT_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
