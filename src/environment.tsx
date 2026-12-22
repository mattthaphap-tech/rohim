/**
 * environment.tsx — Set desa Indonesia 3D detail (gaya Asal Mula, versi original).
 *
 * Revisi aset lingkungan (QC logika temuan 2,3,8,12,14,17,19,20):
 * - Sawah petak TIDAK beraturan (grid titik bersama ter-jitter, 12 petak beda
 *   ukuran), air keruh cokelat-hijau berlumpur + riak cincin + bercak alga,
 *   pematang trapesium bertekstur rumput-tanah dengan rumpun rumput di atasnya.
 * - Padi 3 fase (prop `fasePadi`): 'muda' ±2 minggu (pendek, tegak, TANPA
 *   malai), 'hijau' rapat berdaun melengkung berlapis, 'kuning' berbulir
 *   (malai merunduk berisi butir gabah), 'campuran' = petak beda umur.
 * - Rumah skala ±4,9 satuan ≈ 2,25× karakter (2,18): dinding papan/bata/
 *   plester bertekstur prosedural, atap genteng bertekstur + lisplang +
 *   bubungan genteng, jendela berkusen+kaca+muntin, pintu panel, teras
 *   bertiang kayu berprofil, fondasi batu, ventilasi gevel.
 * - Pagar bambu beruas + ikatan tali + gerbang; kandang bebek detail
 *   (panggung bilah bambu, atap rumbia, tangga, sarang, palung air).
 * - Pohon 3 bentuk (rimbun/payung/ramping) tajuk gumpalan daun berlapis,
 *   batang+ cabang melengkung; kelapa pelepah beranak-daun melengkung,
 *   pelepah kering, tandan buah.
 * - Gunung punggungan siluet tak beraturan 3 lapis + kabut antar-lapis;
 *   langit gradien (dome shader) + awan bervolume bergumpal banyak.
 * - Warna kering natural (tidak turquoise, tidak jenuh): air cokelat-hijau
 *   keruh, hijau daun kekuningan kusam, genteng terakota pudar.
 *
 * Tanpa aset eksternal: tekstur digambar prosedural ke canvas, geometri
 * digabung (merge) ber-vertex-color, instancing untuk padi/rumput/pagar.
 * Estimasi tris: fase muda ±65 rb, hijau ±95 rb, kuning ±110 rb.
 *
 * PETA KOORDINAT SET (satuan ≈ meter, +x = timur, +z = selatan/menghadap
 * kamera, -z = utara/latar, y = atas) — SAMA seperti versi lama:
 *   Sawah utama x -9..9, z -7..7 (12 petak tak beraturan), air y≈0,22,
 *   pematang y≈0,38. Jalan tanah z=8. Rumah barat x≈-16 (3 rumah).
 *   Parit irigasi x=10,6. Pagar: halaman x=-12,1 (gerbang z -1..1,2),
 *   selatan jalan z=9,45, timur sawah x=9,7. Kandang bebek halaman
 *   (-17,6,-7,1). Latar: ladang jauh, deret pohon horizon z≈-22,
 *   punggungan gunung z -30/-38/-47, awan y 15..25.
 *
 * API lama dipertahankan: <Environment time sky clouds mountains />,
 * <Rumah position rotationY scale warnaDinding warnaAtap />,
 * <Kelapa ... />, <PohonBulat ... />, konstanta SAWAH/JALAN_Z/RUMAH_SET/
 * KELAPA_SET/POHON_SET/PETA_SET. Prop baru semua opsional:
 * Environment fasePadi + suasana ('siang'|'sore'), Rumah gaya,
 * PohonBulat bentuk, komponen baru TanamanPadi + KandangBebekEnv.
 * Cahaya milik lighting.tsx (varian 'sore' di sana); `suasana` di sini
 * hanya menggeser warna langit/kabut/awan agar sejalan.
 */

import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { ThreeElements } from '@react-three/fiber';

declare global {
  namespace React {
    namespace JSX {
      // eslint-disable-next-line @typescript-eslint/no-empty-object-type
      interface IntrinsicElements extends ThreeElements {}
    }
  }
}

// ---------------------------------------------------------------------------
// Konstanta peta set (dipakai modul adegan/karakter agar tidak bertabrakan)
// ---------------------------------------------------------------------------

export const SAWAH = { lebar: 18, dalam: 14, airY: 0.22, pematangY: 0.38 } as const;
export const JALAN_Z = 8;
export const RUMAH_SET: ReadonlyArray<readonly [number, number, number]> = [
  [-16, 0, -5],
  [-16.3, 0, 0.8],
  [-15.2, 0, 5.4],
];
export const KELAPA_SET: ReadonlyArray<readonly [number, number, number]> = [
  [-10.6, 0, -8.2],
  [10.8, 0, -8.6],
  [12.2, 0, 5.8],
  [-11.5, 0, 10.6],
  [17, 0, -8],
  [-20, 0, -6],
  [20, 0, 9.8],
];
export const POHON_SET: ReadonlyArray<readonly [number, number, number]> = [
  [-12.8, 0, -7.5],
  [-10.8, 0, -4.5],
  [-19.5, 0, 3.5],
  [11.8, 0, -8.8],
  [6, 0, -10.5],
  [-14, 0, -11],
  [18, 0, -4],
  [22, 0, 3],
  [14.5, 0, 10.5],
  [-6, 0, 11],
  [-22, 0, -9],
];

export const PETA_SET = {
  sawah: { x: [-9, 9], z: [-7, 7] },
  jalan: { z: JALAN_Z, lebar: 2.3, x: [-27, 27] },
  rumah: RUMAH_SET,
  kelapa: KELAPA_SET,
  pohon: POHON_SET,
  paritX: 10.6,
  gerbangHalaman: { x: -12.1, z: [-1, 1.2] },
  kandangHalaman: [-17.6, 0, -7.1],
} as const;

export type FasePadi = 'muda' | 'hijau' | 'kuning' | 'campuran';
export type Suasana = 'siang' | 'sore';

// ---------------------------------------------------------------------------
// Util deterministik (seed tetap → render Remotion tidak berkedip antar-frame)
// ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Vec3 = [number, number, number];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Value-noise 2D deterministik (hash grid + smoothstep) untuk tekstur/relief. */
function noise2(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const h = (i: number, j: number) => {
    let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed + 1, 974634211);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
const fbm = (x: number, y: number, seed = 0) =>
  noise2(x, y, seed) * 0.55 + noise2(x * 2.1, y * 2.1, seed + 7) * 0.3 + noise2(x * 4.3, y * 4.3, seed + 13) * 0.15;

// ---------------------------------------------------------------------------
// Tekstur prosedural (canvas). Digambar sekali, di-cache module-level.
// Tekstur dinding/atap digambar terang (luminansi) agar warna tint material
// (warnaDinding/warnaAtap) tetap bekerja seperti API lama.
// ---------------------------------------------------------------------------

const texCache = new Map<string, THREE.CanvasTexture>();

function buatTekstur(
  nama: string,
  w: number,
  h: number,
  gambar: (ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number) => void,
  ulang: [number, number] = [1, 1],
): THREE.CanvasTexture {
  const kunci = `${nama}|${ulang[0]}x${ulang[1]}`;
  const ada = texCache.get(kunci);
  if (ada) return ada;
  // gambar canvas sekali per nama; repeat beda = clone berbagi gambar
  let dasar = texCache.get(nama);
  if (!dasar) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    gambar(ctx, w, h, mulberry32(nama.length * 7919 + w));
    dasar = new THREE.CanvasTexture(canvas);
    dasar.wrapS = THREE.RepeatWrapping;
    dasar.wrapT = THREE.RepeatWrapping;
    dasar.colorSpace = THREE.SRGBColorSpace;
    dasar.anisotropy = 4;
    texCache.set(nama, dasar);
  }
  const tex = dasar.clone();
  tex.repeat.set(ulang[0], ulang[1]);
  tex.needsUpdate = true;
  texCache.set(kunci, tex);
  return tex;
}

/** Bercak noise lembut di atas warna dasar. */
function bercak(
  ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number,
  warna: string[], jumlah: number, rMin: number, rMax: number, alpha: number,
) {
  for (let i = 0; i < jumlah; i++) {
    ctx.globalAlpha = alpha * (0.4 + rand() * 0.6);
    ctx.fillStyle = warna[Math.floor(rand() * warna.length)];
    const r = rMin + rand() * (rMax - rMin);
    ctx.beginPath();
    ctx.ellipse(rand() * w, rand() * h, r, r * (0.45 + rand() * 0.6), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

const texGenteng = (ulang: [number, number]) =>
  buatTekstur('genteng', 512, 512, (ctx, w, h, rand) => {
    ctx.fillStyle = '#c9b8a6';
    ctx.fillRect(0, 0, w, h);
    const baris = 8;
    const kolom = 8;
    const th = h / baris;
    const tw = w / kolom;
    for (let r = 0; r < baris; r++) {
      const geser = r % 2 ? tw / 2 : 0;
      for (let c = -1; c <= kolom; c++) {
        const x = c * tw + geser;
        const y = r * th;
        const terang = 0.72 + rand() * 0.34;
        const grad = ctx.createLinearGradient(x, y, x + tw, y);
        grad.addColorStop(0, `rgb(${150 * terang | 0},${132 * terang | 0},${118 * terang | 0})`);
        grad.addColorStop(0.45, `rgb(${235 * terang | 0},${218 * terang | 0},${200 * terang | 0})`);
        grad.addColorStop(1, `rgb(${138 * terang | 0},${120 * terang | 0},${106 * terang | 0})`);
        ctx.fillStyle = grad;
        // genteng lengkung: badan + bibir bawah membulat
        ctx.beginPath();
        ctx.moveTo(x + 2, y);
        ctx.lineTo(x + tw - 2, y);
        ctx.lineTo(x + tw - 2, y + th - 8);
        ctx.quadraticCurveTo(x + tw / 2, y + th + 7, x + 2, y + th - 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(60,44,34,0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();
        // bayangan tumpang baris di atasnya
        ctx.fillStyle = 'rgba(52,38,28,0.35)';
        ctx.fillRect(x + 2, y, tw - 4, 7);
      }
    }
    bercak(ctx, w, h, rand, ['#6d7a52', '#5d6b45', '#8a7a5e'], 46, 5, 26, 0.16); // lumut/kotoran
    bercak(ctx, w, h, rand, ['#4e3d30', '#e8dcc8'], 700, 1, 3.2, 0.2);
  }, ulang);

const texPapan = (ulang: [number, number]) =>
  buatTekstur('papan', 512, 512, (ctx, w, h, rand) => {
    ctx.fillStyle = '#b7a88f';
    ctx.fillRect(0, 0, w, h);
    const papan = 6;
    const pw = w / papan;
    for (let p = 0; p < papan; p++) {
      const terang = 0.8 + rand() * 0.28;
      ctx.fillStyle = `rgb(${226 * terang | 0},${208 * terang | 0},${182 * terang | 0})`;
      ctx.fillRect(p * pw + 1.5, 0, pw - 3, h);
      // serat kayu memanjang
      for (let i = 0; i < 26; i++) {
        const x = p * pw + 4 + rand() * (pw - 8);
        ctx.strokeStyle = rand() < 0.5 ? 'rgba(120,96,66,0.35)' : 'rgba(250,240,220,0.3)';
        ctx.lineWidth = 0.8 + rand() * 1.6;
        ctx.beginPath();
        ctx.moveTo(x, -6);
        ctx.bezierCurveTo(x + (rand() - 0.5) * 7, h * 0.33, x + (rand() - 0.5) * 7, h * 0.66, x + (rand() - 0.5) * 5, h + 6);
        ctx.stroke();
      }
      // mata kayu sesekali
      if (rand() < 0.75) {
        const kx = p * pw + pw * (0.3 + rand() * 0.4);
        const ky = rand() * h;
        for (let r = 7; r > 1; r -= 2) {
          ctx.strokeStyle = `rgba(105,80,52,${0.25 + (7 - r) * 0.07})`;
          ctx.beginPath();
          ctx.ellipse(kx, ky, r * 0.7, r * 1.25, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // celah antar papan + paku
      ctx.fillStyle = 'rgba(48,36,24,0.8)';
      ctx.fillRect(p * pw - 1.5, 0, 3, h);
      ctx.fillStyle = 'rgba(70,58,44,0.9)';
      for (const ny of [26, h - 26]) {
        ctx.beginPath();
        ctx.arc(p * pw + pw / 2, ny, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    bercak(ctx, w, h, rand, ['#8a7a5e', '#6d6248'], 60, 6, 34, 0.1);
  }, ulang);

const texBata = (ulang: [number, number]) =>
  buatTekstur('bata', 512, 512, (ctx, w, h, rand) => {
    ctx.fillStyle = '#c4b49c'; // adukan semen
    ctx.fillRect(0, 0, w, h);
    const baris = 12;
    const bh = h / baris;
    const bw = w / 4;
    for (let r = 0; r < baris; r++) {
      const geser = r % 2 ? bw / 2 : 0;
      for (let c = -1; c <= 4; c++) {
        const terang = 0.78 + rand() * 0.34;
        ctx.fillStyle = `rgb(${232 * terang | 0},${196 * terang | 0},${172 * terang | 0})`;
        const x = c * bw + geser;
        const y = r * bh;
        ctx.beginPath();
        ctx.roundRect(x + 3, y + 3, bw - 6, bh - 6, 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(90,64,48,0.18)';
        ctx.fillRect(x + 3, y + bh - 8, bw - 6, 5);
      }
    }
    bercak(ctx, w, h, rand, ['#7a6a52', '#5d6b45', '#e6dcc6'], 90, 4, 30, 0.13);
    bercak(ctx, w, h, rand, ['#5e4c38'], 500, 1, 3, 0.16);
  }, ulang);

const texPlester = (ulang: [number, number]) =>
  buatTekstur('plester', 384, 384, (ctx, w, h, rand) => {
    ctx.fillStyle = '#e9e0cd';
    ctx.fillRect(0, 0, w, h);
    bercak(ctx, w, h, rand, ['#d8cbb0', '#f2ead8', '#c9b995', '#b3a37f'], 240, 8, 60, 0.16);
    // retak rambut
    ctx.strokeStyle = 'rgba(110,96,72,0.4)';
    for (let i = 0; i < 9; i++) {
      let x = rand() * w;
      let y = rand() * h * 0.5;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 7; s++) {
        x += (rand() - 0.5) * 26;
        y += 12 + rand() * 22;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // noda lembap bawah
    const grad = ctx.createLinearGradient(0, h * 0.72, 0, h);
    grad.addColorStop(0, 'rgba(105,96,70,0)');
    grad.addColorStop(1, 'rgba(105,96,70,0.4)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
  }, ulang);

const texTanah = (ulang: [number, number], nama = 'tanah', dasar = '#9a7c56') =>
  buatTekstur(nama, 512, 512, (ctx, w, h, rand) => {
    ctx.fillStyle = dasar;
    ctx.fillRect(0, 0, w, h);
    bercak(ctx, w, h, rand, ['#86683f', '#b08f5f', '#77572f', '#c2a273', '#6d5133'], 420, 6, 52, 0.2);
    bercak(ctx, w, h, rand, ['#5d452a', '#d8c096'], 1600, 1, 3.4, 0.28);
    // kerikil kecil
    for (let i = 0; i < 130; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 2 + rand() * 4.5;
      ctx.fillStyle = ['#b8a888', '#96876c', '#cabd9f'][Math.floor(rand() * 3)];
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.7, rand() * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(60,44,28,0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.55, r * 0.9, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }, ulang);

const texRumputTanah = (ulang: [number, number]) =>
  buatTekstur('rumput-tanah', 512, 512, (ctx, w, h, rand) => {
    ctx.fillStyle = '#77854c';
    ctx.fillRect(0, 0, w, h);
    bercak(ctx, w, h, rand, ['#66743e', '#87955a', '#5d6b38', '#97a468', '#8a7c4e'], 460, 6, 54, 0.22);
    // helai rumput pendek (goresan)
    for (let i = 0; i < 2600; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.strokeStyle = ['rgba(90,110,52,0.55)', 'rgba(140,158,92,0.5)', 'rgba(70,88,40,0.55)', 'rgba(168,160,102,0.4)'][Math.floor(rand() * 4)];
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 5, y - 3 - rand() * 6);
      ctx.stroke();
    }
    bercak(ctx, w, h, rand, ['#7a6440', '#66522f'], 70, 4, 22, 0.18); // tanah gundul
  }, ulang);

/** Air sawah keruh: cokelat-hijau, garis riak halus, bercak alga. */
const texAirKeruh = (ulang: [number, number]) =>
  buatTekstur('air-keruh', 512, 512, (ctx, w, h, rand) => {
    ctx.fillStyle = '#7d7a52';
    ctx.fillRect(0, 0, w, h);
    bercak(ctx, w, h, rand, ['#6e6c44', '#8c885c', '#5f6240', '#7a6c46', '#94906a'], 380, 10, 74, 0.24);
    bercak(ctx, w, h, rand, ['#5a6b3c', '#6b7a44'], 90, 6, 34, 0.2); // alga
    bercak(ctx, w, h, rand, ['#5e4c30', '#4e4028'], 70, 5, 30, 0.2); // lumpur pekat
    // riak: garis lengkung tipis terang/gelap
    for (let i = 0; i < 150; i++) {
      const y = rand() * h;
      const x = rand() * w;
      const len = 26 + rand() * 110;
      ctx.strokeStyle = rand() < 0.55 ? 'rgba(232,230,200,0.20)' : 'rgba(52,54,34,0.22)';
      ctx.lineWidth = 1 + rand() * 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len / 2, y + (rand() - 0.5) * 7, x + len, y + (rand() - 0.5) * 4);
      ctx.stroke();
    }
  }, ulang);

const texBambu = (ulang: [number, number]) =>
  buatTekstur('bambu', 256, 512, (ctx, w, h, rand) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#a98f58');
    grad.addColorStop(0.35, '#d9c088');
    grad.addColorStop(0.65, '#c8ab6e');
    grad.addColorStop(1, '#9a7f4e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { // serat memanjang
      const x = rand() * w;
      ctx.strokeStyle = rand() < 0.5 ? 'rgba(130,104,58,0.3)' : 'rgba(240,226,180,0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (rand() - 0.5) * 6, h);
      ctx.stroke();
    }
    // ruas bambu (v = sepanjang batang)
    const ruas = 4;
    for (let r = 0; r <= ruas; r++) {
      const y = (r / ruas) * h;
      ctx.fillStyle = 'rgba(96,76,40,0.85)';
      ctx.fillRect(0, y - 3, w, 6);
      ctx.fillStyle = 'rgba(244,232,190,0.65)';
      ctx.fillRect(0, y + 3, w, 4);
      ctx.fillStyle = 'rgba(120,96,52,0.35)';
      ctx.fillRect(0, y + 7, w, 12);
    }
    bercak(ctx, w, h, rand, ['#7d8a4e', '#8a744a'], 40, 4, 20, 0.14);
  }, ulang);

const texBatang = (ulang: [number, number], nama = 'batang', cincin = false) =>
  buatTekstur(nama, 256, 512, (ctx, w, h, rand) => {
    ctx.fillStyle = cincin ? '#9a8464' : '#7d5f3e';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < (cincin ? 60 : 190); i++) {
      const x = rand() * w;
      ctx.strokeStyle = rand() < 0.55 ? 'rgba(66,46,26,0.5)' : 'rgba(196,164,120,0.4)';
      ctx.lineWidth = 1 + rand() * 2.6;
      ctx.beginPath();
      ctx.moveTo(x, -8);
      ctx.bezierCurveTo(x + (rand() - 0.5) * 16, h * 0.33, x + (rand() - 0.5) * 16, h * 0.66, x + (rand() - 0.5) * 10, h + 8);
      ctx.stroke();
    }
    if (cincin) { // bekas pelepah kelapa: cincin melintang rapat
      for (let y = 8; y < h; y += 26) {
        ctx.fillStyle = 'rgba(84,66,42,0.75)';
        ctx.fillRect(0, y, w, 5);
        ctx.fillStyle = 'rgba(220,198,160,0.5)';
        ctx.fillRect(0, y + 5, w, 4);
      }
    }
    bercak(ctx, w, h, rand, ['#5d6b42', '#4e3a24'], 50, 4, 24, 0.16);
  }, ulang);

const texRumbia = (ulang: [number, number]) =>
  buatTekstur('rumbia', 512, 512, (ctx, w, h, rand) => {
    ctx.fillStyle = '#a68d58';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) { // helai daun rumbia menjuntai
      const x = rand() * w;
      const y = rand() * h;
      const len = 34 + rand() * 70;
      ctx.strokeStyle = ['rgba(128,104,58,0.6)', 'rgba(196,168,106,0.55)', 'rgba(104,84,44,0.6)', 'rgba(222,198,140,0.45)'][Math.floor(rand() * 4)];
      ctx.lineWidth = 1.4 + rand() * 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 9, y + len);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 86) { // bayangan lapis rumbia
      const grad = ctx.createLinearGradient(0, y, 0, y + 26);
      grad.addColorStop(0, 'rgba(70,54,28,0.5)');
      grad.addColorStop(1, 'rgba(70,54,28,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, w, 26);
    }
  }, ulang);

const texBatu = (ulang: [number, number]) =>
  buatTekstur('batu', 512, 256, (ctx, w, h, rand) => {
    ctx.fillStyle = '#8d8271';
    ctx.fillRect(0, 0, w, h);
    const baris = 3;
    const bh = h / baris;
    for (let r = 0; r < baris; r++) {
      let x = r % 2 ? -40 : 0;
      while (x < w) {
        const bw = 70 + rand() * 80;
        const terang = 0.8 + rand() * 0.36;
        ctx.fillStyle = `rgb(${168 * terang | 0},${156 * terang | 0},${138 * terang | 0})`;
        ctx.beginPath();
        ctx.roundRect(x + 4, r * bh + 4, bw - 8, bh - 8, 14);
        ctx.fill();
        x += bw;
      }
    }
    bercak(ctx, w, h, rand, ['#6d624e', '#5d6b45', '#c9bda2'], 120, 3, 26, 0.18);
  }, ulang);

/** Gradien alpha untuk pita kabut antar-lapis gunung. */
const texKabut = () =>
  buatTekstur('kabut', 64, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.75)');
    grad.addColorStop(1, 'rgba(255,255,255,0.95)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });

// ---------------------------------------------------------------------------
// Penggabungan geometri ber-vertex-color (satu draw call per material)
// ---------------------------------------------------------------------------

type Bagian = {
  geo: THREE.BufferGeometry;
  pos?: Vec3;
  rot?: Vec3;
  skala?: number | Vec3;
  /** Warna vertex (mengalikan warna material). Kosong = putih. */
  warna?: string;
  /** Warna per-vertex dari posisi lokal (sebelum transform). */
  warnaFn?: (x: number, y: number, z: number) => THREE.Color;
};

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

function gabung(bagian: Bagian[]): THREE.BufferGeometry {
  const posisi: number[] = [];
  const normal: number[] = [];
  const warna: number[] = [];
  const uv: number[] = [];
  const c = new THREE.Color();
  for (const b of bagian) {
    const geo = b.geo.index ? b.geo.toNonIndexed() : b.geo.clone();
    const s = b.skala ?? 1;
    const sv: Vec3 = typeof s === 'number' ? [s, s, s] : s;
    _e.set(b.rot?.[0] ?? 0, b.rot?.[1] ?? 0, b.rot?.[2] ?? 0);
    _q.setFromEuler(_e);
    _m4.compose(
      new THREE.Vector3(b.pos?.[0] ?? 0, b.pos?.[1] ?? 0, b.pos?.[2] ?? 0),
      _q,
      new THREE.Vector3(sv[0], sv[1], sv[2]),
    );
    // warnaFn dibaca dari posisi lokal sebelum transform
    const posAttr = geo.getAttribute('position');
    const warnaLokal: THREE.Color[] | null = b.warnaFn
      ? Array.from({ length: posAttr.count }, (_, i) =>
          b.warnaFn!(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)))
      : null;
    geo.applyMatrix4(_m4);
    const p = geo.getAttribute('position');
    const n = geo.getAttribute('normal');
    const u = geo.getAttribute('uv');
    c.set(b.warna ?? '#ffffff');
    const warnaAda = geo.getAttribute('color');
    for (let i = 0; i < p.count; i++) {
      posisi.push(p.getX(i), p.getY(i), p.getZ(i));
      normal.push(n ? n.getX(i) : 0, n ? n.getY(i) : 1, n ? n.getZ(i) : 0);
      if (warnaLokal) warna.push(warnaLokal[i].r, warnaLokal[i].g, warnaLokal[i].b);
      else if (!b.warna && warnaAda) warna.push(warnaAda.getX(i), warnaAda.getY(i), warnaAda.getZ(i));
      else warna.push(c.r, c.g, c.b);
      uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
    }
    geo.dispose();
  }
  const hasil = new THREE.BufferGeometry();
  hasil.setAttribute('position', new THREE.Float32BufferAttribute(posisi, 3));
  hasil.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  hasil.setAttribute('color', new THREE.Float32BufferAttribute(warna, 3));
  hasil.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return hasil;
}

/** Material standar ber-vertex-color (dibuat sekali per kunci). */
const matCache = new Map<string, THREE.Material>();
function matVC(kunci: string, buat: () => THREE.Material): THREE.Material {
  const ada = matCache.get(kunci);
  if (ada) return ada;
  const m = buat();
  matCache.set(kunci, m);
  return m;
}
const matDaun = () =>
  matVC('daun', () =>
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }));
const matPadat = () =>
  matVC('padat', () =>
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
const matPadatHalus = () =>
  matVC('padat-halus', () =>
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));

/** Mesh dari daftar bagian yang digabung. */
function Gabungan({
  bagian, material, castShadow = false, receiveShadow = false,
}: {
  bagian: Bagian[];
  material: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const geo = useMemo(() => gabung(bagian), [bagian]);
  return <mesh geometry={geo} material={material} castShadow={castShadow} receiveShadow={receiveShadow} />;
}

// Pintasan bentuk dasar sebagai Bagian
const kotak = (w: number, h: number, d: number, warna: string, pos: Vec3, rot?: Vec3): Bagian => ({
  geo: new THREE.BoxGeometry(w, h, d), warna, pos, rot,
});
const silinder = (
  rAtas: number, rBawah: number, h: number, seg: number, warna: string, pos: Vec3, rot?: Vec3,
): Bagian => ({ geo: new THREE.CylinderGeometry(rAtas, rBawah, h, seg), warna, pos, rot });
const bola = (r: number, warna: string, pos: Vec3, skala?: Vec3, seg = 9): Bagian => ({
  geo: new THREE.SphereGeometry(r, seg, Math.max(5, seg - 2)), warna, pos, skala,
});

// ---------------------------------------------------------------------------
// Instancing
// ---------------------------------------------------------------------------

type InstanceData = {
  position: Vec3;
  rotation?: Vec3;
  scale?: number | Vec3;
  color?: string;
};

function Instanced({
  geometry, material, items, castShadow = false, receiveShadow = false,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  items: InstanceData[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const c = new THREE.Color();
    items.forEach((it, i) => {
      const r = it.rotation ?? [0, 0, 0];
      e.set(r[0], r[1], r[2]);
      q.setFromEuler(e);
      p.set(it.position[0], it.position[1], it.position[2]);
      if (typeof it.scale === 'number' || it.scale === undefined) {
        const k = it.scale ?? 1;
        s.set(k, k, k);
      } else {
        s.set(it.scale[0], it.scale[1], it.scale[2]);
      }
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      if (it.color) mesh.setColorAt(i, c.set(it.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [items]);
  if (items.length === 0) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      frustumCulled={false}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
}

// ---------------------------------------------------------------------------
// Daun melengkung (pita 3 segmen, lebar meruncing, warna gradien pangkal→ujung)
// ---------------------------------------------------------------------------

/**
 * Satu helai daun sebagai geometri pita. Pangkal di origin, menjulur ke arah
 * `sudut` (radian di bidang xz), naik setinggi `tinggi`, ujung menunduk
 * sejauh `julur` dan turun `tunduk` dari titik tertinggi.
 */
function helaiDaun(
  sudut: number, tinggi: number, julur: number, tunduk: number, lebar: number,
  warnaPangkal: THREE.Color, warnaUjung: THREE.Color, pangkal: Vec3 = [0, 0, 0],
): THREE.BufferGeometry {
  const dx = Math.cos(sudut);
  const dz = Math.sin(sudut);
  const px = -dz;
  const pz = dx;
  const seg = 3;
  const titik: Array<{ x: number; y: number; z: number; w: number }> = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    // kurva: naik cepat di awal, melengkung keluar & menunduk di ujung
    const keluar = julur * t * t * (0.55 + 0.45 * t);
    const y = tinggi * Math.sin(Math.min(1, t * 1.18) * Math.PI * 0.5) - tunduk * Math.max(0, t - 0.55) ** 2 * 2.4;
    titik.push({
      x: pangkal[0] + dx * keluar,
      y: pangkal[1] + y,
      z: pangkal[2] + dz * keluar,
      w: lebar * Math.sin(Math.PI * (0.16 + 0.84 * t)) * (1 - t * 0.55),
    });
  }
  const posisi: number[] = [];
  const normal: number[] = [];
  const warna: number[] = [];
  const c = new THREE.Color();
  const verteks = (i: number, sisi: number) => {
    const t = titik[i];
    // lipatan tengah daun (V dangkal): tepi sedikit lebih rendah dari tulang
    return [t.x + px * t.w * sisi, t.y - Math.abs(sisi) * lebar * 0.35, t.z + pz * t.w * sisi] as const;
  };
  for (let i = 0; i < seg; i++) {
    const quad = [verteks(i, -1), verteks(i, 1), verteks(i + 1, 1), verteks(i, -1), verteks(i + 1, 1), verteks(i + 1, -1)];
    const ts = [i / seg, i / seg, (i + 1) / seg, i / seg, (i + 1) / seg, (i + 1) / seg];
    quad.forEach((v, k) => {
      posisi.push(v[0], v[1], v[2]);
      normal.push(dx * 0.35, 0.94, dz * 0.35);
      c.copy(warnaPangkal).lerp(warnaUjung, ts[k]);
      warna.push(c.r, c.g, c.b);
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posisi, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(warna, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((posisi.length / 3) * 2).fill(0), 2));
  return geo;
}

/** Gabung geometri yang sudah ber-vertex-color (daun, malai) apa adanya. */
function gabungMentah(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  return gabung(geos.map((geo) => ({ geo })));
}

// ---------------------------------------------------------------------------
// Rumpun padi per fase — geometri satuan (tinggi ≈1), di-instance di sawah
// ---------------------------------------------------------------------------

const geoPadiCache = new Map<string, THREE.BufferGeometry>();

function geoRumpunPadi(fase: Exclude<FasePadi, 'campuran'>): THREE.BufferGeometry {
  const ada = geoPadiCache.get(fase);
  if (ada) return ada;
  const rand = mulberry32(fase === 'muda' ? 101 : fase === 'hijau' ? 202 : 303);
  const geos: THREE.BufferGeometry[] = [];
  const cfg = {
    // muda ±2 minggu: pendek tegak, daun sempit segar, TANPA malai (temuan 8)
    muda: { anakan: 8, daun: 3, tinggi: 0.42, julur: 0.1, tunduk: 0.02, lebar: 0.021,
      pangkal: '#5d7f38', ujung: '#9db95c' },
    // hijau rapat: tinggi penuh, daun lebar melengkung berlapis
    hijau: { anakan: 9, daun: 3, tinggi: 0.92, julur: 0.3, tunduk: 0.16, lebar: 0.034,
      pangkal: '#3e662c', ujung: '#7fa34e' },
    // kuning: daun menguning menunduk + malai berbulir merunduk
    kuning: { anakan: 8, daun: 3, tinggi: 0.88, julur: 0.34, tunduk: 0.24, lebar: 0.032,
      pangkal: '#8a7a38', ujung: '#cdb25e' },
  }[fase];
  const cPangkal = new THREE.Color(cfg.pangkal);
  const cUjung = new THREE.Color(cfg.ujung);
  const cBatang = new THREE.Color(fase === 'kuning' ? '#b39a4e' : fase === 'muda' ? '#7d9a4c' : '#5d8440');

  for (let a = 0; a < cfg.anakan; a++) {
    const sudutA = (a / cfg.anakan) * Math.PI * 2 + rand() * 0.7;
    const rA = a === 0 ? 0 : 0.05 + rand() * 0.07;
    const ox = Math.cos(sudutA) * rA;
    const oz = Math.sin(sudutA) * rA;
    const tinggiA = cfg.tinggi * (0.82 + rand() * 0.36);
    // batang anakan (silinder tipis miring keluar)
    const miring = 0.1 + rand() * 0.22;
    geos.push(gabung([{
      geo: new THREE.CylinderGeometry(0.008, 0.014, tinggiA * 0.72, 5),
      pos: [ox + Math.cos(sudutA) * miring * tinggiA * 0.2, tinggiA * 0.36, oz + Math.sin(sudutA) * miring * tinggiA * 0.2],
      rot: [Math.sin(sudutA) * miring, 0, -Math.cos(sudutA) * miring],
      warna: `#${cBatang.getHexString()}`,
    }]));
    for (let d = 0; d < cfg.daun; d++) {
      const lapis = d / Math.max(1, cfg.daun - 1); // 0 bawah → 1 daun bendera
      const sudut = sudutA + (rand() - 0.5) * 1.5 + d * 2.1;
      const pangkalY = tinggiA * (0.34 + lapis * 0.42);
      const variasi = 0.85 + rand() * 0.35;
      const cP = cPangkal.clone().offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.05);
      const cU = cUjung.clone().offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.06);
      geos.push(helaiDaun(
        sudut,
        tinggiA * (0.52 - lapis * 0.1) * variasi,
        cfg.julur * (0.7 + lapis * 0.55) * variasi,
        cfg.tunduk * (0.6 + lapis * 0.8),
        cfg.lebar * (1 - lapis * 0.25),
        cP, cU,
        [ox + Math.cos(sudutA) * miring * pangkalY * 0.55, pangkalY, oz + Math.sin(sudutA) * miring * pangkalY * 0.55],
      ));
    }
  }

  if (fase === 'kuning') {
    // Malai: tangkai melengkung merunduk + butir gabah berpasangan di cabang
    const malai = 6;
    const cGabah = [new THREE.Color('#c9a44a'), new THREE.Color('#dcbc66'), new THREE.Color('#b8933e'), new THREE.Color('#e6cc7e')];
    for (let mI = 0; mI < malai; mI++) {
      const sudut = (mI / malai) * Math.PI * 2 + rand() * 0.8;
      const dx = Math.cos(sudut);
      const dz = Math.sin(sudut);
      const pangkal: Vec3 = [dx * 0.06, 0.8 + rand() * 0.14, dz * 0.06];
      const panjang = 0.34 + rand() * 0.1;
      const butir = 11;
      const bagianMalai: Bagian[] = [];
      let prev: Vec3 = pangkal;
      for (let bI = 0; bI < butir; bI++) {
        const t = (bI + 1) / butir;
        // kurva merunduk: keluar lalu jatuh
        const p: Vec3 = [
          pangkal[0] + dx * panjang * t * 0.85,
          pangkal[1] + Math.sin(t * Math.PI * 0.62) * 0.07 - t * t * 0.3,
          pangkal[2] + dz * panjang * t * 0.85,
        ];
        // ruas tangkai
        const tengah: Vec3 = [(prev[0] + p[0]) / 2, (prev[1] + p[1]) / 2, (prev[2] + p[2]) / 2];
        const arah = new THREE.Vector3(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]);
        const len = arah.length();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), arah.clone().normalize());
        const e = new THREE.Euler().setFromQuaternion(q);
        bagianMalai.push({
          geo: new THREE.CylinderGeometry(0.0045, 0.006, len, 4),
          pos: tengah, rot: [e.x, e.y, e.z], warna: '#a8893e',
        });
        // butir gabah: belah ketupat lonjong (oktahedron pipih) menggantung
        const sisi = bI % 2 ? 1 : -1;
        const px = -dz * sisi;
        const pz = dx * sisi;
        const besar = 0.02 + Math.sin(t * Math.PI) * 0.011;
        bagianMalai.push({
          geo: new THREE.OctahedronGeometry(1, 0),
          pos: [p[0] + px * 0.028, p[1] - 0.032, p[2] + pz * 0.028],
          rot: [px * 0.5, rand() * 3, pz * 0.5],
          skala: [besar * 0.62, besar * 1.5, besar * 0.62],
          warna: `#${cGabah[Math.floor(rand() * cGabah.length)].getHexString()}`,
        });
        if (bI % 3 === 1) { // butir pasangan di sisi lain
          bagianMalai.push({
            geo: new THREE.OctahedronGeometry(1, 0),
            pos: [p[0] - px * 0.026, p[1] - 0.04, p[2] - pz * 0.026],
            rot: [-px * 0.5, rand() * 3, -pz * 0.5],
            skala: [besar * 0.55, besar * 1.35, besar * 0.55],
            warna: `#${cGabah[Math.floor(rand() * cGabah.length)].getHexString()}`,
          });
        }
        prev = p;
      }
      geos.push(gabung(bagianMalai));
    }
  }

  const geo = gabungMentah(geos);
  geoPadiCache.set(fase, geo);
  return geo;
}

/** Rumpun rumput liar (pematang/tepi jalan): helai sempit campur kering. */
function geoRumpunRumput(): THREE.BufferGeometry {
  const ada = geoPadiCache.get('rumput');
  if (ada) return ada;
  const rand = mulberry32(555);
  const geos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 11; i++) {
    const kering = rand() < 0.3;
    geos.push(helaiDaun(
      rand() * Math.PI * 2,
      0.3 + rand() * 0.26,
      0.1 + rand() * 0.16,
      0.05 + rand() * 0.12,
      0.016,
      new THREE.Color(kering ? '#8a7c46' : '#4c6c34'),
      new THREE.Color(kering ? '#c2b078' : '#8aa856'),
      [(rand() - 0.5) * 0.09, 0, (rand() - 0.5) * 0.09],
    ));
  }
  const geo = gabungMentah(geos);
  geoPadiCache.set('rumput', geo);
  return geo;
}

export type TanamanPadiProps = {
  position?: Vec3;
  rotationY?: number;
  scale?: number;
  fase?: Exclude<FasePadi, 'campuran'>;
};

/** Satu rumpun padi detail (untuk close-up adegan; sawah memakai instancing). */
export function TanamanPadi({ position = [0, 0, 0], rotationY = 0, scale = 1, fase = 'hijau' }: TanamanPadiProps) {
  const geo = useMemo(() => geoRumpunPadi(fase), [fase]);
  return (
    <mesh geometry={geo} material={matDaun()} position={position} rotation={[0, rotationY, 0]} scale={scale} castShadow />
  );
}

// ---------------------------------------------------------------------------
// Rumah desa detail. Menghadap +z (pintu/teras di sisi +z).
// Ukuran dasar: lebar 4,6 × dalam 3,6, dinding h 2,55 di atas fondasi 0,35,
// puncak atap ±4,95 ≈ 2,27× tinggi karakter (2,18) — temuan QC 2.
// ---------------------------------------------------------------------------

export type RumahProps = {
  position?: Vec3;
  rotationY?: number;
  scale?: number;
  warnaDinding?: string;
  warnaAtap?: string;
  /** Bahan dinding: papan kayu / bata merah / plester. */
  gaya?: 'papan' | 'bata' | 'plester';
};

const RUMAH = { lebar: 4.6, dalam: 3.6, fondasi: 0.35, dinding: 2.55, atap: 1.85 } as const;

/** Lereng atap pelana ber-UV (untuk tekstur genteng), bubungan sejajar x. */
function geoAtap(lebar: number, tinggi: number, dalam: number): THREE.BufferGeometry {
  const x = lebar / 2;
  const z = dalam / 2;
  const miring = Math.hypot(tinggi, z);
  const uMax = lebar / 2.3; // satu ubin tekstur ≈2,3 m (genteng ±29 cm)
  const vMax = miring / 2.3;
  const posisi = [
    -x, 0, z, x, 0, z, x, tinggi, 0, -x, 0, z, x, tinggi, 0, -x, tinggi, 0,
    x, 0, -z, -x, 0, -z, -x, tinggi, 0, x, 0, -z, -x, tinggi, 0, x, tinggi, 0,
  ];
  const uv = [
    0, 0, uMax, 0, uMax, vMax, 0, 0, uMax, vMax, 0, vMax,
    0, 0, uMax, 0, uMax, vMax, 0, 0, uMax, vMax, 0, vMax,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posisi, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/** Segitiga gevel di x=±lebar/2 dengan UV untuk tekstur dinding. */
function geoGevel(lebar: number, tinggi: number, dalam: number): THREE.BufferGeometry {
  const x = lebar / 2;
  const z = dalam / 2;
  const posisi = [
    x, 0, -z, x, 0, z, x, tinggi, 0,
    -x, 0, z, -x, 0, -z, -x, tinggi, 0,
  ];
  const uv = [0, 0, dalam / 1.4, 0, dalam / 2.8, tinggi / 1.4, 0, 0, dalam / 1.4, 0, dalam / 2.8, tinggi / 1.4];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posisi, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

export function Rumah({
  position = [0, 0, 0],
  rotationY = 0,
  scale = 1,
  warnaDinding,
  warnaAtap = '#8f5638',
  gaya = 'papan',
}: RumahProps) {
  const { lebar: L, dalam: D, fondasi: F, dinding: H, atap: A } = RUMAH;
  const puncakY = F + H + A; // ±4,75 + bubungan
  const texDinding = gaya === 'bata' ? texBata([2.6, 1.5]) : gaya === 'plester' ? texPlester([2.2, 1.3]) : texPapan([2.4, 1.4]);
  const tintDinding = warnaDinding ?? (gaya === 'bata' ? '#b06a4e' : gaya === 'plester' ? '#e3d3ae' : '#a97c50');
  const sudutAtap = Math.atan2(A, D / 2 + 0.55);
  const atapGeo = useMemo(() => geoAtap(L + 1.0, A, D + 1.1), [L, A, D]);
  const gevelGeo = useMemo(() => geoGevel(L, A - 0.12, D), [L, A, D]);

  // Bagian kayu gelap: tiang sudut, lisplang, kusen, pintu, teras (digabung)
  const kayu = useMemo<Bagian[]>(() => {
    const b: Bagian[] = [];
    const cokelat = '#6e4c2c';
    const cokelatTua = '#573a20';
    // tiang sudut + balok keliling atas dinding
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.push(kotak(0.17, H, 0.17, cokelatTua, [sx * (L / 2 - 0.02), F + H / 2, sz * (D / 2 - 0.02)]));
    }
    b.push(kotak(L + 0.14, 0.16, 0.14, cokelat, [0, F + H - 0.02, D / 2 + 0.03]));
    b.push(kotak(L + 0.14, 0.16, 0.14, cokelat, [0, F + H - 0.02, -D / 2 - 0.03]));
    b.push(kotak(0.14, 0.16, D + 0.14, cokelat, [L / 2 + 0.03, F + H - 0.02, 0]));
    b.push(kotak(0.14, 0.16, D + 0.14, cokelat, [-L / 2 - 0.03, F + H - 0.02, 0]));
    // lisplang: papan tepi atap mengikuti lereng di kedua ujung + tepi bawah
    const panjangLereng = Math.hypot(A, D / 2 + 0.55) + 0.12;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.push(kotak(0.07, 0.24, panjangLereng, '#7d5a34',
          [sx * (L / 2 + 0.48), F + H + A / 2 - 0.04, sz * (D / 4 + 0.14)],
          [sz * sudutAtap, 0, 0]));
      }
    }
    for (const sz of [-1, 1]) {
      b.push(kotak(L + 1.02, 0.2, 0.06, '#7d5a34', [0, F + H - 0.06, sz * (D / 2 + 0.56)]));
    }
    // pintu panel (kiri depan) + kusen + ambang
    const px = -1.15;
    b.push(kotak(1.04, 2.14, 0.1, cokelatTua, [px, F + 1.07, D / 2 + 0.02]));
    b.push(kotak(0.88, 1.98, 0.07, '#86603a', [px, F + 1.02, D / 2 + 0.07]));
    for (const py of [0.62, 1.42]) { // panel timbul pintu
      b.push(kotak(0.6, 0.62, 0.035, '#75522f', [px, F + py, D / 2 + 0.115]));
      b.push(kotak(0.46, 0.48, 0.02, '#8f6a40', [px, F + py, D / 2 + 0.13]));
    }
    b.push(kotak(1.16, 0.09, 0.24, cokelatTua, [px, F + 0.02, D / 2 + 0.1])); // ambang
    // engsel + gagang
    for (const hy of [0.45, 1.65]) b.push(kotak(0.16, 0.07, 0.03, '#3d3a36', [px - 0.4, F + hy, D / 2 + 0.12]));
    b.push(bola(0.055, '#c9a44a', [px + 0.32, F + 1.02, D / 2 + 0.16], undefined, 8));
    b.push(silinder(0.02, 0.02, 0.09, 6, '#8a7434', [px + 0.32, F + 1.02, D / 2 + 0.11], [Math.PI / 2, 0, 0]));

    // jendela: kusen, daun kaca terbagi muntin, ambang jendela (sill), engsel
    const jendela = (cx: number, cy: number, cz: number, rotY: number, lebarJ = 1.05, tinggiJ = 1.25) => {
      const lokal: Bagian[] = [
        kotak(lebarJ + 0.16, tinggiJ + 0.16, 0.1, cokelatTua, [0, 0, 0]),
        kotak(lebarJ, tinggiJ, 0.06, cokelat, [0, 0, 0.045]),
        kotak(0.055, tinggiJ - 0.08, 0.045, cokelatTua, [0, 0, 0.085]),
        kotak(lebarJ - 0.08, 0.055, 0.045, cokelatTua, [0, tinggiJ * 0.18, 0.085]),
        kotak(lebarJ + 0.3, 0.09, 0.22, '#7d5a34', [0, -tinggiJ / 2 - 0.1, 0.06]),
        kotak(lebarJ + 0.24, 0.08, 0.16, cokelatTua, [0, tinggiJ / 2 + 0.11, 0.03]),
      ];
      // putar lokal → dunia (rotY kelipatan 90°)
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      for (const p of lokal) {
        const [lx, ly, lz] = p.pos!;
        const geoKotak = p.geo as THREE.BoxGeometry;
        const par = geoKotak.parameters;
        const tukar = Math.abs(Math.sin(rotY)) > 0.5;
        b.push({
          geo: new THREE.BoxGeometry(tukar ? par.depth : par.width, par.height, tukar ? par.width : par.depth),
          warna: p.warna,
          pos: [cx + lx * cos + lz * sin, cy + ly, cz - lx * sin + lz * cos],
        });
      }
    };
    jendela(0.95, F + 1.62, D / 2 + 0.02, 0);
    jendela(-2.0, F + 1.62, D / 2 + 0.02, 0, 0.78, 1.05);
    jendela(L / 2 + 0.02, F + 1.62, 0.35, Math.PI / 2);
    jendela(L / 2 + 0.02, F + 1.62, -1.05, Math.PI / 2, 0.78, 1.05);
    jendela(-L / 2 - 0.02, F + 1.62, -0.2, -Math.PI / 2);
    jendela(0.6, F + 1.62, -D / 2 - 0.02, Math.PI);

    // ventilasi gevel: lubang + kisi miring di kedua ujung
    for (const sx of [-1, 1]) {
      b.push(kotak(0.08, 0.52, 0.72, cokelatTua, [sx * (L / 2 + 0.01), F + H + 0.62, 0]));
      for (let i = 0; i < 4; i++) {
        b.push(kotak(0.05, 0.07, 0.62, '#8f6a40',
          [sx * (L / 2 + 0.06), F + H + 0.44 + i * 0.12, 0], [0, 0, sx * 0.5]));
      }
    }

    // teras: tiang berprofil (kaki, badan, kapital), balok, pagar rendah
    const terasZ = D / 2 + 1.35;
    for (const tx of [-1.95, 0, 1.95]) {
      b.push(kotak(0.3, 0.22, 0.3, '#8d8271', [tx, 0.36, terasZ])); // umpak batu
      b.push(silinder(0.085, 0.105, 2.05, 8, cokelat, [tx, 1.5, terasZ]));
      b.push(kotak(0.26, 0.14, 0.26, cokelatTua, [tx, 2.56, terasZ])); // kapital
      b.push(kotak(0.24, 0.12, 0.24, cokelatTua, [tx, 0.52, terasZ]));
    }
    b.push(kotak(4.35, 0.15, 0.14, cokelat, [0, 2.68, terasZ])); // balok teras
    // pagar teras sisi kiri/kanan (celah tengah untuk tangga)
    for (const sx of [-1, 1]) {
      const cx = sx * 1.32;
      b.push(kotak(1.5, 0.07, 0.06, cokelat, [cx, 1.08, terasZ]));
      b.push(kotak(1.5, 0.06, 0.05, cokelat, [cx, 0.62, terasZ]));
      for (let i = 0; i < 6; i++) {
        b.push(kotak(0.05, 0.62, 0.05, '#86603a', [cx - 0.65 + i * 0.26, 0.8, terasZ]));
      }
    }
    return b;
  }, [L, D, F, H, A, sudutAtap]);

  // Kaca jendela (satu gabungan, material kaca)
  const kaca = useMemo<Bagian[]>(() => {
    const b: Bagian[] = [];
    const k = (cx: number, cy: number, cz: number, rotY: number, w = 0.93, h = 1.13) => {
      const tukar = Math.abs(Math.sin(rotY)) > 0.5;
      b.push({
        geo: new THREE.BoxGeometry(tukar ? 0.03 : w, h, tukar ? w : 0.03),
        warna: '#ffffff',
        pos: [cx, cy, cz],
      });
    };
    k(0.95, F + 1.62, D / 2 + 0.085, 0);
    k(-2.0, F + 1.62, D / 2 + 0.085, 0, 0.66, 0.93);
    k(L / 2 + 0.085, F + 1.62, 0.35, Math.PI / 2);
    k(L / 2 + 0.085, F + 1.62, -1.05, Math.PI / 2, 0.66, 0.93);
    k(-L / 2 - 0.085, F + 1.62, -0.2, -Math.PI / 2);
    k(0.6, F + 1.62, -D / 2 - 0.085, Math.PI);
    return b;
  }, [L, D, F]);

  // Bubungan genteng: deret genteng lengkung setengah silinder
  const bubungan = useMemo<InstanceData[]>(() => {
    const items: InstanceData[] = [];
    const n = 15;
    for (let i = 0; i < n; i++) {
      items.push({
        position: [-L / 2 - 0.42 + (i / (n - 1)) * (L + 0.84), puncakY + 0.02, 0],
        rotation: [0, 0, Math.PI / 2],
        scale: [1, 1, 1],
        color: i % 3 === 0 ? '#9a4e30' : '#a85a38',
      });
    }
    return items;
  }, [L, puncakY]);
  const geoBubungan = useMemo(
    () => new THREE.CylinderGeometry(0.17, 0.17, 0.42, 9, 1, false, 0, Math.PI), []);
  const matBubungan = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, flatShading: true }), []);

  // Perabot halaman rumah: gentong, tumpukan kayu bakar, pot tanaman teras
  const perabot = useMemo<Bagian[]>(() => {
    const b: Bagian[] = [];
    // gentong air tanah liat di samping teras
    b.push({ geo: new THREE.CylinderGeometry(0.3, 0.42, 0.78, 11), warna: '#8a5a40', pos: [2.55, 0.39, D / 2 + 0.75] });
    b.push({ geo: new THREE.TorusGeometry(0.31, 0.045, 6, 14), warna: '#75503a', pos: [2.55, 0.78, D / 2 + 0.75], rot: [Math.PI / 2, 0, 0] });
    b.push({ geo: new THREE.CircleGeometry(0.29, 14), warna: '#4e5548', pos: [2.55, 0.76, D / 2 + 0.75], rot: [-Math.PI / 2, 0, 0] });
    // tumpukan kayu bakar di sisi rumah
    const rand = mulberry32(88);
    for (let lapis = 0; lapis < 3; lapis++) {
      for (let i = 0; i < 4 - (lapis === 2 ? 1 : 0); i++) {
        b.push(silinder(0.085, 0.095, 1.05, 7, lapis % 2 ? '#7d5a38' : '#8f6a42',
          [L / 2 + 0.42, 0.12 + lapis * 0.17, -1.15 + i * 0.2 + (rand() - 0.5) * 0.04],
          [0, 0, Math.PI / 2]));
      }
    }
    // pot tanaman di teras
    for (const px of [-1.7, 1.72]) {
      b.push({ geo: new THREE.CylinderGeometry(0.17, 0.12, 0.3, 9), warna: '#9a5f3e', pos: [px, 0.62, D / 2 + 1.05] });
      b.push(bola(0.24, '#5d7f3e', [px, 0.92, D / 2 + 1.05], [1, 0.8, 1], 8));
      b.push(bola(0.17, '#6d8f48', [px + 0.13, 1.04, D / 2 + 0.98], [1, 0.85, 1], 8));
    }
    return b;
  }, [L, D]);

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {/* fondasi batu kali */}
      <mesh position={[0, F / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[L + 0.24, F, D + 0.24]} />
        <meshStandardMaterial map={texBatu([3, 0.5])} roughness={1} />
      </mesh>
      {/* badan dinding bertekstur */}
      <mesh position={[0, F + H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[L, H, D]} />
        <meshStandardMaterial map={texDinding} color={tintDinding} roughness={0.94} />
      </mesh>
      {/* gevel */}
      <mesh geometry={gevelGeo} position={[0, F + H, 0]} castShadow>
        <meshStandardMaterial map={texDinding} color={tintDinding} roughness={0.94} side={THREE.DoubleSide} />
      </mesh>
      {/* atap genteng bertekstur */}
      <mesh geometry={atapGeo} position={[0, F + H, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={texGenteng([1, 1])} color={warnaAtap} roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
      <Instanced geometry={geoBubungan} material={matBubungan} items={bubungan} castShadow />
      {/* kayu: tiang, lisplang, kusen, pintu, teras */}
      <Gabungan bagian={kayu} material={matPadat()} castShadow receiveShadow />
      {/* kaca jendela: biru-abu kusam memantulkan langit, tirai samar di dalam */}
      <Gabungan
        bagian={kaca}
        material={matVC('kaca', () =>
          new THREE.MeshStandardMaterial({
            color: '#7e97a0', roughness: 0.12, metalness: 0.35,
            emissive: new THREE.Color('#2c3a3e'), emissiveIntensity: 0.35,
          }))}
      />
      {/* lantai teras papan + tangga batu */}
      <mesh position={[0, 0.42, D / 2 + 0.72]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 0.14, 1.55]} />
        <meshStandardMaterial map={texPapan([2.6, 0.9])} color="#9a7a52" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.26, D / 2 + 1.68]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 0.18, 0.42]} />
        <meshStandardMaterial map={texBatu([1.2, 0.35])} roughness={1} />
      </mesh>
      <mesh position={[0, 0.09, D / 2 + 2.02]} castShadow receiveShadow>
        <boxGeometry args={[1.7, 0.18, 0.44]} />
        <meshStandardMaterial map={texBatu([1.3, 0.35])} roughness={1} />
      </mesh>
      {/* atap teras genteng miring */}
      <mesh position={[0, 2.86, D / 2 + 0.78]} rotation={[0.3, 0, 0]} castShadow>
        <boxGeometry args={[4.7, 0.07, 1.95]} />
        <meshStandardMaterial map={texGenteng([2.0, 0.85])} color={warnaAtap} roughness={0.92} />
      </mesh>
      <Gabungan bagian={perabot} material={matPadat()} castShadow receiveShadow />
    </group>
  );
}

// ---------------------------------------------------------------------------
// Kandang bebek detail: panggung bilah bambu, dinding anyaman, atap rumbia,
// tangga landai, kotak sarang, palung air, pagar umbaran bambu.
// Menghadap +z (tangga & umbaran di sisi +z). Ukuran ±2,6 × 2,1 × 2,2.
// ---------------------------------------------------------------------------

export type KandangBebekEnvProps = {
  position?: Vec3;
  rotationY?: number;
  scale?: number;
};

export function KandangBebekEnv({ position = [0, 0, 0], rotationY = 0, scale = 1 }: KandangBebekEnvProps) {
  const bagian = useMemo<Bagian[]>(() => {
    const b: Bagian[] = [];
    const rand = mulberry32(424);
    // tiang panggung
    for (const sx of [-1.15, 0, 1.15]) for (const sz of [-0.85, 0.85]) {
      b.push(silinder(0.055, 0.07, 0.62, 7, '#8a6f42', [sx, 0.31, sz]));
    }
    // lantai bilah bambu berjarak (kotoran jatuh)
    for (let i = 0; i < 13; i++) {
      b.push(silinder(0.035, 0.035, 2.5, 6, i % 2 ? '#c8ab6e' : '#b89a5c',
        [0, 0.64, -0.9 + i * 0.15], [0, 0, Math.PI / 2]));
    }
    b.push(kotak(2.6, 0.07, 0.1, '#7d5f36', [0, 0.58, 0.95]));
    b.push(kotak(2.6, 0.07, 0.1, '#7d5f36', [0, 0.58, -0.95]));
    // dinding: bilah bambu vertikal rapat di belakang & samping, depan separuh
    const dindingBilah = (x0: number, z0: number, x1: number, z1: number, tinggiD: number, y0 = 0.68) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.floor(len / 0.11);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        b.push(silinder(0.032, 0.036, tinggiD * (0.96 + rand() * 0.07), 6,
          ['#cbb078', '#bda468', '#d6bc84'][Math.floor(rand() * 3)],
          [lerp(x0, x1, t), y0 + tinggiD / 2, lerp(z0, z1, t)],
          [(rand() - 0.5) * 0.03, 0, (rand() - 0.5) * 0.03]));
      }
      // rel pengikat horizontal
      const sudut = Math.atan2(z1 - z0, x1 - x0);
      for (const ry of [y0 + 0.16, y0 + tinggiD - 0.14]) {
        b.push({
          geo: new THREE.CylinderGeometry(0.028, 0.028, len, 6),
          warna: '#a98a52',
          pos: [(x0 + x1) / 2, ry, (z0 + z1) / 2],
          rot: [0, -sudut, Math.PI / 2],
        });
      }
    };
    dindingBilah(-1.25, -0.92, 1.25, -0.92, 1.05); // belakang
    dindingBilah(-1.25, -0.92, -1.25, 0.92, 1.05); // kiri
    dindingBilah(1.25, -0.92, 1.25, 0.92, 1.05); // kanan
    dindingBilah(-1.25, 0.92, -0.42, 0.92, 1.05); // depan kiri (pintu di tengah)
    dindingBilah(0.42, 0.92, 1.25, 0.92, 1.05); // depan kanan
    dindingBilah(-0.42, 0.92, 0.42, 0.92, 0.34, 1.39); // ambang atas pintu
    // kotak sarang di dalam (terlihat lewat pintu)
    for (const sx of [-0.82, 0.82]) {
      b.push(kotak(0.66, 0.34, 0.5, '#9a7c4e', [sx, 0.85, -0.58]));
      b.push(kotak(0.56, 0.06, 0.4, '#c9b078', [sx, 1.03, -0.58])); // jerami
      b.push(bola(0.075, '#efe6d2', [sx - 0.1, 1.09, -0.55], [1, 1.25, 1], 8)); // telur
      b.push(bola(0.07, '#e6dbc4', [sx + 0.12, 1.08, -0.64], [1, 1.25, 1], 8));
    }
    // tangga landai bilah melintang
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      b.push(kotak(0.78, 0.045, 0.16, i % 2 ? '#b89a5c' : '#c8ab6e',
        [0, lerp(0.62, 0.06, t), 0.98 + t * 0.95], [0.55, 0, 0]));
    }
    b.push(kotak(0.06, 0.05, 1.35, '#8a6f42', [-0.4, 0.34, 1.45], [0.55, 0, 0]));
    b.push(kotak(0.06, 0.05, 1.35, '#8a6f42', [0.4, 0.34, 1.45], [0.55, 0, 0]));
    // palung air bambu belah di umbaran
    b.push(silinder(0.16, 0.16, 1.15, 9, '#a98a52', [1.05, 0.14, 1.75], [0, 0.4, Math.PI / 2]));
    b.push(kotak(1.0, 0.03, 0.24, '#5d6b52', [1.05, 0.24, 1.75], [0, -0.4, 0]));
    // tempat pakan
    b.push({ geo: new THREE.CylinderGeometry(0.3, 0.22, 0.16, 10), warna: '#8a5a40', pos: [-1.05, 0.08, 1.8] });
    b.push({ geo: new THREE.CircleGeometry(0.26, 12), warna: '#c9b078', pos: [-1.05, 0.155, 1.8], rot: [-Math.PI / 2, 0, 0] });
    return b;
  }, []);

  // pagar umbaran depan kandang
  const umbaran = useMemo<InstanceData[]>(() => {
    const rand = mulberry32(99);
    const items: InstanceData[] = [];
    const segmen: Array<[number, number, number, number]> = [
      [-1.7, 2.55, -0.45, 2.55], [0.45, 2.55, 1.7, 2.55],
      [-1.7, 0.9, -1.7, 2.55], [1.7, 0.9, 1.7, 2.55],
    ];
    for (const [x1, z1, x2, z2] of segmen) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const n = Math.round(len / 0.13);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        items.push({
          position: [lerp(x1, x2, t), 0.31, lerp(z1, z2, t)],
          rotation: [(rand() - 0.5) * 0.07, 0, (rand() - 0.5) * 0.07],
          scale: [1, 0.9 + rand() * 0.22, 1],
          color: ['#cbb078', '#bda468', '#d6bc84'][Math.floor(rand() * 3)],
        });
      }
    }
    return items;
  }, []);
  const geoBilah = useMemo(() => new THREE.CylinderGeometry(0.03, 0.035, 0.66, 6), []);
  const matBambu = useMemo(
    () => new THREE.MeshStandardMaterial({ map: texBambu([1, 1]), roughness: 0.95 }), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {/* tanah becek umbaran */}
      <mesh position={[0, 0.02, 1.15]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.9, 4.6]} />
        <meshStandardMaterial map={texTanah([2, 2.4], 'tanah-becek', '#7d6440')} color="#8a7350" roughness={1} />
      </mesh>
      <Gabungan bagian={bagian} material={matPadat()} castShadow receiveShadow />
      <Instanced geometry={geoBilah} material={matBambu} items={umbaran} castShadow />
      {/* atap rumbia miring satu arah + bubungan */}
      <mesh position={[0, 2.02, 0]} rotation={[0.24, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.15, 0.09, 2.65]} />
        <meshStandardMaterial map={texRumbia([2.2, 1.8])} roughness={1} />
      </mesh>
      <mesh position={[0, 2.34, -1.18]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.11, 0.11, 3.2, 8]} />
        <meshStandardMaterial map={texRumbia([2.4, 0.5])} color="#c9b088" roughness={1} />
      </mesh>
      {/* tiang atap depan */}
      {[-1.3, 1.3].map((x) => (
        <mesh key={x} position={[x, 1.32, 1.02]} castShadow>
          <cylinderGeometry args={[0.045, 0.055, 1.35, 7]} />
          <meshStandardMaterial map={texBambu([1, 1.4])} roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Kelapa: batang melengkung beruas, pelepah beranak-daun melengkung,
// pelepah kering menggantung, tandan buah + mayang. Tinggi ±5,6 × scale.
// ---------------------------------------------------------------------------

export type KelapaProps = {
  position?: Vec3;
  rotationY?: number;
  scale?: number;
  miring?: number;
  time?: number;
  fase?: number;
};

/** Satu pelepah kelapa: lidi tengah melengkung + anak daun menyirip. */
function geoPelepah(panjang: number, warnaDasar: string, warnaUjung: string, kering = false): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  const cD = new THREE.Color(warnaDasar);
  const cU = new THREE.Color(warnaUjung);
  // lidi tengah: ruas-ruas mengikuti kurva naik lalu menunduk
  const ruas = 7;
  let prev: Vec3 = [0, 0, 0];
  const titikLidi: Vec3[] = [prev];
  for (let i = 1; i <= ruas; i++) {
    const t = i / ruas;
    const p: Vec3 = [
      panjang * t,
      Math.sin(t * Math.PI * 0.72) * panjang * 0.34 - t * t * panjang * (kering ? 0.52 : 0.3),
      0,
    ];
    titikLidi.push(p);
    const arah = new THREE.Vector3(p[0] - prev[0], p[1] - prev[1], 0);
    const len = arah.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), arah.normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    geos.push(gabung([{
      geo: new THREE.CylinderGeometry(0.016 * (1 - t * 0.6), 0.026 * (1 - t * 0.5), len, 5),
      pos: [(prev[0] + p[0]) / 2, (prev[1] + p[1]) / 2, 0],
      rot: [e.x, e.y, e.z],
      warna: kering ? '#9a7c4a' : '#6d7a3e',
    }]));
    prev = p;
  }
  // anak daun: helai sempit menyirip dua sisi, makin pendek ke ujung
  const anak = kering ? 15 : 24;
  for (let i = 0; i < anak; i++) {
    const t = 0.14 + (i / anak) * 0.84;
    const idx = Math.min(ruas - 1, Math.floor(t * ruas));
    const ft = t * ruas - idx;
    const pangkal: Vec3 = [
      lerp(titikLidi[idx][0], titikLidi[idx + 1][0], ft),
      lerp(titikLidi[idx][1], titikLidi[idx + 1][1], ft),
      0,
    ];
    const panjangAnak = panjang * 0.27 * Math.sin(Math.PI * (0.18 + 0.72 * t)) * (kering ? 0.7 : 1);
    for (const sisi of [-1, 1]) {
      // arah anak daun: menyamping + sedikit ke ujung pelepah
      const sudut = sisi * (Math.PI / 2 - 0.88);
      geos.push(helaiDaun(
        sudut,
        panjangAnak * (kering ? -0.25 : 0.34),
        panjangAnak * 0.92,
        panjangAnak * (kering ? 0.75 : 0.42),
        0.027,
        cD.clone().offsetHSL(0, 0, (i % 3) * 0.02),
        cU,
        pangkal,
      ));
    }
  }
  return gabungMentah(geos);
}

const geoPelepahCache = new Map<string, THREE.BufferGeometry>();
function pelepahCached(kunci: string, buat: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const ada = geoPelepahCache.get(kunci);
  if (ada) return ada;
  const g = buat();
  geoPelepahCache.set(kunci, g);
  return g;
}

export function Kelapa({
  position = [0, 0, 0],
  rotationY = 0,
  scale = 1,
  miring = 0.16,
  time = 0,
  fase = 0,
}: KelapaProps) {
  const tinggi = 5.3;
  const ujungX = Math.sin(miring) * tinggi * 0.92;
  const batangGeo = useMemo(() => {
    const kurva = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, -0.15, 0),
      new THREE.Vector3(ujungX * 0.22, tinggi * 0.55, 0),
      new THREE.Vector3(ujungX, tinggi, 0),
    );
    const geo = new THREE.TubeGeometry(kurva, 14, 0.155, 8, false);
    // runcingkan batang ke atas + tonjolan pangkal
    const pos = geo.getAttribute('position');
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const t = clamp01(v.y / tinggi);
      const pusatX = ujungX * (0.44 * t * (1 - t) + t * t) + ujungX * 0.0;
      const k = lerp(1.45, 0.72, Math.pow(t, 0.7));
      pos.setXYZ(i, pusatX + (v.x - pusatX) * k, v.y, v.z * k);
    }
    geo.computeVertexNormals();
    return geo;
  }, [ujungX]);
  const goyang = Math.sin(time * 0.85 + fase) * 0.022;

  const pelepahHijau = pelepahCached('pelepah-hijau', () => geoPelepah(2.85, '#4c7038', '#7d9a4c'));
  const pelepahMuda = pelepahCached('pelepah-muda', () => geoPelepah(2.3, '#5d8440', '#93b45c'));
  const pelepahKering = pelepahCached('pelepah-kering', () => geoPelepah(2.2, '#9a7c4a', '#c2a468', true));

  const susunan = useMemo(() => {
    const rand = mulberry32(700 + Math.floor(fase * 10));
    const daftar: Array<{ geo: THREE.BufferGeometry; sudut: number; angkat: number; skala: number }> = [];
    for (let i = 0; i < 8; i++) { // lapis bawah menjuntai
      daftar.push({ geo: pelepahHijau, sudut: (i / 8) * Math.PI * 2 + fase, angkat: -0.12 + rand() * 0.14, skala: 0.94 + rand() * 0.16 });
    }
    for (let i = 0; i < 6; i++) { // lapis tengah
      daftar.push({ geo: pelepahHijau, sudut: (i / 6) * Math.PI * 2 + 0.45 + fase, angkat: 0.28 + rand() * 0.16, skala: 0.82 + rand() * 0.14 });
    }
    for (let i = 0; i < 4; i++) { // lapis atas muda tegak
      daftar.push({ geo: pelepahMuda, sudut: (i / 4) * Math.PI * 2 + 0.9 + fase, angkat: 0.62 + rand() * 0.2, skala: 0.72 + rand() * 0.12 });
    }
    for (let i = 0; i < 3; i++) { // pelepah kering menggantung
      daftar.push({ geo: pelepahKering, sudut: rand() * Math.PI * 2 + fase, angkat: -0.72 - rand() * 0.2, skala: 0.8 + rand() * 0.2 });
    }
    return daftar;
  }, [fase, pelepahHijau, pelepahMuda, pelepahKering]);

  const buah = useMemo<Bagian[]>(() => {
    const rand = mulberry32(31 + Math.floor(fase * 7));
    const b: Bagian[] = [];
    // mayang (seludang bunga) cokelat muda
    b.push({ geo: new THREE.ConeGeometry(0.13, 0.62, 7), warna: '#b89a62', pos: [0.16, -0.34, 0.1], rot: [0.5, 0, -0.7] });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + rand() * 0.5;
      const r = 0.24 + rand() * 0.1;
      b.push(bola(0.155 + rand() * 0.045,
        ['#7d8f3e', '#8a9a46', '#6d7f36', '#97854a'][Math.floor(rand() * 4)],
        [Math.cos(a) * r, -0.3 - rand() * 0.22, Math.sin(a) * r],
        [0.92, 1.12, 0.92], 9));
    }
    b.push(bola(0.17, '#7d8f3e', [0, -0.52, 0], [0.92, 1.12, 0.92], 9));
    return b;
  }, [fase]);

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh geometry={batangGeo} castShadow receiveShadow>
        <meshStandardMaterial map={texBatang([1.6, 7], 'batang-kelapa', true)} roughness={1} />
      </mesh>
      {/* gundukan akar */}
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <cylinderGeometry args={[0.42, 0.62, 0.16, 10]} />
        <meshStandardMaterial map={texTanah([1.4, 1.4])} color="#8a7350" roughness={1} />
      </mesh>
      <group position={[ujungX, tinggi, 0]} rotation={[0, 0, goyang]}>
        {/* jantung kelapa */}
        <mesh castShadow>
          <sphereGeometry args={[0.27, 10, 8]} />
          <meshStandardMaterial color="#6d7f3e" roughness={0.95} flatShading />
        </mesh>
        <Gabungan bagian={buah} material={matPadatHalus()} castShadow />
        {susunan.map((p, i) => (
          <group key={i} rotation={[0, p.sudut, 0]}>
            <mesh
              geometry={p.geo}
              material={matDaun()}
              rotation={[0, 0, p.angkat]}
              scale={p.skala}
              castShadow
            />
          </group>
        ))}
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Pohon 3 bentuk: 'rimbun' (tajuk bulat berlapis), 'payung' (tajuk lebar
// pipih ala akasia), 'ramping' (tajuk tinggi bertingkat ala cemara tropis).
// Tajuk = gumpalan daun icosahedron ber-vertex-color digabung, bukan bola
// polos: tiap gumpalan beda ukuran/warna, lapisan bawah lebih gelap.
// ---------------------------------------------------------------------------

export type PohonBulatProps = {
  position?: Vec3;
  rotationY?: number;
  scale?: number;
  warnaDaun?: string;
  time?: number;
  fase?: number;
  bentuk?: 'rimbun' | 'payung' | 'ramping';
};

function geoTajuk(bentuk: 'rimbun' | 'payung' | 'ramping', warnaDaun: string, seed: number): THREE.BufferGeometry {
  const rand = mulberry32(seed);
  const dasar = new THREE.Color(warnaDaun);
  const bagian: Bagian[] = [];
  const gumpal = (cx: number, cy: number, cz: number, r: number, terang: number) => {
    const c = dasar.clone().offsetHSL((rand() - 0.5) * 0.03, (rand() - 0.5) * 0.08, terang + (rand() - 0.5) * 0.045);
    bagian.push({
      geo: new THREE.IcosahedronGeometry(r, 0),
      pos: [cx, cy, cz],
      rot: [rand() * 3, rand() * 3, rand() * 3],
      skala: [1.12 + rand() * 0.25, 0.72 + rand() * 0.3, 1.05 + rand() * 0.2],
      warna: `#${c.getHexString()}`,
    });
  };
  if (bentuk === 'rimbun') {
    // inti + kulit gumpalan mengelilingi bola lonjong, bawah gelap atas terang
    for (let i = 0; i < 74; i++) {
      const u = rand() * Math.PI * 2;
      const v = Math.acos(2 * rand() - 1);
      const rr = 0.55 + rand() * 0.62;
      const x = Math.sin(v) * Math.cos(u) * 1.5 * rr;
      const y = Math.cos(v) * 1.18 * rr;
      const z = Math.sin(v) * Math.sin(u) * 1.5 * rr;
      gumpal(x, y, z, 0.29 + rand() * 0.24, -0.055 + (y / 1.4 + 0.5) * 0.11);
    }
    gumpal(0, 1.05, 0, 0.52, 0.075);
    gumpal(0.7, 0.72, 0.4, 0.44, 0.05);
    gumpal(-0.75, 0.62, -0.35, 0.45, 0.035);
  } else if (bentuk === 'payung') {
    // cakram lebar pipih, tepi menjuntai sedikit
    for (let i = 0; i < 78; i++) {
      const u = rand() * Math.PI * 2;
      const rr = Math.sqrt(rand()) * 2.15;
      const x = Math.cos(u) * rr;
      const z = Math.sin(u) * rr * 0.92;
      const y = 0.34 - (rr / 2.15) ** 2 * 0.42 + (rand() - 0.5) * 0.3;
      gumpal(x, y, z, 0.28 + rand() * 0.22, -0.04 + (0.34 - Math.abs(y)) * 0.14);
    }
    gumpal(0, 0.55, 0, 0.5, 0.07);
  } else {
    // ramping: tingkat-tingkat mengecil ke atas
    const tingkat = 7;
    for (let tI = 0; tI < tingkat; tI++) {
      const t = tI / (tingkat - 1);
      const cy = -1.15 + t * 2.7;
      const rCincin = lerp(1.02, 0.3, t);
      const n = Math.max(3, Math.round(9 - t * 5));
      for (let i = 0; i < n; i++) {
        const u = (i / n) * Math.PI * 2 + tI * 0.7 + rand() * 0.4;
        gumpal(Math.cos(u) * rCincin * (0.75 + rand() * 0.35), cy + (rand() - 0.5) * 0.24,
          Math.sin(u) * rCincin * (0.75 + rand() * 0.35), 0.3 - t * 0.08 + rand() * 0.12, -0.045 + t * 0.1);
      }
      gumpal(0, cy + 0.12, 0, 0.36 - t * 0.1, -0.02 + t * 0.09);
    }
  }
  return gabung(bagian);
}

export function PohonBulat({
  position = [0, 0, 0],
  rotationY = 0,
  scale = 1,
  warnaDaun = '#55703c',
  time = 0,
  fase = 0,
  bentuk = 'rimbun',
}: PohonBulatProps) {
  const goyang = Math.sin(time * 0.65 + fase) * 0.011;
  const seed = 1000 + Math.floor(fase * 131) + (bentuk === 'payung' ? 17 : bentuk === 'ramping' ? 29 : 0);
  const tajukGeo = useMemo(() => geoTajuk(bentuk, warnaDaun, seed), [bentuk, warnaDaun, seed]);
  const tinggiBatang = bentuk === 'payung' ? 2.5 : bentuk === 'ramping' ? 1.7 : 2.0;
  const tajukY = bentuk === 'payung' ? 3.15 : bentuk === 'ramping' ? 3.1 : 3.35;

  // batang melengkung + cabang ke tajuk (tabung kurva, bertekstur kulit)
  const batangGeo = useMemo(() => {
    const rand = mulberry32(seed + 5);
    const geos: THREE.BufferGeometry[] = [];
    const buatCabang = (dari: Vec3, ke: Vec3, r0: number, r1: number, lengkung: number) => {
      const tengah: Vec3 = [
        (dari[0] + ke[0]) / 2 + (rand() - 0.5) * lengkung,
        (dari[1] + ke[1]) / 2,
        (dari[2] + ke[2]) / 2 + (rand() - 0.5) * lengkung,
      ];
      const kurva = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(...dari), new THREE.Vector3(...tengah), new THREE.Vector3(...ke));
      const geo = new THREE.TubeGeometry(kurva, 7, r0, 7, false);
      // runcingkan ujung cabang
      const pos = geo.getAttribute('position');
      const v = new THREE.Vector3();
      const a = new THREE.Vector3(...dari);
      const b = new THREE.Vector3(...ke);
      const sumbu = b.clone().sub(a);
      const len2 = sumbu.lengthSq();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const t = clamp01(v.clone().sub(a).dot(sumbu) / len2);
        const pusat = kurva.getPoint(t);
        const k = lerp(1, r1 / r0, t);
        pos.setXYZ(i, pusat.x + (v.x - pusat.x) * k, pusat.y + (v.y - pusat.y) * k, pusat.z + (v.z - pusat.z) * k);
      }
      geo.computeVertexNormals();
      geos.push(geo);
    };
    buatCabang([0, -0.12, 0], [0.14, tinggiBatang, 0.05], 0.24, 0.11, 0.22);
    const cabang = bentuk === 'payung' ? 5 : bentuk === 'ramping' ? 3 : 4;
    for (let i = 0; i < cabang; i++) {
      const u = (i / cabang) * Math.PI * 2 + rand() * 0.8;
      const jangkau = bentuk === 'payung' ? 1.55 : bentuk === 'ramping' ? 0.55 : 0.95;
      buatCabang(
        [0.1, tinggiBatang - 0.35 - rand() * 0.3, 0.03],
        [Math.cos(u) * jangkau, tajukY - 0.25 + rand() * 0.35, Math.sin(u) * jangkau],
        0.1, 0.035, 0.3,
      );
    }
    // akar banir kecil
    for (let i = 0; i < 4; i++) {
      const u = (i / 4) * Math.PI * 2 + 0.4;
      geos.push(gabung([kotak(0.09, 0.42, 0.34, '#ffffff',
        [Math.cos(u) * 0.24, 0.13, Math.sin(u) * 0.24], [0, -u, Math.cos(u) * 0.35])]));
    }
    return gabungMentah(geos);
  }, [seed, bentuk, tinggiBatang, tajukY]);

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh geometry={batangGeo} castShadow receiveShadow>
        <meshStandardMaterial map={texBatang([1.4, 2.2])} roughness={1} />
      </mesh>
      <group position={[0.14, tajukY, 0.05]} rotation={[0, 0, goyang]}>
        <mesh geometry={tajukGeo} material={matPadat()} castShadow />
      </group>
      {/* semak kaki pohon */}
      <mesh position={[0.55, 0.22, 0.3]} castShadow>
        <icosahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial color="#556f38" roughness={1} flatShading />
      </mesh>
      <mesh position={[-0.5, 0.18, -0.25]} castShadow>
        <icosahedronGeometry args={[0.34, 0]} />
        <meshStandardMaterial color="#637c40" roughness={1} flatShading />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Sawah: 12 petak tak beraturan dari grid titik bersama ter-jitter.
// Air keruh cokelat-hijau, lumpur basah di tepi, pematang trapesium
// bertekstur rumput-tanah, riak cincin, bercak alga/lumpur, orang-orangan.
// ---------------------------------------------------------------------------

type Titik = { x: number; z: number };

/** Grid titik sawah: kolom/baris beda lebar, titik dalam digeser acak tetap. */
const GRID_SAWAH: Titik[][] = (() => {
  const rand = mulberry32(20261222);
  const xs = [-9, -4.7, -0.5, 3.9, 9];
  const zs = [-7, -3.0, 1.7, 7];
  return zs.map((z, j) =>
    xs.map((x, i) => {
      const tepiX = i === 0 || i === xs.length - 1;
      const tepiZ = j === 0 || j === zs.length - 1;
      return {
        x: x + (tepiX ? 0 : (rand() - 0.5) * 1.15),
        z: z + (tepiZ ? 0 : (rand() - 0.5) * 1.0),
      };
    }),
  );
})();

type PetakSawah = { sudut: [Titik, Titik, Titik, Titik]; pusat: Titik; kolom: number; baris: number };

const PETAK_SAWAH: PetakSawah[] = (() => {
  const daftar: PetakSawah[] = [];
  for (let j = 0; j < GRID_SAWAH.length - 1; j++) {
    for (let i = 0; i < GRID_SAWAH[j].length - 1; i++) {
      const sudut: [Titik, Titik, Titik, Titik] = [
        GRID_SAWAH[j][i], GRID_SAWAH[j][i + 1], GRID_SAWAH[j + 1][i + 1], GRID_SAWAH[j + 1][i],
      ];
      daftar.push({
        sudut,
        pusat: {
          x: sudut.reduce((s, t) => s + t.x, 0) / 4,
          z: sudut.reduce((s, t) => s + t.z, 0) / 4,
        },
        kolom: i,
        baris: j,
      });
    }
  }
  return daftar;
})();

/** Fase per petak untuk mode campuran (petak beda umur, seperti desa asli). */
const FASE_CAMPURAN: Array<Exclude<FasePadi, 'campuran'>> = [
  'hijau', 'muda', 'hijau', 'kuning',
  'muda', 'hijau', 'kuning', 'hijau',
  'kuning', 'hijau', 'muda', 'kuning',
];

function fasePetak(fase: FasePadi, petak: PetakSawah): Exclude<FasePadi, 'campuran'> {
  return fase === 'campuran' ? FASE_CAMPURAN[petak.baris * 4 + petak.kolom] : fase;
}

/** Titik di dalam petak lewat interpolasi bilinear (u,v ∈ 0..1). */
function titikPetak(petak: PetakSawah, u: number, v: number): Titik {
  const [a, b, c, d] = petak.sudut;
  return {
    x: lerp(lerp(a.x, b.x, u), lerp(d.x, c.x, u), v),
    z: lerp(lerp(a.z, b.z, u), lerp(d.z, c.z, u), v),
  };
}

/** Poligon datar (air/lumpur) dari 4 sudut, menyusut ke pusat sebesar `susut`. */
function geoPoligon(petak: PetakSawah, y: number, susut: number): THREE.BufferGeometry {
  const pts = petak.sudut.map((t) => ({
    x: lerp(petak.pusat.x, t.x, susut),
    z: lerp(petak.pusat.z, t.z, susut),
  }));
  const posisi: number[] = [];
  const uv: number[] = [];
  const idx = [0, 2, 1, 0, 3, 2];
  for (const i of idx) {
    posisi.push(pts[i].x, y, pts[i].z);
    uv.push(pts[i].x / 3.2, pts[i].z / 3.2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posisi, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(
    new Array(18).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return geo;
}

/**
 * Pematang: punggungan trapesium sepanjang segmen, subdivisi dengan tinggi
 * & lebar tak rata, puncak rumput, lereng lumpur berumput tipis.
 */
function geoPematang(a: Titik, b: Titik, rand: () => number): THREE.BufferGeometry {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz);
  const nx = -dz / len;
  const nz = dx / len;
  const seg = Math.max(3, Math.round(len / 1.1));
  // profil melintang: [offset tegak lurus, y, warna]
  const profil: Array<[number, number, string]> = [
    [-0.42, 0.04, '#9a8258'],
    [-0.3, 0.24, '#b3a468'],
    [-0.17, SAWAH.pematangY, '#c2cf8e'],
    [0.17, SAWAH.pematangY, '#c9d696'],
    [0.3, 0.24, '#b3a468'],
    [0.42, 0.04, '#9a8258'],
  ];
  const baris: Array<Array<{ x: number; y: number; z: number; c: THREE.Color }>> = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const goyang = i === 0 || i === seg ? 0 : (rand() - 0.5) * 0.14;
    const tinggiK = 1 + (i === 0 || i === seg ? 0 : (rand() - 0.5) * 0.16);
    const lebarK = 1 + (rand() - 0.5) * 0.22;
    baris.push(profil.map(([off, y, warna]) => ({
      x: a.x + dx * t + nx * (off * lebarK + goyang),
      y: y * tinggiK,
      z: a.z + dz * t + nz * (off * lebarK + goyang),
      c: new THREE.Color(warna).offsetHSL(0, 0, (rand() - 0.5) * 0.03),
    })));
  }
  const posisi: number[] = [];
  const warna: number[] = [];
  const uv: number[] = [];
  const dorong = (p: { x: number; y: number; z: number; c: THREE.Color }, u: number, v: number) => {
    posisi.push(p.x, p.y, p.z);
    warna.push(p.c.r, p.c.g, p.c.b);
    uv.push(u, v);
  };
  for (let i = 0; i < seg; i++) {
    for (let k = 0; k < profil.length - 1; k++) {
      const p00 = baris[i][k];
      const p01 = baris[i][k + 1];
      const p10 = baris[i + 1][k];
      const p11 = baris[i + 1][k + 1];
      const u0 = (i / seg) * len / 1.6;
      const u1 = ((i + 1) / seg) * len / 1.6;
      dorong(p00, u0, k * 0.22); dorong(p11, u1, (k + 1) * 0.22); dorong(p10, u1, k * 0.22);
      dorong(p00, u0, k * 0.22); dorong(p01, u0, (k + 1) * 0.22); dorong(p11, u1, (k + 1) * 0.22);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posisi, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(warna, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/** Orang-orangan sawah: tiang bambu silang, kemeja lusuh, caping, jerami. */
function OrangOrangan({ position, rotationY = 0 }: { position: Vec3; rotationY?: number }) {
  const bagian = useMemo<Bagian[]>(() => {
    const b: Bagian[] = [
      silinder(0.035, 0.045, 1.85, 7, '#a98a52', [0, 0.92, 0]),
      silinder(0.028, 0.028, 1.25, 6, '#b89a5c', [0, 1.42, 0], [0, 0, Math.PI / 2 - 0.08]),
      // kemeja lusuh: badan + lengan menjuntai
      kotak(0.52, 0.68, 0.2, '#7d8a94', [0, 1.18, 0], [0.04, 0, 0.03]),
      kotak(0.44, 0.5, 0.16, '#8b98a0', [0, 1.24, 0.03]),
      kotak(0.62, 0.17, 0.15, '#74828c', [-0.48, 1.4, 0], [0, 0, 0.22]),
      kotak(0.62, 0.17, 0.15, '#7d8a94', [0.48, 1.47, 0], [0, 0, -0.14]),
      // jerami keluar dari lengan & leher
      bola(0.11, '#c9b078', [-0.8, 1.32, 0], [1.3, 0.7, 0.8], 7),
      bola(0.11, '#bfa66a', [0.8, 1.52, 0], [1.3, 0.7, 0.8], 7),
      bola(0.13, '#c9b078', [0, 1.56, 0], [1, 0.8, 1], 7),
      // kepala karung + caping
      bola(0.17, '#cbb894', [0, 1.72, 0], [0.92, 1.05, 0.92], 9),
      { geo: new THREE.ConeGeometry(0.42, 0.2, 11), warna: '#c2a468', pos: [0.02, 1.88, 0], rot: [0.1, 0, 0.14] },
      // celana lusuh menggantung
      kotak(0.2, 0.55, 0.15, '#6d6250', [-0.14, 0.62, 0], [0, 0, 0.06]),
      kotak(0.2, 0.5, 0.15, '#776a56', [0.15, 0.65, 0], [0, 0, -0.05]),
    ];
    return b;
  }, []);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Gabungan bagian={bagian} material={matPadat()} castShadow />
    </group>
  );
}

function Sawah({ time, fase }: { time: number; fase: FasePadi }) {
  const matAir = useMemo(
    () => new THREE.MeshStandardMaterial({
      map: texAirKeruh([1, 1]), color: '#e8e4ca', roughness: 0.16, metalness: 0.05,
    }), []);
  const matLumpur = useMemo(
    () => new THREE.MeshStandardMaterial({
      map: texTanah([1, 1], 'lumpur-basah', '#6d5638'), color: '#b09a76', roughness: 0.55,
    }), []);
  const matPematang = useMemo(
    () => new THREE.MeshStandardMaterial({
      map: texRumputTanah([1, 1]), vertexColors: true, roughness: 1,
    }), []);

  const geoAirPetak = useMemo(() => PETAK_SAWAH.map((p) => geoPoligon(p, SAWAH.airY, 0.945)), []);
  const geoLumpurPetak = useMemo(() => PETAK_SAWAH.map((p) => geoPoligon(p, 0.185, 1.0)), []);
  const geoPematangSemua = useMemo(() => {
    const rand = mulberry32(777);
    const geos: THREE.BufferGeometry[] = [];
    // tepi horizontal (baris grid) & vertikal (kolom grid), tiap segmen unik
    for (let j = 0; j < GRID_SAWAH.length; j++) {
      for (let i = 0; i < GRID_SAWAH[j].length - 1; i++) {
        geos.push(geoPematang(GRID_SAWAH[j][i], GRID_SAWAH[j][i + 1], rand));
      }
    }
    for (let i = 0; i < GRID_SAWAH[0].length; i++) {
      for (let j = 0; j < GRID_SAWAH.length - 1; j++) {
        geos.push(geoPematang(GRID_SAWAH[j][i], GRID_SAWAH[j + 1][i], rand));
      }
    }
    return gabungMentah(geos);
  }, []);

  // Padi instanced per fase (tiga draw call maksimum)
  const padiPerFase = useMemo(() => {
    const hasil: Record<Exclude<FasePadi, 'campuran'>, InstanceData[]> = { muda: [], hijau: [], kuning: [] };
    const rand = mulberry32(13579);
    const jarak = { muda: 0.58, hijau: 0.52, kuning: 0.6 } as const;
    const skalaDasar = { muda: 0.92, hijau: 0.98, kuning: 1.02 } as const;
    const tint = {
      muda: ['#ffffff', '#eef3d8', '#e2ecc4'],
      hijau: ['#ffffff', '#e8f0d4', '#d8e6bc', '#f2f4e0'],
      kuning: ['#ffffff', '#f6ecd0', '#eee0b4'],
    } as const;
    for (const petak of PETAK_SAWAH) {
      const f = fasePetak(fase, petak);
      const lebarPetak = Math.hypot(petak.sudut[1].x - petak.sudut[0].x, petak.sudut[1].z - petak.sudut[0].z);
      const dalamPetak = Math.hypot(petak.sudut[3].x - petak.sudut[0].x, petak.sudut[3].z - petak.sudut[0].z);
      const nx = Math.max(3, Math.round(lebarPetak / jarak[f]));
      const nz = Math.max(3, Math.round(dalamPetak / jarak[f]));
      // petak tengah-selatan lebih jarang: ruang bebek terlihat (temuan 3)
      const jarang = petak.kolom === 1 && petak.baris === 2 ? 0.42 : petak.kolom === 2 && petak.baris === 1 ? 0.3 : 0.08;
      for (let ix = 0; ix < nx; ix++) {
        for (let iz = 0; iz < nz; iz++) {
          if (rand() < jarang) continue;
          const u = 0.07 + (ix / Math.max(1, nx - 1)) * 0.86 + (rand() - 0.5) * 0.035;
          const v = 0.08 + (iz / Math.max(1, nz - 1)) * 0.84 + (rand() - 0.5) * 0.035;
          const t = titikPetak(petak, u, v);
          const s = skalaDasar[f] * (0.86 + rand() * 0.32);
          hasil[f].push({
            position: [t.x, SAWAH.airY - 0.05, t.z],
            rotation: [(rand() - 0.5) * 0.07, rand() * Math.PI * 2, (rand() - 0.5) * 0.07],
            scale: [s, s * (0.9 + rand() * 0.28), s],
            color: tint[f][Math.floor(rand() * tint[f].length)],
          });
        }
      }
    }
    return hasil;
  }, [fase]);

  // Riak cincin + kilau garis di permukaan air
  const riak = useMemo<InstanceData[]>(() => {
    const rand = mulberry32(2468);
    const items: InstanceData[] = [];
    for (const petak of PETAK_SAWAH) {
      for (let i = 0; i < 9; i++) {
        const t = titikPetak(petak, 0.12 + rand() * 0.76, 0.12 + rand() * 0.76);
        items.push({
          position: [t.x, SAWAH.airY + 0.012, t.z],
          rotation: [-Math.PI / 2, 0, 0],
          scale: [0.7 + rand() * 1.7, 0.7 + rand() * 1.7, 1],
        });
      }
    }
    return items;
  }, []);
  const geoRiak = useMemo(() => new THREE.RingGeometry(0.1, 0.125, 18), []);
  const matRiak = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#e8e4c4', transparent: true, opacity: 0.34, depthWrite: false }), []);
  matRiak.opacity = 0.26 + Math.sin(time * 1.7) * 0.1;

  const kilau = useMemo<InstanceData[]>(() => {
    const rand = mulberry32(8642);
    const items: InstanceData[] = [];
    for (const petak of PETAK_SAWAH) {
      for (let i = 0; i < 7; i++) {
        const t = titikPetak(petak, 0.1 + rand() * 0.8, 0.1 + rand() * 0.8);
        items.push({
          position: [t.x, SAWAH.airY + 0.014, t.z],
          rotation: [-Math.PI / 2, 0, (rand() - 0.5) * 0.5],
          scale: [0.6 + rand() * 1.5, 1, 1],
        });
      }
    }
    return items;
  }, []);
  const geoKilau = useMemo(() => new THREE.PlaneGeometry(0.55, 0.045), []);
  const matKilau = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#f2eed2', transparent: true, opacity: 0.2, depthWrite: false }), []);
  matKilau.opacity = 0.15 + Math.sin(time * 2.3 + 1) * 0.07;

  // Bercak alga & lumpur pekat mengambang
  const bercakAir = useMemo<InstanceData[]>(() => {
    const rand = mulberry32(11223);
    const warna = ['#5a6b3c', '#66743e', '#5e4c30', '#4e5c34', '#6d5c38'];
    const items: InstanceData[] = [];
    for (const petak of PETAK_SAWAH) {
      for (let i = 0; i < 8; i++) {
        const t = titikPetak(petak, 0.08 + rand() * 0.84, 0.08 + rand() * 0.84);
        const s = 0.35 + rand() * 0.85;
        items.push({
          position: [t.x, SAWAH.airY + 0.006, t.z],
          rotation: [-Math.PI / 2, 0, rand() * Math.PI * 2],
          scale: [s, s * (0.55 + rand() * 0.5), 1],
          color: warna[Math.floor(rand() * warna.length)],
        });
      }
    }
    return items;
  }, []);
  const geoBercak = useMemo(() => {
    const geo = new THREE.CircleGeometry(0.5, 11);
    const pos = geo.getAttribute('position');
    const rand = mulberry32(17);
    for (let i = 1; i < pos.count; i++) {
      const k = 0.72 + rand() * 0.5;
      pos.setXY(i, pos.getX(i) * k, pos.getY(i) * k);
    }
    return geo;
  }, []);
  const matBercak = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, roughness: 0.7, depthWrite: false }), []);

  // Batu & rumpun alang di pematang, tiang tali pengusir burung (petak kuning)
  const detailPematang = useMemo<Bagian[]>(() => {
    const rand = mulberry32(60606);
    const b: Bagian[] = [];
    for (let i = 0; i < 26; i++) {
      const petak = PETAK_SAWAH[Math.floor(rand() * PETAK_SAWAH.length)];
      const sudut = petak.sudut[Math.floor(rand() * 4)];
      b.push({
        geo: new THREE.DodecahedronGeometry(0.11 + rand() * 0.1, 0),
        warna: ['#9a8d76', '#8a7c64', '#a89a80'][Math.floor(rand() * 3)],
        pos: [sudut.x + (rand() - 0.5) * 0.5, SAWAH.pematangY + 0.02, sudut.z + (rand() - 0.5) * 0.5],
        rot: [rand() * 3, rand() * 3, rand() * 3],
        skala: [1, 0.62, 1],
      });
    }
    return b;
  }, []);

  const taliBurung = useMemo<Bagian[]>(() => {
    // hanya petak kuning: tiang bambu + tali + kepingan plastik berkibar
    const b: Bagian[] = [];
    const rand = mulberry32(909);
    for (const petak of PETAK_SAWAH) {
      if (fasePetak(fase, petak) !== 'kuning') continue;
      const a = titikPetak(petak, 0.08, 0.5);
      const c = titikPetak(petak, 0.92, 0.5);
      for (const t of [a, c]) {
        b.push(silinder(0.022, 0.03, 1.5, 6, '#b89a5c', [t.x, 0.85, t.z], [(rand() - 0.5) * 0.08, 0, (rand() - 0.5) * 0.08]));
      }
      const len = Math.hypot(c.x - a.x, c.z - a.z);
      const sudut = Math.atan2(c.z - a.z, c.x - a.x);
      b.push({
        geo: new THREE.CylinderGeometry(0.006, 0.006, len, 4),
        warna: '#4a4238',
        pos: [(a.x + c.x) / 2, 1.52, (a.z + c.z) / 2],
        rot: [0, -sudut, Math.PI / 2],
      });
      for (let i = 1; i < 9; i++) {
        const t = i / 9;
        b.push(kotak(0.05, 0.22, 0.012,
          ['#d8d2c2', '#b8c4c8', '#d8c8a8'][i % 3],
          [lerp(a.x, c.x, t), 1.4, lerp(a.z, c.z, t)],
          [(rand() - 0.5) * 0.7, rand() * 3, (rand() - 0.5) * 0.5]));
      }
    }
    return b;
  }, [fase]);

  return (
    <group>
      {/* alas lumpur sawah */}
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <boxGeometry args={[19.1, 0.16, 15.1]} />
        <meshStandardMaterial map={texTanah([6, 5], 'lumpur-basah', '#6d5638')} color="#a08a68" roughness={0.8} />
      </mesh>
      {geoLumpurPetak.map((geo, i) => (
        <mesh key={`l${i}`} geometry={geo} material={matLumpur} receiveShadow />
      ))}
      {geoAirPetak.map((geo, i) => (
        <mesh key={`a${i}`} geometry={geo} material={matAir} receiveShadow />
      ))}
      <mesh geometry={geoPematangSemua} material={matPematang} castShadow receiveShadow />
      <Instanced geometry={geoBercak} material={matBercak} items={bercakAir} />
      <group position={[Math.sin(time * 0.55) * 0.12, 0, Math.cos(time * 0.4) * 0.05]}>
        <Instanced geometry={geoRiak} material={matRiak} items={riak} />
        <Instanced geometry={geoKilau} material={matKilau} items={kilau} />
      </group>
      {(Object.keys(padiPerFase) as Array<Exclude<FasePadi, 'campuran'>>).map((f) => (
        <Instanced
          key={f}
          geometry={geoRumpunPadi(f)}
          material={matDaun()}
          items={padiPerFase[f]}
          castShadow={false}
        />
      ))}
      <Gabungan bagian={detailPematang} material={matPadat()} castShadow receiveShadow />
      {taliBurung.length > 0 && <Gabungan bagian={taliBurung} material={matPadat()} castShadow />}
      <OrangOrangan position={[-7.1, SAWAH.airY - 0.04, -5.2]} rotationY={0.5} />
      {/* saluran masuk air: pipa bambu dari parit timur ke petak */}
      <group position={[9.35, 0, -1.2]} rotation={[0, 0.25, 0]}>
        <mesh position={[0, 0.42, 0]} rotation={[0, 0, Math.PI / 2 - 0.16]} castShadow>
          <cylinderGeometry args={[0.09, 0.1, 1.5, 8]} />
          <meshStandardMaterial map={texBambu([1, 1.6])} roughness={0.95} />
        </mesh>
        <mesh position={[-0.72, 0.28, 0]} rotation={[0, 0, 0.35]}>
          <planeGeometry args={[0.13, 0.42]} />
          <meshStandardMaterial color="#b8bc9c" transparent opacity={0.55} roughness={0.2} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        <mesh position={[-0.85, SAWAH.airY + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.16, 0.21, 18]} />
          <meshBasicMaterial color="#e8e4c4" transparent opacity={0.4} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Pagar bambu: tiang beruas tak sama tinggi, rel ganda, ikatan tali ijuk
// di tiap persilangan, penyangga miring di ujung, gerbang halaman.
// Tinggi ±1,05 ≈ sepinggang-dada karakter (temuan QC 2).
// ---------------------------------------------------------------------------

type Segmen = [number, number, number, number];

const PAGAR_SEGMEN: Segmen[] = [
  [-12.1, -8, -12.1, -1],
  [-12.1, 1.2, -12.1, 6.6],
  [-19.3, -8, -12.1, -8],
  [-24, 9.45, -13, 9.45],
  [-8, 9.45, 2, 9.45],
  [6, 9.45, 18, 9.45],
  [9.7, -7, 9.7, -2],
  [9.7, 2, 9.7, 6.5],
];

function PagarBambu() {
  const geoTiang = useMemo(() => new THREE.CylinderGeometry(0.042, 0.055, 1.08, 7), []);
  const matTiang = useMemo(
    () => new THREE.MeshStandardMaterial({ map: texBambu([1, 1.3]), roughness: 0.95 }), []);
  const geoIkatan = useMemo(() => new THREE.BoxGeometry(0.13, 0.09, 0.13), []);
  const matIkatan = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#5d4a30', roughness: 1 }), []);

  const { tiang, ikatan, rel } = useMemo(() => {
    const rand = mulberry32(4242);
    const warna = ['#e6d2a0', '#d8c08a', '#efe0b4', '#cdb47c'];
    const tiangItems: InstanceData[] = [];
    const ikatanItems: InstanceData[] = [];
    const relBagian: Bagian[] = [];
    for (const [x1, z1, x2, z2] of PAGAR_SEGMEN) {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const panjang = Math.hypot(dx, dz);
      const jumlah = Math.max(2, Math.round(panjang / 0.62));
      const sudut = Math.atan2(dz, dx);
      for (let i = 0; i <= jumlah; i++) {
        const t = i / jumlah;
        const x = x1 + dx * t;
        const z = z1 + dz * t;
        tiangItems.push({
          position: [x, 0.52, z],
          rotation: [(rand() - 0.5) * 0.055, rand() * 3, (rand() - 0.5) * 0.055],
          scale: [1, 0.9 + rand() * 0.2, 1],
          color: warna[Math.floor(rand() * warna.length)],
        });
        for (const y of [0.56, 0.9]) {
          ikatanItems.push({
            position: [x, y, z],
            rotation: [0, -sudut + (rand() - 0.5) * 0.3, 0],
            scale: 0.9 + rand() * 0.25,
          });
        }
      }
      // rel bambu dua tingkat, sedikit bergelombang (3 potong per segmen)
      for (const y of [0.56, 0.9]) {
        const potong = 3;
        for (let p = 0; p < potong; p++) {
          const t0 = p / potong;
          const t1 = (p + 1) / potong;
          const mx = lerp(x1, x2, (t0 + t1) / 2);
          const mz = lerp(z1, z2, (t0 + t1) / 2);
          relBagian.push({
            geo: new THREE.CylinderGeometry(0.034, 0.034, (panjang / potong) * 1.02, 7),
            warna: p % 2 ? '#c8ab6e' : '#d4ba80',
            pos: [mx, y + (rand() - 0.5) * 0.025, mz],
            rot: [(rand() - 0.5) * 0.02, -sudut, Math.PI / 2],
          });
        }
      }
      // penyangga miring di kedua ujung segmen
      for (const t of [0.02, 0.98]) {
        const x = lerp(x1, x2, t);
        const z = lerp(z1, z2, t);
        const nx = -dz / panjang;
        const nz = dx / panjang;
        relBagian.push(silinder(0.032, 0.04, 1.25, 6, '#b89a5c',
          [x + nx * 0.3, 0.48, z + nz * 0.3],
          [nz * 0.52, 0, -nx * 0.52]));
      }
    }
    return { tiang: tiangItems, ikatan: ikatanItems, rel: relBagian };
  }, []);

  // Gerbang halaman: tiang lebih tinggi + palang atas + daun gerbang terbuka
  const gerbang = useMemo<Bagian[]>(() => {
    const b: Bagian[] = [];
    for (const gz of [-1, 1.2]) {
      b.push(silinder(0.07, 0.085, 1.65, 8, '#b89a5c', [-12.1, 0.82, gz]));
      b.push(bola(0.09, '#8a6f42', [-12.1, 1.68, gz], undefined, 8));
    }
    b.push(silinder(0.04, 0.04, 2.5, 7, '#c8ab6e', [-12.1, 1.52, 0.1], [Math.PI / 2, 0, 0]));
    // daun gerbang bilah, terbuka miring ke dalam halaman
    const rand = mulberry32(12);
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      b.push(silinder(0.028, 0.032, 0.98, 6, i % 2 ? '#cbb078' : '#bda468',
        [-12.1 - Math.sin(0.85) * t * 1.05, 0.55, -1 + Math.cos(0.85) * t * 1.05],
        [(rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.04]));
    }
    for (const y of [0.32, 0.82]) {
      b.push({
        geo: new THREE.CylinderGeometry(0.026, 0.026, 1.1, 6),
        warna: '#a98a52',
        pos: [-12.1 - Math.sin(0.85) * 0.52, y, -1 + Math.cos(0.85) * 0.52],
        rot: [0, -(Math.PI / 2 - 0.85), Math.PI / 2],
      });
    }
    return b;
  }, []);

  return (
    <group>
      <Instanced geometry={geoTiang} material={matTiang} items={tiang} castShadow />
      <Instanced geometry={geoIkatan} material={matIkatan} items={ikatan} />
      <Gabungan bagian={rel} material={matPadat()} castShadow />
      <Gabungan bagian={gerbang} material={matPadat()} castShadow />
    </group>
  );
}

// ---------------------------------------------------------------------------
// Tanah, jalan, parit, ladang jauh — warna kering natural
// ---------------------------------------------------------------------------

function JalanDanTanah({ fase }: { fase: FasePadi }) {
  const kerikilGeo = useMemo(() => new THREE.DodecahedronGeometry(0.09, 0), []);
  const kerikilMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }), []);
  const kerikil = useMemo<InstanceData[]>(() => {
    const rand = mulberry32(99);
    const warna = ['#a2937a', '#877a62', '#b3a488', '#7d6f58'];
    return Array.from({ length: 170 }, () => ({
      position: [-26 + rand() * 52, 0.075, JALAN_Z + (rand() - 0.5) * 2.1] as Vec3,
      rotation: [rand() * 3, rand() * 3, rand() * 3] as Vec3,
      scale: [0.55 + rand() * 0.9, 0.3 + rand() * 0.35, 0.55 + rand() * 0.9] as Vec3,
      color: warna[Math.floor(rand() * warna.length)],
    }));
  }, []);
  // bayangan kontak kerikil/batu (temuan 5/20: batu tidak melayang)
  const kontakGeo = useMemo(() => new THREE.CircleGeometry(0.14, 10), []);
  const kontakMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#3d3222', transparent: true, opacity: 0.32, depthWrite: false }), []);
  const kontak = useMemo<InstanceData[]>(
    () => kerikil.map((k) => ({
      position: [k.position[0] + 0.03, 0.082, k.position[2] + 0.02] as Vec3,
      rotation: [-Math.PI / 2, 0, 0] as Vec3,
      scale: [1.15, 0.8, 1] as Vec3,
    })), [kerikil]);

  // Ladang jauh tak beraturan: petak miring beda musim, warna kusam kering.
  const ladangJauh = useMemo(() => {
    const rand = mulberry32(3131);
    const paletSiang = ['#c4ca96', '#b2bc84', '#d2d2a4', '#ddd0a0', '#c9c294', '#a8b47c', '#e2d2a2'];
    const petak: Array<{ p: Vec3; w: number; d: number; c: string; rot: number; air: boolean }> = [];
    let n = 0;
    const tambah = (cx: number, cz: number, w: number, d: number) => {
      const air = n % 5 === 3; // sebagian petak berair keruh
      petak.push({
        p: [cx + (rand() - 0.5) * 1.2, 0.012 + (n % 3) * 0.006, cz + (rand() - 0.5) * 0.8],
        w: w * (0.88 + rand() * 0.24),
        d: d * (0.88 + rand() * 0.24),
        c: air ? '#e8e4ca' : paletSiang[n % paletSiang.length],
        rot: (rand() - 0.5) * 0.07,
        air,
      });
      n++;
    };
    for (let x = -26; x <= 27; x += 8.4) {
      tambah(x, -11.4, 8.0, 5.6);
      tambah(x + 2.4, -17.4, 8.0, 5.6);
    }
    for (let z = -4.5; z <= 4; z += 5.8) {
      tambah(17.2, z, 9.4, 5.3);
      tambah(27.6, z + 1.6, 9.4, 5.3);
    }
    for (let z = -5; z <= 3; z += 6.2) tambah(-24.8, z, 8.4, 5.8);
    for (let x = -20; x <= 26; x += 9.0) tambah(x, 15.0, 8.6, 6.8);
    void fase;
    return petak;
  }, [fase]);

  return (
    <group>
      {/* tanah dasar rumput kering */}
      <mesh position={[0, -0.05, -10]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[190, 130]} />
        <meshStandardMaterial map={texRumputTanah([26, 18])} color="#d6d8b4" roughness={1} />
      </mesh>
      {ladangJauh.map((l, i) => (
        <mesh key={i} position={l.p} rotation={[-Math.PI / 2, 0, l.rot]} receiveShadow>
          <planeGeometry args={[l.w, l.d]} />
          {l.air ? (
            <meshStandardMaterial map={texAirKeruh([2.4, 1.7])} color="#e8e4ca" roughness={0.22} />
          ) : (
            <meshStandardMaterial map={texRumputTanah([2.2, 1.6])} color={l.c} roughness={1} />
          )}
        </mesh>
      ))}

      {/* halaman rumah: tanah padat + bercak rumput */}
      <mesh position={[-15.8, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[7.6, 16.6]} />
        <meshStandardMaterial map={texTanah([3.4, 7])} color="#e0c9a2" roughness={1} />
      </mesh>
      <mesh position={[-10.55, 0.045, 0.1]} rotation={[-Math.PI / 2, 0, 0.04]} receiveShadow>
        <planeGeometry args={[3.4, 1.35]} />
        <meshStandardMaterial map={texTanah([1.8, 0.8])} color="#d8bc90" roughness={1} />
      </mesh>
      <mesh position={[-13.6, 0.045, 6.9]} rotation={[-Math.PI / 2, 0, 0.5]} receiveShadow>
        <planeGeometry args={[3.6, 1.05]} />
        <meshStandardMaterial map={texTanah([1.8, 0.7])} color="#d8bc90" roughness={1} />
      </mesh>
      {/* batu pijakan setapak */}
      {[-11.6, -10.9, -10.2, -9.6].map((x, i) => (
        <mesh key={x} position={[x, 0.06, 0.1 + (i % 2 ? 0.16 : -0.14)]} receiveShadow castShadow>
          <cylinderGeometry args={[0.3, 0.38, 0.09, 8]} />
          <meshStandardMaterial map={texBatu([0.8, 0.4])} roughness={1} />
        </mesh>
      ))}

      {/* jalan tanah: badan, bekas roda, genangan keruh, kerikil */}
      <mesh position={[0, 0.035, JALAN_Z]} receiveShadow>
        <boxGeometry args={[56, 0.07, 2.35]} />
        <meshStandardMaterial map={texTanah([20, 1])} color="#d8bc90" roughness={1} />
      </mesh>
      {[-0.55, 0.55].map((dz) => (
        <mesh key={dz} position={[0, 0.074, JALAN_Z + dz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[56, 0.36]} />
          <meshStandardMaterial map={texTanah([20, 0.4], 'tanah-becek', '#7d6440')} color="#7d6440" roughness={0.9} transparent opacity={0.75} />
        </mesh>
      ))}
      {[[-6.5, 8.35, 1.15], [4.8, 7.7, 0.85], [13.5, 8.3, 1.3]].map(([x, z, s], i) => (
        <mesh key={i} position={[x, 0.078, z]} rotation={[-Math.PI / 2, 0, i * 0.7]} scale={[s, s * 0.55, 1]} receiveShadow>
          <circleGeometry args={[0.62, 14]} />
          <meshStandardMaterial map={texAirKeruh([0.8, 0.8])} color="#dedabe" roughness={0.14} />
        </mesh>
      ))}
      <Instanced geometry={kontakGeo} material={kontakMat} items={kontak} />
      <Instanced geometry={kerikilGeo} material={kerikilMat} items={kerikil} castShadow />

      {/* parit irigasi timur: air keruh mengalir, tebing rumput, jembatan papan */}
      <mesh position={[10.6, 0.045, -0.6]} receiveShadow>
        <boxGeometry args={[0.72, 0.07, 15]} />
        <meshStandardMaterial map={texAirKeruh([0.5, 6])} color="#e8e4ca" roughness={0.16} />
      </mesh>
      <mesh position={[10.6, 0.045, 11.1]} receiveShadow>
        <boxGeometry args={[0.72, 0.07, 3.6]} />
        <meshStandardMaterial map={texAirKeruh([0.5, 1.6])} color="#e8e4ca" roughness={0.16} />
      </mesh>
      {[10.12, 11.08].map((x) => (
        <mesh key={x} position={[x, 0.1, -0.6]} receiveShadow castShadow>
          <boxGeometry args={[0.26, 0.2, 15]} />
          <meshStandardMaterial map={texRumputTanah([0.4, 7])} color="#ccd2a2" roughness={1} />
        </mesh>
      ))}
      {[7.32, 7.78, 8.24, 8.7].map((z, i) => (
        <mesh key={z} position={[10.6, 0.14 + (i % 2) * 0.012, z]} rotation={[0, (i - 1.5) * 0.02, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.75, 0.07, 0.42]} />
          <meshStandardMaterial map={texPapan([0.9, 0.35])} color="#8f6f46" roughness={1} />
        </mesh>
      ))}
      {/* tiang + tali pegangan jembatan */}
      {[9.85, 11.35].map((x) => (
        <group key={x}>
          {[7.3, 8.72].map((z) => (
            <mesh key={z} position={[x, 0.55, z]} castShadow>
              <cylinderGeometry args={[0.04, 0.05, 0.95, 7]} />
              <meshStandardMaterial map={texBambu([1, 1.2])} roughness={0.95} />
            </mesh>
          ))}
          <mesh position={[x, 1.0, 8.01]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.032, 0.032, 1.5, 7]} />
            <meshStandardMaterial map={texBambu([1, 1.6])} roughness={0.95} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Rumput liar & semak berlapis (bukan bola polos)
// ---------------------------------------------------------------------------

function RumputDanSemak() {
  const rumput = useMemo<InstanceData[]>(() => {
    const rand = mulberry32(31337);
    const warna = ['#ffffff', '#eef0d8', '#e2e8c4', '#f4ecd2'];
    const items: InstanceData[] = [];
    const tambah = (x: number, y: number, z: number, besar = 1) => {
      const s = (0.75 + rand() * 0.7) * besar;
      items.push({
        position: [x, y, z],
        rotation: [(rand() - 0.5) * 0.12, rand() * Math.PI * 2, (rand() - 0.5) * 0.12],
        scale: [s, s * (0.75 + rand() * 0.55), s],
        color: warna[Math.floor(rand() * warna.length)],
      });
    };
    // di atas pematang mengikuti garis grid sawah (temuan 12: jangan raksasa)
    for (let j = 0; j < GRID_SAWAH.length; j++) {
      for (let i = 0; i < GRID_SAWAH[j].length - 1; i++) {
        const a = GRID_SAWAH[j][i];
        const b = GRID_SAWAH[j][i + 1];
        const n = Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 0.85);
        for (let k = 0; k <= n; k++) {
          if (rand() < 0.3) continue;
          const t = k / n;
          tambah(lerp(a.x, b.x, t) + (rand() - 0.5) * 0.22, SAWAH.pematangY - 0.02,
            lerp(a.z, b.z, t) + (rand() - 0.5) * 0.22, 0.8);
        }
      }
    }
    for (let i = 0; i < GRID_SAWAH[0].length; i++) {
      for (let j = 0; j < GRID_SAWAH.length - 1; j++) {
        const a = GRID_SAWAH[j][i];
        const b = GRID_SAWAH[j + 1][i];
        const n = Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 0.85);
        for (let k = 0; k <= n; k++) {
          if (rand() < 0.34) continue;
          const t = k / n;
          tambah(lerp(a.x, b.x, t) + (rand() - 0.5) * 0.22, SAWAH.pematangY - 0.02,
            lerp(a.z, b.z, t) + (rand() - 0.5) * 0.22, 0.8);
        }
      }
    }
    // tepi jalan, halaman, tepi parit
    for (let x = -25; x <= 25; x += 1.35) {
      tambah(x + (rand() - 0.5), 0.03, 6.55 + (rand() - 0.5) * 0.3);
      tambah(x + (rand() - 0.5), 0.03, 9.6 + (rand() - 0.5) * 0.3);
    }
    for (let i = 0; i < 34; i++) tambah(-19 + rand() * 6.6, 0.04, -7.8 + rand() * 15.2);
    for (let z = -7; z <= 6.5; z += 1.1) tambah(11.35 + (rand() - 0.5) * 0.2, 0.16, z);
    return items;
  }, []);

  // semak: gumpalan daun kecil berlapis (geometri sama seperti tajuk mini)
  const semakGeo = useMemo(() => {
    const rand = mulberry32(2024);
    const bagian: Bagian[] = [];
    for (let i = 0; i < 14; i++) {
      const u = rand() * Math.PI * 2;
      const rr = rand() * 0.36;
      bagian.push({
        geo: new THREE.IcosahedronGeometry(0.21 + rand() * 0.15, 0),
        pos: [Math.cos(u) * rr, 0.26 + rand() * 0.22, Math.sin(u) * rr],
        rot: [rand() * 3, rand() * 3, rand() * 3],
        skala: [1, 0.8, 1],
        warna: ['#556f38', '#637c40', '#4c6634', '#71864a'][Math.floor(rand() * 4)],
      });
    }
    return gabung(bagian);
  }, []);
  const semak = useMemo<InstanceData[]>(() => {
    const rand = mulberry32(2025);
    const items: InstanceData[] = [];
    let coba = 0;
    while (items.length < 42 && coba < 500) {
      coba++;
      const x = -26 + rand() * 54;
      const z = -13 + rand() * 27;
      const diSawah = x > -10 && x < 10 && z > -8 && z < 8;
      const diJalan = z > 6.3 && z < 9.8;
      const diHalaman = x > -20 && x < -11.6 && z > -8.6 && z < 8.6;
      if (diSawah || diJalan || diHalaman) continue;
      const s = 0.8 + rand() * 1.0;
      items.push({
        position: [x, 0, z],
        rotation: [0, rand() * Math.PI * 2, 0],
        scale: [s, s * (0.8 + rand() * 0.4), s],
        color: ['#ffffff', '#e8eed2', '#dfe6c2'][Math.floor(rand() * 3)],
      });
    }
    return items;
  }, []);

  return (
    <group>
      <Instanced geometry={geoRumpunRumput()} material={matDaun()} items={rumput} />
      <Instanced geometry={semakGeo} material={matPadat()} items={semak} castShadow />
    </group>
  );
}

// ---------------------------------------------------------------------------
// Langit gradien, gunung punggungan tak beraturan berlapis kabut, awan volume
// ---------------------------------------------------------------------------

function LangitDome({ suasana }: { suasana: Suasana }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          atas: { value: new THREE.Color(suasana === 'sore' ? '#7d94b4' : '#6fa8c8') },
          tengah: { value: new THREE.Color(suasana === 'sore' ? '#d9b48c' : '#b4d2de') },
          horizon: { value: new THREE.Color(suasana === 'sore' ? '#f2c184' : '#e3e8d8') },
          matahari: { value: new THREE.Vector3(suasana === 'sore' ? -0.75 : 0.55, suasana === 'sore' ? 0.16 : 0.62, 0.35).normalize() },
          warnaMatahari: { value: new THREE.Color(suasana === 'sore' ? '#ffb066' : '#fff2d0') },
        },
        vertexShader: `
          varying vec3 vArah;
          void main() {
            vArah = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          varying vec3 vArah;
          uniform vec3 atas; uniform vec3 tengah; uniform vec3 horizon;
          uniform vec3 matahari; uniform vec3 warnaMatahari;
          void main() {
            float h = clamp(vArah.y, -0.08, 1.0);
            vec3 c = mix(horizon, tengah, smoothstep(0.0, 0.22, h));
            c = mix(c, atas, smoothstep(0.18, 0.72, h));
            float d = max(dot(normalize(vArah), matahari), 0.0);
            c += warnaMatahari * (pow(d, 90.0) * 0.55 + pow(d, 8.0) * 0.16);
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    [suasana],
  );
  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[150, 28, 16]} />
    </mesh>
  );
}

/**
 * Punggungan gunung: strip grid dengan profil puncak noise tak beraturan,
 * lereng turun ke arah kamera, warna vertex menurut ketinggian (kaki hijau
 * kusam → punggung biru-abu berkabut). Bukan kerucut/piramida (temuan 14/19).
 */
function geoPunggungan(
  lebar: number, tinggi: number, dalam: number, seed: number,
  warnaKaki: string, warnaPuncak: string,
): THREE.BufferGeometry {
  const segX = 110;
  const segZ = 5;
  const cKaki = new THREE.Color(warnaKaki);
  const cPuncak = new THREE.Color(warnaPuncak);
  const c = new THREE.Color();
  const profil = (x: number) => {
    const t = (x / lebar + 0.5);
    const tepi = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) ** 0.6; // meruncing di ujung
    const n = fbm(t * 7.5, seed * 0.37, seed) * 0.72 + fbm(t * 19, seed * 0.91, seed + 3) * 0.28;
    return tinggi * tepi * (0.34 + n * 0.95);
  };
  const posisi: number[] = [];
  const warna: number[] = [];
  const titik = (i: number, j: number) => {
    const x = -lebar / 2 + (i / segX) * lebar;
    const v = j / segZ; // 0 = garis puncak (belakang), 1 = kaki (depan)
    const puncak = profil(x);
    const y = puncak * (1 - v) ** 1.55 + fbm(x * 0.3, v * 4 + seed, seed + 9) * tinggi * 0.11 * (1 - v) * v * 4;
    const z = v * dalam + fbm(x * 0.11, seed, seed + 5) * 2.2 * v;
    return { x, y: Math.max(-0.4, y - 0.3), z, puncak };
  };
  const dorong = (p: ReturnType<typeof titik>) => {
    posisi.push(p.x, p.y, p.z);
    const t = clamp01(p.y / (tinggi * 0.92));
    c.copy(cKaki).lerp(cPuncak, Math.pow(t, 0.75));
    // guratan lereng: punggungan kecil lebih terang, lembah lebih gelap
    const gurat = 0.88 + fbm(p.x * 0.8, p.z * 0.55, seed + 21) * 0.24;
    warna.push(c.r * gurat, c.g * gurat, c.b * gurat);
  };
  for (let i = 0; i < segX; i++) {
    for (let j = 0; j < segZ; j++) {
      dorong(titik(i, j)); dorong(titik(i + 1, j + 1)); dorong(titik(i + 1, j));
      dorong(titik(i, j)); dorong(titik(i, j + 1)); dorong(titik(i + 1, j + 1));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posisi, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(warna, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((posisi.length / 3) * 2).fill(0), 2));
  geo.computeVertexNormals();
  return geo;
}

/** Awan bervolume: banyak gumpalan bola pipih, alas rata keabu-abuan. */
function geoAwan(seed: number): { atas: THREE.BufferGeometry; bawah: THREE.BufferGeometry } {
  const rand = mulberry32(seed);
  const atas: Bagian[] = [];
  const bawah: Bagian[] = [];
  const inti = 10 + Math.floor(rand() * 5);
  for (let i = 0; i < inti; i++) {
    const t = inti === 1 ? 0.5 : i / (inti - 1);
    const cx = lerp(-2.6, 2.6, t) + (rand() - 0.5) * 0.7;
    const cz = (rand() - 0.5) * 1.3;
    const r = (0.82 - Math.abs(t - 0.5) * 0.62) * (0.85 + rand() * 0.4);
    const cy = Math.sin(t * Math.PI) * 0.55 + rand() * 0.3;
    atas.push(bola(r, '#ffffff', [cx, cy, cz], [1.25, 0.72, 1], 11));
    atas.push(bola(r * 0.62, '#ffffff', [cx + (rand() - 0.5) * 0.8, cy + r * 0.52, cz + (rand() - 0.5) * 0.6], [1.15, 0.8, 1], 10));
    bawah.push(bola(r * 0.94, '#ffffff', [cx, cy - r * 0.42, cz], [1.3, 0.42, 1.05], 10));
  }
  return { atas: gabung(atas), bawah: gabung(bawah) };
}

function GunungDanAwan({
  time, mountains, clouds, suasana,
}: {
  time: number;
  mountains: boolean;
  clouds: boolean;
  suasana: Suasana;
}) {
  const sore = suasana === 'sore';
  const lapis = useMemo(
    () => [
      { geo: geoPunggungan(150, 17, 16, 41, sore ? '#7d8894' : '#7f9a94', sore ? '#b8a68e' : '#a9bfb4'), z: -62 },
      { geo: geoPunggungan(128, 12.5, 13, 87, sore ? '#75816e' : '#77917c', sore ? '#b0a58e' : '#a4bda9'), z: -48 },
      { geo: geoPunggungan(112, 8, 10, 123, sore ? '#5f7050' : '#5f7f5c', sore ? '#98a07e' : '#8cab84'), z: -37 },
    ],
    [sore],
  );
  const awan = useMemo(() => {
    const daftar = [
      { p: [-26, 20, -44] as Vec3, s: 1.7, fase: 0, seed: 11 },
      { p: [-7, 23.5, -52] as Vec3, s: 2.2, fase: 1.7, seed: 23 },
      { p: [14, 19, -40] as Vec3, s: 1.45, fase: 3.1, seed: 37 },
      { p: [29, 22, -48] as Vec3, s: 1.9, fase: 4.4, seed: 41 },
      { p: [-38, 17.5, -34] as Vec3, s: 1.25, fase: 2.3, seed: 53 },
      { p: [3, 16.5, -33] as Vec3, s: 1.05, fase: 5.2, seed: 67 },
      { p: [-16, 15.5, -29] as Vec3, s: 0.85, fase: 0.9, seed: 71 },
      { p: [22, 15, -28] as Vec3, s: 0.8, fase: 2.8, seed: 83 },
    ];
    return daftar.map((a) => ({ ...a, geo: geoAwan(a.seed) }));
  }, []);
  const matAwanAtas = useMemo(
    () => new THREE.MeshStandardMaterial({
      color: sore ? '#f6e3cc' : '#ffffff', roughness: 1,
      emissive: new THREE.Color(sore ? '#e8b98a' : '#e8f0f2'), emissiveIntensity: sore ? 0.34 : 0.42,
      transparent: true, opacity: 0.97,
    }), [sore]);
  const matAwanBawah = useMemo(
    () => new THREE.MeshStandardMaterial({
      color: sore ? '#c4a58e' : '#c3ced2', roughness: 1,
      emissive: new THREE.Color(sore ? '#a87f5e' : '#aebec4'), emissiveIntensity: 0.3,
      transparent: true, opacity: 0.95,
    }), [sore]);
  const matKabut = useMemo(
    () => new THREE.MeshBasicMaterial({
      map: texKabut(), color: sore ? '#eec9a0' : '#dfe8dc',
      transparent: true, opacity: sore ? 0.42 : 0.3, depthWrite: false, fog: false,
    }), [sore]);

  // deret pohon horizon: tajuk gelap kusam berjajar tak rata di z≈-22
  const pohonHorizon = useMemo<InstanceData[]>(() => {
    const rand = mulberry32(606);
    const items: InstanceData[] = [];
    for (let x = -42; x <= 42; x += 2.6 + rand() * 2.2) {
      if (Math.abs(x) < 13 && rand() < 0.45) continue; // celah di tengah sawah
      const s = 0.9 + rand() * 1.15;
      items.push({
        position: [x, 1.15 * s, -21.5 - rand() * 3.5],
        rotation: [0, rand() * Math.PI * 2, 0],
        scale: [s * 1.25, s, s],
        color: ['#7d9070', '#6d8262', '#8a9c76', '#758a68'][Math.floor(rand() * 4)],
      });
    }
    return items;
  }, []);
  const geoHorizon = useMemo(() => {
    const rand = mulberry32(707);
    const bagian: Bagian[] = [];
    for (let i = 0; i < 7; i++) {
      bagian.push({
        geo: new THREE.IcosahedronGeometry(0.7 + rand() * 0.42, 0),
        pos: [(rand() - 0.5) * 1.5, (rand() - 0.5) * 0.9, (rand() - 0.5) * 0.8],
        rot: [rand() * 3, rand() * 3, rand() * 3],
        skala: [1.2, 0.85, 1],
        warna: '#ffffff',
      });
    }
    bagian.push(silinder(0.09, 0.14, 1.3, 6, '#6d5a40', [0, -1.15, 0]));
    return gabung(bagian);
  }, []);
  const matHorizon = useMemo(
    () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }), []);

  return (
    <group>
      {mountains && (
        <>
          {lapis.map((l, i) => (
            <mesh key={i} geometry={l.geo} material={matPadat()} position={[0, 0, l.z]} />
          ))}
          {/* pita kabut antar-lapis */}
          <mesh position={[0, 3.4, -44]} material={matKabut} renderOrder={2}>
            <planeGeometry args={[130, 6.5]} />
          </mesh>
          <mesh position={[0, 2.3, -33.5]} material={matKabut} renderOrder={2}>
            <planeGeometry args={[115, 4.6]} />
          </mesh>
          <Instanced geometry={geoHorizon} material={matHorizon} items={pohonHorizon} />
        </>
      )}
      {clouds &&
        awan.map((a, i) => (
          <group
            key={i}
            position={[a.p[0] + Math.sin(time * 0.05 + a.fase) * 1.8, a.p[1] + Math.sin(time * 0.11 + a.fase) * 0.18, a.p[2]]}
            scale={a.s}
          >
            <mesh geometry={a.geo.bawah} material={matAwanBawah} />
            <mesh geometry={a.geo.atas} material={matAwanAtas} />
          </group>
        ))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Environment — seluruh set desa
// ---------------------------------------------------------------------------

export type EnvironmentProps = {
  /** Detik (frame / fps) untuk riak air & goyangan halus. Default 0 = diam. */
  time?: number;
  /** Langit gradien + fog latar. Matikan bila modul lighting menyediakan sendiri. */
  sky?: boolean;
  clouds?: boolean;
  mountains?: boolean;
  /**
   * Fase padi sawah utama. Default 'muda' (±2 minggu, tanpa malai — babak
   * awal cerita). Adegan: 'hijau' untuk babak menghijau, 'kuning' panen,
   * 'campuran' petak beda umur.
   */
  fasePadi?: FasePadi;
  /** Warna langit/kabut/awan: 'siang' (default) atau 'sore' hangat.
   *  Pasangkan dengan <Lighting varian="sore" /> untuk cahaya sore. */
  suasana?: Suasana;
};

export function Environment({
  time = 0,
  sky = true,
  clouds = true,
  mountains = true,
  fasePadi = 'muda',
  suasana = 'siang',
}: EnvironmentProps) {
  const sore = suasana === 'sore';
  return (
    <group>
      {sky && (
        <>
          <LangitDome suasana={suasana} />
          <fog attach="fog" args={[sore ? '#e8c39a' : '#d7e2d2', sore ? 42 : 48, sore ? 105 : 115]} />
        </>
      )}

      <JalanDanTanah fase={fasePadi} />
      <Sawah time={time} fase={fasePadi} />
      <PagarBambu />
      <RumputDanSemak />

      {/* 3 rumah barat sawah, menghadap timur. Tinggi ±4,9×skala ≈ 2,2×
          karakter (2,18); bahan dinding beda tiap rumah. */}
      <Rumah position={[-16, 0, -5]} rotationY={Math.PI / 2 - 0.08} scale={1.02} gaya="papan" />
      <Rumah
        position={[-16.3, 0, 0.8]}
        rotationY={Math.PI / 2 + 0.05}
        scale={1.1}
        gaya="bata"
        warnaAtap="#7f4a32"
      />
      <Rumah
        position={[-15.2, 0, 5.4]}
        rotationY={0.95}
        scale={0.94}
        gaya="plester"
        warnaAtap="#96603c"
      />

      {/* kandang bebek di sudut halaman rumah */}
      <KandangBebekEnv position={[-17.6, 0, -7.1]} rotationY={Math.PI / 2 + 0.18} scale={0.92} />

      {/* kelapa sekeliling sawah & jalan */}
      {KELAPA_SET.map((p, i) => (
        <Kelapa
          key={i}
          position={[p[0], p[1], p[2]]}
          rotationY={i * 1.13}
          scale={0.92 + (i % 3) * 0.14}
          miring={0.12 + (i % 4) * 0.045}
          time={time}
          fase={i * 1.7}
        />
      ))}

      {/* pohon 3 bentuk bergantian, warna daun kusam natural */}
      {POHON_SET.map((p, i) => (
        <PohonBulat
          key={i}
          position={[p[0], p[1], p[2]]}
          rotationY={i * 0.9}
          scale={0.88 + (i % 4) * 0.15}
          warnaDaun={['#55703c', '#5d7440', '#4c6636', '#667c46'][i % 4]}
          bentuk={(['rimbun', 'payung', 'ramping'] as const)[i % 3]}
          time={time}
          fase={i * 2.1}
        />
      ))}

      <GunungDanAwan time={time} mountains={mountains} clouds={clouds} suasana={suasana} />
    </group>
  );
}

export default Environment;
