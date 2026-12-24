import sharp from "sharp";

/** A real JPEG with EXIF metadata (including a GPS-like tag) for upload tests. */
export async function jpegWithExif(width = 640, height = 800, color = { r: 31, g: 42, b: 68 }) {
  return sharp({ create: { width, height, channels: 3, background: color } })
    .jpeg({ quality: 85 })
    .withExif({
      IFD0: { Copyright: "secret-owner", Artist: "Private Person" },
      IFD3: { GPSLatitudeRef: "N" },
    })
    .toBuffer();
}

export async function png(width = 400, height = 500) {
  return sharp({
    create: { width, height, channels: 4, background: { r: 200, g: 180, b: 150, alpha: 1 } },
  })
    .png()
    .toBuffer();
}
