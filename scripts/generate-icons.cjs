// Generates public/icon-192.png and public/icon-512.png (a simple teal "fridge" mark).
// Pure Node, no deps: builds valid RGB PNGs with zlib. Replace with your own art anytime.
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const TEAL = [15, 118, 110]
const WHITE = [248, 250, 252]

function pixel(nx, ny) {
  // body of the fridge
  const inBody = nx >= 0.3 && nx <= 0.7 && ny >= 0.16 && ny <= 0.84
  if (!inBody) return TEAL
  // door split line
  if (Math.abs(ny - 0.4) < 0.012) return TEAL
  // handles (top door + bottom door)
  const handleX = nx >= 0.34 && nx <= 0.365
  if (handleX && ((ny >= 0.24 && ny <= 0.35) || (ny >= 0.47 && ny <= 0.66))) return TEAL
  return WHITE
}

function buildPng(size) {
  const bytesPerPixel = 3
  const rowLen = size * bytesPerPixel + 1 // +1 filter byte per scanline
  const raw = Buffer.alloc(rowLen * size)
  for (let y = 0; y < size; y++) {
    raw[y * rowLen] = 0 // filter: none
    for (let x = 0; x < size; x++) {
      const [r, g, b] = pixel((x + 0.5) / size, (y + 0.5) / size)
      const off = y * rowLen + 1 + x * bytesPerPixel
      raw[off] = r
      raw[off + 1] = g
      raw[off + 2] = b
    }
  }
  const idat = zlib.deflateSync(raw, { level: 9 })

  const chunk = (type, data) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length, 0)
    const typeBuf = Buffer.from(type, 'ascii')
    const body = Buffer.concat([typeBuf, data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(zlib.crc32(body) >>> 0, 0)
    return Buffer.concat([len, body, crc])
  }

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // color type: truecolor RGB
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))])
}

const outDir = path.join(__dirname, '..', 'public')
fs.mkdirSync(outDir, { recursive: true })
for (const size of [192, 512]) {
  fs.writeFileSync(path.join(outDir, `icon-${size}.png`), buildPng(size))
  console.log(`wrote public/icon-${size}.png`)
}
