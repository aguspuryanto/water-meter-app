// Generates the PWA PNG icons in /public from code (no image dependencies).
// Run: node scripts/generate-icons.mjs
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x, y)
      const o = y * (size * 4 + 1) + 1 + x * 4
      raw[o] = r
      raw[o + 1] = g
      raw[o + 2] = b
      raw[o + 3] = a
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const BLUE_TOP = [59, 130, 246]
const BLUE_BOTTOM = [29, 78, 216]
const WHITE = [255, 255, 255]

/** Water drop in unit coordinates, centered; `scale` shrinks it inside the tile. */
function inDrop(u, v, scale) {
  const cx = 0.5
  const cy = 0.5 + 0.1 * scale
  const r = 0.22 * scale
  const tipY = 0.5 - 0.3 * scale
  if ((u - cx) ** 2 + (v - cy) ** 2 <= r * r) return true
  const d = cy - tipY
  const tangentY = tipY + (d * d - r * r) / d
  if (v < tipY || v > tangentY) return false
  const tanA = r / Math.sqrt(d * d - r * r)
  return Math.abs(u - cx) <= (v - tipY) * tanA
}

function inRoundedRect(u, v, radius, inset) {
  const lo = inset
  const hi = 1 - inset
  if (u < lo || u > hi || v < lo || v > hi) return false
  const rx = Math.max(lo + radius - u, 0, u - (hi - radius))
  const ry = Math.max(lo + radius - v, 0, v - (hi - radius))
  return rx * rx + ry * ry <= radius * radius
}

function render(size, { maskable }) {
  const SS = 4 // supersampling for smooth edges
  return png(size, (x, y) => {
    let bg = 0
    let fg = 0
    for (let sy = 0; sy < SS; sy++)
      for (let sx = 0; sx < SS; sx++) {
        const u = (x + (sx + 0.5) / SS) / size
        const v = (y + (sy + 0.5) / SS) / size
        const tile = maskable ? true : inRoundedRect(u, v, 0.22, 0.04)
        if (!tile) continue
        bg++
        if (inDrop(u, v, maskable ? 0.72 : 0.9)) fg++
      }
    const n = SS * SS
    const t = y / size
    const blue = BLUE_TOP.map((c, i) => Math.round(c + (BLUE_BOTTOM[i] - c) * t))
    const f = bg ? fg / bg : 0
    const rgb = blue.map((c, i) => Math.round(c * (1 - f) + WHITE[i] * f))
    return [...rgb, Math.round((bg / n) * 255)]
  })
}

const targets = [
  ['pwa-192x192.png', 192, false],
  ['pwa-512x512.png', 512, false],
  ['maskable-512x512.png', 512, true],
  ['apple-touch-icon.png', 180, true], // iOS adds its own rounded mask
]
for (const [name, size, maskable] of targets) {
  writeFileSync(join(out, name), render(size, { maskable }))
  console.log('wrote', name)
}
