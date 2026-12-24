/**
 * Flat garment silhouettes drawn for DRAPE. Used for decorative brand artwork and
 * for locally-generated demo images (scripts/seed-demo.ts), so no third-party
 * imagery or licensing is involved.
 */
export const GARMENT_KINDS = [
  "tshirt",
  "shirt",
  "sweater",
  "coat",
  "trousers",
  "shorts",
  "skirt",
  "dress",
  "saree",
  "shoe",
  "boot",
  "bag",
] as const;
export type GarmentKind = (typeof GARMENT_KINDS)[number];

type Shape = { body: string; details?: string[] };

const SHAPES: Record<GarmentKind, Shape> = {
  tshirt: {
    body: "M62 48 L86 38 Q100 50 114 38 L138 48 L166 78 L148 96 L138 88 L138 212 L62 212 L62 88 L52 96 L34 78 Z",
    details: ["M86 38 Q100 58 114 38"],
  },
  shirt: {
    body: "M64 40 L88 30 L100 46 L112 30 L136 40 L160 118 L144 124 L134 90 L134 216 L66 216 L66 90 L56 124 L40 118 Z",
    details: ["M100 46 L100 216", "M88 30 L100 56 L112 30"],
  },
  sweater: {
    body: "M62 44 L88 36 Q100 46 112 36 L138 44 L162 126 L146 132 L136 96 L138 210 L62 210 L64 96 L54 132 L38 126 Z",
    details: ["M64 198 L136 198", "M88 36 Q100 52 112 36"],
  },
  coat: {
    body: "M62 36 L88 28 L100 62 L112 28 L138 36 L162 130 L146 134 L140 104 L144 228 L56 228 L60 104 L54 134 L38 130 Z",
    details: ["M100 62 L100 228", "M88 28 L94 92 L100 62", "M112 28 L106 92 L100 62"],
  },
  trousers: {
    body: "M70 30 L130 30 L138 222 L108 222 L100 92 L92 222 L62 222 Z",
    details: ["M70 44 L130 44"],
  },
  shorts: {
    body: "M64 62 L136 62 L144 158 L106 158 L100 104 L94 158 L56 158 Z",
    details: ["M64 76 L136 76"],
  },
  skirt: { body: "M76 48 L124 48 L152 206 L48 206 Z", details: ["M76 60 L124 60"] },
  dress: {
    body: "M84 26 L92 26 Q100 40 108 26 L116 26 L122 84 L112 104 L152 222 L48 222 L88 104 L78 84 Z",
    details: ["M88 104 L112 104"],
  },
  saree: {
    body: "M86 26 L114 26 L124 90 L150 224 L50 224 L76 90 Z",
    details: ["M114 26 L60 150", "M120 70 L66 196"],
  },
  shoe: {
    body: "M28 156 L28 126 Q30 110 48 110 L80 112 Q100 130 132 133 Q170 137 174 156 L174 168 L28 168 Z",
    details: ["M28 156 L174 156"],
  },
  boot: {
    body: "M62 56 L104 56 L106 132 Q146 137 164 152 L164 170 L60 170 Z",
    details: ["M60 158 L164 158"],
  },
  bag: {
    body: "M54 100 L146 100 L156 204 L44 204 Z",
    details: ["M74 100 Q74 58 100 58 Q126 58 126 100"],
  },
};

export function garmentShape(kind: GarmentKind): Shape {
  return SHAPES[kind];
}

/** Standalone SVG markup (for rendering to raster in the seed script). */
export function garmentSvg(kind: GarmentKind, color: string, background = "#efeae2"): string {
  const s = SHAPES[kind];
  const details = (s.details ?? [])
    .map(
      (d) =>
        `<path d="${d}" fill="none" stroke="rgba(0,0,0,0.22)" stroke-width="1.6" stroke-linecap="round"/>`,
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 250" width="800" height="1000">
<rect width="200" height="250" fill="${background}"/>
<ellipse cx="100" cy="236" rx="62" ry="5" fill="rgba(0,0,0,0.06)"/>
<path d="${s.body}" fill="${color}" stroke="rgba(0,0,0,0.25)" stroke-width="1.4" stroke-linejoin="round"/>
${details}
</svg>`;
}
