import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0; // filter type 0
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Implicit heart curve: (x^2 + y^2 - 1)^3 - x^2 * y^3 <= 0
function inHeart(nx, ny) {
  // nx, ny normalized to [-1, 1], with y pointing up
  const scale = 2.45; // heart spans roughly ~55% of canvas (maskable safe)
  const x = nx * scale;
  const y = ny * scale + 0.14;
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

function renderIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const samples = 4; // 4x4 supersampling for smooth edges
  const invSamples = 1 / (samples * samples);

  // Diagonal gradient #F9A8D4 -> #C4B5FD
  const c1 = [0xf9, 0xa8, 0xd4];
  const c2 = [0xc4, 0xb5, 0xfd];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let heartCount = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const px = (x + (sx + 0.5) / samples) / size;
          const py = (y + (sy + 0.5) / samples) / size;
          const nx = px * 2 - 1;
          const ny = -(py * 2 - 1);
          if (inHeart(nx, ny)) heartCount++;
        }
      }

      const t = Math.min(1, Math.max(0, ((x + y) / (2 * (size - 1)))));
      const br = lerp(c1[0], c2[0], t);
      const bg = lerp(c1[1], c2[1], t);
      const bb = lerp(c1[2], c2[2], t);

      const alpha = heartCount * invSamples;
      const r = Math.round(lerp(br, 255, alpha));
      const g = Math.round(lerp(bg, 255, alpha));
      const b = Math.round(lerp(bb, 255, alpha));

      const idx = (y * size + x) * 4;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = 255;
    }
  }

  return encodePNG(size, size, buf);
}

const root = process.cwd();
const iconsDir = path.join(root, 'public', 'icons');
const appDir = path.join(root, 'src', 'app');
fs.mkdirSync(iconsDir, { recursive: true });
fs.mkdirSync(appDir, { recursive: true });

const icon192 = renderIcon(192);
const icon512 = renderIcon(512);
const apple180 = renderIcon(180);

fs.writeFileSync(path.join(iconsDir, 'icon-192.png'), icon192);
fs.writeFileSync(path.join(iconsDir, 'icon-512.png'), icon512);
fs.writeFileSync(path.join(iconsDir, 'apple-touch-icon.png'), apple180);
fs.writeFileSync(path.join(appDir, 'icon.png'), icon192);

console.log('Generated icons: 192, 512, 180, src/app/icon.png');
