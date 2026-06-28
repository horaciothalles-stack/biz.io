// Convert hex like #6366f1 to oklch CSS string for both light & dark variants
export function hexToOklchVars(hex: string): { light: string; dark: string } {
  const { r, g, b } = hexToRgb(hex);
  const [L, C, H] = rgbToOklch(r, g, b);
  // Light mode: keep close to source but ensure decent contrast (clamp L)
  const lightL = Math.min(Math.max(L, 0.45), 0.62);
  // Dark mode: keep the SAME vivid tone as light mode (no washing-out)
  const darkL = lightL;
  const fmt = (l: number, c: number, h: number) =>
    `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${isNaN(h) ? 0 : h.toFixed(2)})`;
  return {
    light: fmt(lightL, C, H),
    dark: fmt(darkL, C, H),
  };
}

export function getReadableForeground(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const lum = 0.2126 * srgb(r) + 0.7152 * srgb(g) + 0.0722 * srgb(b);
  return lum > 0.5 ? "oklch(0.15 0.02 260)" : "oklch(0.99 0 0)";
}

function srgb(v: number) {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

// sRGB -> linear -> OKLab -> OKLch
function rgbToOklch(r: number, g: number, b: number): [number, number, number] {
  const lr = srgb(r), lg = srgb(g), lb = srgb(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.sqrt(a * a + bb * bb);
  let H = (Math.atan2(bb, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return [L, C, H];
}
