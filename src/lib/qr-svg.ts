export type QrStyle = {
  fg: string;
  bg: string;
  pattern: "square" | "rounded" | "dots";
  ecc: "L" | "M" | "Q" | "H";
  label: string;
  logo: string;
};

export const DEFAULT_STYLE: QrStyle = { fg: "#0b1220", bg: "#ffffff", pattern: "square", ecc: "M", label: "", logo: "" };

const HEX = /^#[0-9a-f]{6}$/i;
const LOGO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export function cleanStyle(input: unknown): QrStyle {
  const s = (input && typeof input === "object" ? input : {}) as Partial<Record<keyof QrStyle, unknown>>;
  const logo = typeof s.logo === "string" && s.logo.length < 150_000 && LOGO.test(s.logo) ? s.logo : "";
  return {
    fg: typeof s.fg === "string" && HEX.test(s.fg) ? s.fg : DEFAULT_STYLE.fg,
    bg: typeof s.bg === "string" && HEX.test(s.bg) ? s.bg : DEFAULT_STYLE.bg,
    pattern: s.pattern === "rounded" || s.pattern === "dots" ? s.pattern : "square",
    // A logo covers modules, so it needs the strongest error correction.
    ecc: logo ? "H" : s.ecc === "L" || s.ecc === "Q" || s.ecc === "H" ? s.ecc : "M",
    label: typeof s.label === "string" ? s.label.slice(0, 40) : "",
    logo,
  };
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Scanners expect dark modules on a light background with strong contrast. */
export function scanWarning(style: QrStyle): string {
  const fg = luminance(style.fg);
  const bg = luminance(style.bg);
  if (fg >= bg) return "Use a dark foreground on a light background. Many scanners cannot read inverted codes.";
  if ((bg + 0.05) / (fg + 0.05) < 4) return "Contrast is low. This code may not scan reliably.";
  return "";
}

const xml = (v: string) => v.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function renderSvg(size: number, isDark: (row: number, col: number) => boolean, input: QrStyle) {
  const style = cleanStyle(input);
  const quiet = 4;
  const unit = 10;
  const width = (size + quiet * 2) * unit;
  const height = width + (style.label ? 70 : 0);
  const inFinder = (r: number, c: number) => (r < 7 && (c < 7 || c >= size - 7)) || (r >= size - 7 && c < 7);
  const parts: string[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!isDark(r, c)) continue;
      const x = (c + quiet) * unit;
      const y = (r + quiet) * unit;
      // Finder patterns stay square so every scanner can locate the code.
      if (inFinder(r, c) || style.pattern === "square") parts.push(`<rect x="${x}" y="${y}" width="${unit}" height="${unit}"/>`);
      else if (style.pattern === "dots") parts.push(`<circle cx="${x + unit / 2}" cy="${y + unit / 2}" r="${unit * 0.46}"/>`);
      else parts.push(`<rect x="${x}" y="${y}" width="${unit}" height="${unit}" rx="${unit * 0.35}"/>`);
    }
  }
  let extra = "";
  if (style.logo) {
    const box = Math.round(size * 0.22) * unit;
    const at = (width - box) / 2;
    extra += `<rect x="${at - unit / 2}" y="${at - unit / 2}" width="${box + unit}" height="${box + unit}" rx="${unit}" fill="${style.bg}"/>`;
    extra += `<image x="${at}" y="${at}" width="${box}" height="${box}" href="${style.logo}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  if (style.label)
    extra += `<text x="${width / 2}" y="${width + 30}" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" font-weight="700" fill="${style.fg}">${xml(style.label)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${style.bg}"/><g fill="${style.fg}">${parts.join("")}</g>${extra}</svg>`;
}
