/**
 * properti.tsx — Bebek, keong mas, karung gabah, kandang bebek, malai padi.
 * Semua primitif three.js, tanpa aset eksternal. Animasi murni dari `frame`
 * (deterministik untuk render Remotion; fps default 30).
 *
 * Konvensi: origin di tanah/permukaan air, menghadap +Z (sama seperti Karakter).
 * Skala terkunci: bebek muda tinggi berdiri ±0,35 m; keong mas tinggi ±0,05 m
 * (jauh lebih kecil dari kepala bebek). Origin di tanah/permukaan air.
 */
import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { ThreeElements } from '@react-three/fiber';

// @types/react 19 + R3F v8: daftarkan elemen JSX three (lihat environment.tsx).
declare global {
  namespace React {
    namespace JSX {
      // eslint-disable-next-line @typescript-eslint/no-empty-object-type
      interface IntrinsicElements extends ThreeElements {}
    }
  }
}

type Vec3 = [number, number, number];
const ORANYE = '#f59a23';
const ORANYE_TUA = '#e07b12';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Campur dua warna hex (#rrggbb) — untuk malai hijau→emas. */
function campurWarna(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.round(lerp(v, pb[i], clamp01(t))));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/* ------------------------------------------------------------------ */
/* Bebek muda — geometri loft/tube custom (bukan bola/tabung polos).   */
/* Skala terkunci skala=1: tinggi berdiri ±0,35 m, panjang paruh–ekor   */
/* ±0,45 m (proporsi bebek muda nyata). Badan loft berprofil melengkung*/
/* (dada penuh, perut pipih, rump naik ke ekor), leher tabung kurva-S, */
/* kepala loft, paruh pipih berloft + lubang hidung + garis mulut,     */
/* sayap berlapis bilah bulu (covert + primer), ekor kipas naik, kaki  */
/* oranye berselaput 3 jari. Warna konsisten putih/krem (QC-15/16):    */
/* prop lama 'cokelat' kini varian krem muda, bukan cokelat.           */
/* ------------------------------------------------------------------ */

export type ModeBebek = 'jalan' | 'berenang' | 'matuk' | 'diam';

export interface BebekProps {
  posisi?: Vec3;
  /** Putaran menghadap (radian, sumbu Y). 0 = menghadap +Z. */
  rotasiY?: number;
  skala?: number | Vec3;
  frame?: number;
  fps?: number;
  mode?: ModeBebek;
  /** 'putih' | 'cokelat' (→ krem muda) | warna hex bebas untuk badan. */
  warna?: string;
}

/* ----- util geometri custom (dipakai bebek + keong) ----- */

const cacheWarna = new Map<string, THREE.Color>();
const C = (hex: string): THREE.Color => {
  let c = cacheWarna.get(hex);
  if (!c) {
    c = new THREE.Color(hex);
    cacheWarna.set(hex, c);
  }
  return c;
};
const campurC = (a: string, b: string, t: number): THREE.Color =>
  C(a).clone().lerp(C(b), clamp01(t));
const mulus = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type WarnaFn = (x: number, y: number, z: number) => THREE.Color;

/** Isi atribut warna vertex dari fungsi posisi. */
function cat(geo: THREE.BufferGeometry, fn: WarnaFn): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const c = fn(pos.getX(i), pos.getY(i), pos.getZ(i));
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function matriks(
  p: Vec3,
  r: Vec3 = [0, 0, 0],
  s: Vec3 = [1, 1, 1],
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YXZ')),
    new THREE.Vector3(...s),
  );
}

interface Bagian {
  geo: THREE.BufferGeometry;
  m?: THREE.Matrix4;
  warna?: string;
}

/** Gabung banyak geometri jadi satu (hemat draw call untuk kawanan). */
function gabung(bagian: Bagian[]): THREE.BufferGeometry {
  const posisi: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const warna: number[] = [];
  for (const b of bagian) {
    let g = b.geo.clone();
    if (b.m) g.applyMatrix4(b.m);
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    const c = g.attributes.color;
    const tetap = b.warna ? C(b.warna) : null;
    for (let i = 0; i < p.count; i++) {
      posisi.push(p.getX(i), p.getY(i), p.getZ(i));
      normal.push(n.getX(i), n.getY(i), n.getZ(i));
      uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      if (tetap) warna.push(tetap.r, tetap.g, tetap.b);
      else if (c) warna.push(c.getX(i), c.getY(i), c.getZ(i));
      else warna.push(1, 1, 1);
    }
    g.dispose();
  }
  const hasil = new THREE.BufferGeometry();
  hasil.setAttribute('position', new THREE.Float32BufferAttribute(posisi, 3));
  hasil.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  hasil.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  hasil.setAttribute('color', new THREE.Float32BufferAttribute(warna, 3));
  return hasil;
}

interface Penampang {
  z: number;
  y: number;
  rx: number;
  ry: number;
  x?: number;
}

/**
 * Loft penampang elips sepanjang sumbu Z: profil melengkung nyata
 * (bukan bola diskala). Perut sedikit dipipihkan, sisi bawah dilebarkan.
 */
function loft(
  penampang: Penampang[],
  opsi: {
    radial?: number;
    warna?: (theta: number, v: number, x: number, y: number, z: number) => THREE.Color;
    uUlang?: number;
    vUlang?: number;
  } = {},
): THREE.BufferGeometry {
  const radial = opsi.radial ?? 28;
  const n = penampang.length;
  const posisi: number[] = [];
  const uv: number[] = [];
  const warna: number[] = [];
  const indeks: number[] = [];
  for (let j = 0; j < n; j++) {
    const s = penampang[j];
    const v = j / (n - 1);
    for (let i = 0; i <= radial; i++) {
      const theta = (i / radial) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      let x = (s.x ?? 0) + s.rx * Math.sign(cos) * Math.pow(Math.abs(cos), 0.88);
      let yOff = s.ry * Math.sign(sin) * Math.pow(Math.abs(sin), 0.92);
      if (sin < 0) {
        yOff *= 1 - 0.2 * Math.pow(Math.abs(sin), 3); // perut pipih
        x *= 1 + 0.07 * Math.abs(sin); // sisi bawah lebih lebar
      }
      const y = s.y + yOff;
      posisi.push(x, y, s.z);
      uv.push((i / radial) * (opsi.uUlang ?? 2), v * (opsi.vUlang ?? 2));
      const c = opsi.warna ? opsi.warna(theta, v, x, y, s.z) : C('#ffffff');
      warna.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < radial; i++) {
      const a = j * (radial + 1) + i;
      const b = a + radial + 1;
      indeks.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  // Tutup kedua ujung dengan kipas ke titik pusat penampang ujung.
  const tutup = (j: number, balik: boolean) => {
    const s = penampang[j];
    const pusat = posisi.length / 3;
    posisi.push(s.x ?? 0, s.y, s.z);
    uv.push(0.5, j / (n - 1));
    const c = opsi.warna ? opsi.warna(0, j / (n - 1), s.x ?? 0, s.y, s.z) : C('#ffffff');
    warna.push(c.r, c.g, c.b);
    for (let i = 0; i < radial; i++) {
      const a = j * (radial + 1) + i;
      if (balik) indeks.push(pusat, a, a + 1);
      else indeks.push(pusat, a + 1, a);
    }
  };
  tutup(0, true);
  tutup(n - 1, false);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posisi, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(warna, 3));
  geo.setIndex(indeks);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tabung mengikuti kurva Catmull-Rom dengan radius berubah
 * (leher-S, antena lentur, jari kaki, cangkang spiral).
 */
function tabung(
  titik: Vec3[],
  radius: (u: number) => [number, number],
  opsi: {
    seg?: number;
    radial?: number;
    warna?: (u: number, theta: number, x: number, y: number, z: number) => THREE.Color;
    gelombang?: (u: number, theta: number) => number;
    uUlang?: number;
    tutupUjung?: boolean;
  } = {},
): THREE.BufferGeometry {
  const seg = opsi.seg ?? 28;
  const radial = opsi.radial ?? 14;
  const kurva = new THREE.CatmullRomCurve3(titik.map((p) => new THREE.Vector3(...p)));
  const posisi: number[] = [];
  const uv: number[] = [];
  const warna: number[] = [];
  const indeks: number[] = [];
  const atas = new THREE.Vector3(0, 1, 0);
  let samping = new THREE.Vector3();
  let tangenLalu: THREE.Vector3 | null = null;
  for (let j = 0; j <= seg; j++) {
    const u = j / seg;
    const pusat = kurva.getPointAt(u);
    const tangen = kurva.getTangentAt(u).normalize();
    if (!tangenLalu) {
      samping = new THREE.Vector3().crossVectors(atas, tangen);
      if (samping.lengthSq() < 0.01) samping = new THREE.Vector3(1, 0, 0);
      samping.normalize();
    } else {
      // Parallel transport: putar frame mengikuti perubahan tangen,
      // tidak pernah flip walau tangen melewati vertikal.
      const putar = new THREE.Quaternion().setFromUnitVectors(tangenLalu, tangen);
      samping.applyQuaternion(putar);
      samping.addScaledVector(tangen, -samping.dot(tangen)).normalize();
    }
    tangenLalu = tangen.clone();
    const normal = new THREE.Vector3().crossVectors(tangen, samping).normalize();
    const [rSamping, rNormal] = radius(u);
    for (let i = 0; i <= radial; i++) {
      const theta = (i / radial) * Math.PI * 2;
      const g = opsi.gelombang ? opsi.gelombang(u, theta) : 1;
      const p = pusat
        .clone()
        .addScaledVector(samping, Math.cos(theta) * rSamping * g)
        .addScaledVector(normal, Math.sin(theta) * rNormal * g);
      posisi.push(p.x, p.y, p.z);
      uv.push(u * (opsi.uUlang ?? 1), i / radial);
      const c = opsi.warna ? opsi.warna(u, theta, p.x, p.y, p.z) : C('#ffffff');
      warna.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < seg; j++) {
    for (let i = 0; i < radial; i++) {
      const a = j * (radial + 1) + i;
      const b = a + radial + 1;
      indeks.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  if (opsi.tutupUjung !== false) {
    const tutup = (j: number, balik: boolean) => {
      const u = j / seg;
      const pusat = kurva.getPointAt(u);
      const idx = posisi.length / 3;
      posisi.push(pusat.x, pusat.y, pusat.z);
      uv.push(u, 0.5);
      const c = opsi.warna ? opsi.warna(u, 0, pusat.x, pusat.y, pusat.z) : C('#ffffff');
      warna.push(c.r, c.g, c.b);
      for (let i = 0; i < radial; i++) {
        const a = j * (radial + 1) + i;
        if (balik) indeks.push(idx, a, a + 1);
        else indeks.push(idx, a + 1, a);
      }
    };
    tutup(0, true);
    tutup(seg, false);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posisi, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(warna, 3));
  geo.setIndex(indeks);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Bilah bulu melengkung: pangkal sempit, tengah lebar, ujung meruncing,
 * permukaan cembung + lunas tengah terang. Lokal: pangkal di origin,
 * memanjang ke -Z (ke belakang).
 */
function bilahBulu(
  panjang: number,
  lebar: number,
  lengkung: number,
  warnaAkar: string,
  warnaUjung: string,
): THREE.BufferGeometry {
  const segU = 12;
  const segV = 6;
  const posisi: number[] = [];
  const uv: number[] = [];
  const warna: number[] = [];
  const indeks: number[] = [];
  for (let j = 0; j <= segU; j++) {
    const u = j / segU;
    const profil =
      (0.32 + 0.68 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)), 0.75)) *
      (1 - Math.pow(mulus(0.72, 1, u), 1.4) * 0.94);
    const setengah = (lebar / 2) * profil;
    for (let i = 0; i <= segV; i++) {
      const v = (i / segV) * 2 - 1;
      const x = v * setengah;
      const y =
        Math.sin(u * Math.PI) * lengkung -
        u * u * lengkung * 1.15 +
        v * v * lebar * 0.2 -
        Math.abs(v) * lebar * 0.05;
      posisi.push(x, y, -u * panjang);
      uv.push((v + 1) / 2, u * 1.6);
      let c = campurC(warnaAkar, warnaUjung, u);
      if (Math.abs(v) < 0.16) c = c.lerp(C('#fffdf4'), 0.35 * (1 - u * 0.6)); // lunas bulu
      warna.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < segU; j++) {
    for (let i = 0; i < segV; i++) {
      const a = j * (segV + 1) + i;
      const b = a + segV + 1;
      indeks.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posisi, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(warna, 3));
  geo.setIndex(indeks);
  geo.computeVertexNormals();
  return geo;
}

/* ----- tekstur prosedural (canvas, deterministik) ----- */

function buatKanvas(w: number, h: number, gambar: (g: CanvasRenderingContext2D) => void) {
  if (typeof document === 'undefined') return null;
  const kanvas = document.createElement('canvas');
  kanvas.width = w;
  kanvas.height = h;
  const g = kanvas.getContext('2d');
  if (!g) return null;
  gambar(g);
  return kanvas;
}

const acakTetap = (benih: number) => {
  let s = benih;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

let teksturBuluCache: { map: THREE.Texture; bump: THREE.Texture } | null = null;
function teksturBulu() {
  if (teksturBuluCache) return teksturBuluCache;
  const kanvas = buatKanvas(512, 512, (g) => {
    const acak = acakTetap(12345);
    g.fillStyle = '#fbf8f0';
    g.fillRect(0, 0, 512, 512);
    // Baris sisik bulu halus bertumpuk (scallop) + serat tipis.
    for (let baris = 0; baris < 19; baris++) {
      const y = baris * 28;
      const geser = baris % 2 ? 22 : 0;
      for (let kolom = -1; kolom < 13; kolom++) {
        const x = kolom * 44 + geser;
        const terang = 242 + Math.floor(acak() * 12);
        g.fillStyle = `rgb(${terang},${terang - 6},${terang - 22})`;
        g.beginPath();
        g.ellipse(x + 22, y + 5, 23, 27, 0, 0, Math.PI);
        g.fill();
        g.strokeStyle = 'rgba(158,138,102,0.08)';
        g.lineWidth = 1.6;
        g.stroke();
        g.strokeStyle = 'rgba(190,170,132,0.11)';
        g.lineWidth = 1.2;
        for (let s = -2; s <= 2; s++) {
          g.beginPath();
          g.moveTo(x + 22 + s * 2, y + 4);
          g.quadraticCurveTo(x + 22 + s * 7, y + 17, x + 22 + s * 9, y + 29);
          g.stroke();
        }
      }
    }
  });
  if (!kanvas) return null;
  const map = new THREE.CanvasTexture(kanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const bump = new THREE.CanvasTexture(kanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  teksturBuluCache = { map, bump };
  return teksturBuluCache;
}

let teksturCangkangCache: { map: THREE.Texture; bump: THREE.Texture } | null = null;
function teksturCangkang() {
  if (teksturCangkangCache) return teksturCangkangCache;
  const kanvas = buatKanvas(512, 256, (g) => {
    const acak = acakTetap(777);
    g.fillStyle = '#f4ecdc';
    g.fillRect(0, 0, 512, 256);
    // Pita spiral gelap mengikuti ulir (sumbu V = keliling tabung).
    const pita: Array<[number, number, string]> = [
      [0.08, 0.1, 'rgba(96,62,32,0.34)'],
      [0.3, 0.07, 'rgba(80,50,26,0.28)'],
      [0.52, 0.12, 'rgba(104,68,36,0.32)'],
      [0.78, 0.06, 'rgba(84,54,28,0.25)'],
    ];
    for (const [y0, tinggi, warnaPita] of pita) {
      g.fillStyle = warnaPita;
      g.fillRect(0, y0 * 256, 512, tinggi * 256);
    }
    // Garis pertumbuhan rapat tegak lurus ulir (sumbu U = sepanjang spiral).
    for (let x = 0; x < 512; x += 7) {
      g.strokeStyle = `rgba(90,60,32,${0.05 + acak() * 0.08})`;
      g.lineWidth = 1 + acak() * 1.6;
      g.beginPath();
      g.moveTo(x + acak() * 3, 0);
      g.lineTo(x + acak() * 3 - 6, 256);
      g.stroke();
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(70,45,22,${acak() * 0.16})`;
      g.fillRect(acak() * 512, acak() * 256, 2, 2);
    }
  });
  if (!kanvas) return null;
  const map = new THREE.CanvasTexture(kanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const bump = new THREE.CanvasTexture(kanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  teksturCangkangCache = { map, bump };
  return teksturCangkangCache;
}

let teksturKulitCache: THREE.Texture | null = null;
function teksturKulit() {
  if (teksturKulitCache) return teksturKulitCache;
  const kanvas = buatKanvas(256, 256, (g) => {
    const acak = acakTetap(31337);
    g.fillStyle = '#f1ece4';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const gelap = acak() > 0.5;
      g.fillStyle = gelap
        ? `rgba(84,70,56,${0.1 + acak() * 0.3})`
        : `rgba(255,252,246,${0.12 + acak() * 0.3})`;
      g.beginPath();
      g.ellipse(acak() * 256, acak() * 256, 1 + acak() * 3.4, 1 + acak() * 2, acak() * 3, 0, 7);
      g.fill();
    }
  });
  if (!kanvas) return null;
  const map = new THREE.CanvasTexture(kanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  teksturKulitCache = map;
  return map;
}

/* ----- material bersama ----- */

const cacheMaterial = new Map<string, THREE.Material>();
function material(kunci: string, buat: () => THREE.Material): THREE.Material {
  let m = cacheMaterial.get(kunci);
  if (!m) {
    m = buat();
    cacheMaterial.set(kunci, m);
  }
  return m;
}
const matBulu = () =>
  material('bulu', () => {
    const t = teksturBulu();
    return new THREE.MeshStandardMaterial({
      map: t?.map,
      bumpMap: t?.bump,
      bumpScale: 0.07,
      vertexColors: true,
      roughness: 0.94,
      side: THREE.DoubleSide,
    });
  });
const matBilah = () =>
  material('bilah', () => {
    const t = teksturBulu();
    return new THREE.MeshStandardMaterial({
      map: t?.map,
      bumpMap: t?.bump,
      bumpScale: 0.1,
      vertexColors: true,
      roughness: 0.94,
      side: THREE.DoubleSide,
    });
  });
const matParuhKaki = () =>
  material(
    'paruh-kaki',
    () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48 }),
  );
const matMata = () =>
  material(
    'mata',
    () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12 }),
  );
const matCangkang = () =>
  material('cangkang', () => {
    const t = teksturCangkang();
    return new THREE.MeshStandardMaterial({
      map: t?.map,
      bumpMap: t?.bump,
      bumpScale: 0.06,
      vertexColors: true,
      roughness: 0.44,
    });
  });
const matTubuhKeong = () =>
  material(
    'tubuh-keong',
    () =>
      new THREE.MeshStandardMaterial({
        map: teksturKulit() ?? undefined,
        vertexColors: true,
        roughness: 0.3,
      }),
  );

/* ----- palet + geometri bebek (cache per warna) ----- */

interface Palet {
  badan: string;
  punggung: string;
  dada: string;
  sayapA: string;
  sayapB: string;
  primer: string;
}

function paletBebek(warna: string): Palet {
  if (warna === 'putih') {
    return {
      badan: '#f8f3e7',
      punggung: '#eee3cb',
      dada: '#fffdf5',
      sayapA: '#f4edda',
      sayapB: '#eadfc6',
      primer: '#e2d3ae',
    };
  }
  if (warna === 'cokelat') {
    // QC-15/16: jangan cokelat — varian krem muda, tetap keluarga putih/krem.
    return {
      badan: '#f0e0c2',
      punggung: '#e3cd9f',
      dada: '#f9efdb',
      sayapA: '#ecd9b4',
      sayapB: '#dec394',
      primer: '#d2b57f',
    };
  }
  return {
    badan: warna,
    punggung: campurWarna(warna, '#8a6a42', 0.28),
    dada: campurWarna(warna, '#ffffff', 0.45),
    sayapA: campurWarna(warna, '#ffffff', 0.12),
    sayapB: campurWarna(warna, '#8a6a42', 0.18),
    primer: campurWarna(warna, '#8a6a42', 0.34),
  };
}

interface GeometriBebek {
  badan: THREE.BufferGeometry;
  leherKepala: THREE.BufferGeometry;
  paruh: THREE.BufferGeometry;
  mata: THREE.BufferGeometry;
  sayapKiri: THREE.BufferGeometry;
  sayapKanan: THREE.BufferGeometry;
  ekor: THREE.BufferGeometry;
  kaki: THREE.BufferGeometry;
}

const cacheBebek = new Map<string, GeometriBebek>();

function buatSayap(s: 1 | -1, pal: Palet): THREE.BufferGeometry {
  const bagian: Bagian[] = [];
  // Gundukan pangkal sayap menempel di flank.
  const pangkal = cat(
    new THREE.SphereGeometry(1, 18, 12),
    (x, y) => campurC(pal.sayapB, pal.sayapA, clamp01(y * 0.5 + 0.5 + x * s * 0.2)),
  );
  bagian.push({
    geo: pangkal,
    m: matriks([s * 0.006, -0.024, -0.045], [-0.22, s * 0.06, s * 0.25], [0.017, 0.038, 0.09]),
  });
  const baris: Array<{
    jumlah: number;
    panjang: [number, number];
    lebar: number;
    y: number;
    x: number;
    z0: number;
    dz: number;
    droop: number;
    akar: string;
    ujung: string;
  }> = [
    // covert kecil bertumpuk
    { jumlah: 6, panjang: [0.07, 0.095], lebar: 0.036, y: 0.004, x: 0.016, z0: 0.012, dz: -0.016, droop: -0.17, akar: pal.sayapA, ujung: pal.sayapB },
    // covert tengah
    { jumlah: 6, panjang: [0.105, 0.13], lebar: 0.038, y: -0.016, x: 0.021, z0: 0.004, dz: -0.017, droop: -0.25, akar: pal.sayapA, ujung: pal.primer },
    // bulu primer panjang menjulur ke ekor
    { jumlah: 5, panjang: [0.13, 0.155], lebar: 0.028, y: -0.034, x: 0.018, z0: -0.012, dz: -0.016, droop: -0.26, akar: pal.sayapB, ujung: pal.primer },
  ];
  for (const b of baris) {
    for (let i = 0; i < b.jumlah; i++) {
      const u = b.jumlah === 1 ? 0 : i / (b.jumlah - 1);
      const panjang = lerp(b.panjang[0], b.panjang[1], u);
      bagian.push({
        geo: bilahBulu(panjang, b.lebar, 0.012, i % 2 ? b.ujung : b.akar, b.ujung),
        m: matriks(
          [s * (b.x + u * 0.004), b.y - u * 0.008, b.z0 + i * b.dz],
          [b.droop - u * 0.06, s * (0.04 + u * 0.22), -s * (0.98 - u * 0.12)],
        ),
      });
    }
  }
  return gabung(bagian);
}

function buatKaki(): THREE.BufferGeometry {
  const bagian: Bagian[] = [];
  // Tulang kering oranye beruas sisik.
  bagian.push({
    geo: tabung(
      [
        [0, 0.02, -0.002],
        [0, -0.02, 0.002],
        [0, -0.05, 0.004],
        [0, -0.078, 0.002],
      ],
      (u) => {
        const r = lerp(0.0085, 0.0058, u);
        return [r, r];
      },
      {
        seg: 16,
        radial: 10,
        warna: (u) =>
          campurC(ORANYE, ORANYE_TUA, 0.25 + 0.45 * (Math.sin(u * 46) > 0 ? 1 : 0)),
      },
    ),
  });
  // Telapak berselaput: outline kipas 3 jari berlekuk, diekstrusi tipis.
  const outline: Array<[number, number]> = [
    [0, -0.016],
    [0.016, -0.01],
    [0.024, 0.008],
    [0.028, 0.03],
    [0.02, 0.037],
    [0.012, 0.028],
    [0.009, 0.042],
    [0.004, 0.052],
    [0, 0.054],
    [-0.004, 0.052],
    [-0.009, 0.042],
    [-0.012, 0.028],
    [-0.02, 0.037],
    [-0.028, 0.03],
    [-0.024, 0.008],
    [-0.016, -0.01],
  ];
  const bentuk = new THREE.Shape();
  outline.forEach(([x, z], i) => (i === 0 ? bentuk.moveTo(x, z) : bentuk.lineTo(x, z)));
  bentuk.closePath();
  const telapak = new THREE.ExtrudeGeometry(bentuk, {
    depth: 0.0042,
    bevelEnabled: true,
    bevelThickness: 0.0016,
    bevelSize: 0.0016,
    bevelSegments: 1,
  });
  cat(telapak, (x, y) => campurC('#f7b04a', ORANYE_TUA, clamp01(0.25 + y * 7 + Math.abs(x) * 4)));
  bagian.push({ geo: telapak, m: matriks([0, -0.08, 0], [Math.PI / 2, 0, 0], [0.88, 1, 0.9]) });
  // Tulang jari menonjol di atas selaput + cakar kecil pucat.
  const jari: Array<[number, number]> = [
    [-0.024, 0.032],
    [0, 0.05],
    [0.024, 0.032],
  ];
  for (const [tx, tz] of jari) {
    bagian.push({
      geo: tabung(
        [
          [0, -0.077, 0.0],
          [tx * 0.5, -0.076, tz * 0.5],
          [tx * 0.88, -0.078, tz * 0.9],
        ],
        (u) => {
          const r = lerp(0.0034, 0.002, u);
          return [r, r * 0.8];
        },
        { seg: 10, radial: 8, warna: () => campurC(ORANYE, '#c96a0d', 0.35) },
      ),
    });
    bagian.push({
      geo: new THREE.ConeGeometry(0.0024, 0.009, 8),
      m: matriks([tx * 0.88, -0.08, tz * 0.9 + 0.004], [Math.PI / 2 + 0.35, 0, 0]),
      warna: '#e3d3ae',
    });
  }
  return gabung(bagian);
}

function geometriBebek(warna: string): GeometriBebek {
  const ada = cacheBebek.get(warna);
  if (ada) return ada;
  const pal = paletBebek(warna);

  // Badan loft: rump naik di belakang, dada penuh di depan.
  const badan = loft(
    [
      { z: -0.152, y: 0.18, rx: 0.006, ry: 0.008 },
      { z: -0.14, y: 0.174, rx: 0.04, ry: 0.044 },
      { z: -0.115, y: 0.164, rx: 0.064, ry: 0.064 },
      { z: -0.075, y: 0.154, rx: 0.079, ry: 0.075 },
      { z: -0.03, y: 0.148, rx: 0.085, ry: 0.079 },
      { z: 0.02, y: 0.146, rx: 0.083, ry: 0.078 },
      { z: 0.065, y: 0.15, rx: 0.08, ry: 0.074 },
      { z: 0.1, y: 0.162, rx: 0.068, ry: 0.065 },
      { z: 0.11, y: 0.156, rx: 0.056, ry: 0.058 },
      { z: 0.118, y: 0.172, rx: 0.034, ry: 0.04 },
      { z: 0.124, y: 0.18, rx: 0.004, ry: 0.007 },
    ],
    {
      radial: 32,
      uUlang: 3,
      vUlang: 2.4,
      warna: (theta, v) => {
        const sin = Math.sin(theta);
        let c = campurC(pal.badan, pal.punggung, mulus(0.15, 0.95, sin));
        c = c.lerp(C(pal.dada), mulus(0.62, 0.98, v) * (0.35 + 0.65 * mulus(-0.6, 0.4, sin)));
        c = c.lerp(C(pal.sayapB), mulus(-0.55, -1, sin) * 0.35); // perut berbayang krem
        return c;
      },
    },
  );

  const badanPenuh = gabung([
    { geo: badan },
    ...[-1, 1].map((sd) => ({
      geo: cat(
        new THREE.SphereGeometry(1, 18, 12),
        (x: number, y: number) => campurC(pal.badan, pal.dada, clamp01(y * 0.4 + 0.45)),
      ),
      m: matriks([sd * 0.048, 0.182, 0.032], [0.15, sd * 0.1, sd * 0.18], [0.03, 0.046, 0.06]),
    })),
  ]);

  // Leher kurva-S + kepala loft (koordinat lokal pivot pangkal leher).
  const leher = tabung(
    [
      [0, -0.045, -0.02],
      [0, -0.012, -0.008],
      [0, 0.02, -0.004],
      [0, 0.052, 0.004],
      [0, 0.08, 0.016],
      [0, 0.098, 0.036],
      [0, 0.104, 0.056],
    ],
    (u) => {
      const r = 0.032 - 0.007 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.72) + u * u * 0.007;
      return [r * 0.88, r];
    },
    {
      seg: 30,
      radial: 18,
      uUlang: 2,
      warna: (u, theta) =>
        campurC(pal.dada, pal.badan, mulus(0, 0.55, u)).lerp(
          C(pal.punggung),
          mulus(0.2, 1, Math.sin(theta)) * 0.45,
        ),
    },
  );
  const kepala = loft(
    [
      { z: 0.016, y: 0.104, rx: 0.007, ry: 0.009 },
      { z: 0.03, y: 0.11, rx: 0.025, ry: 0.029 },
      { z: 0.048, y: 0.116, rx: 0.034, ry: 0.036 },
      { z: 0.068, y: 0.118, rx: 0.035, ry: 0.037 },
      { z: 0.088, y: 0.116, rx: 0.032, ry: 0.034 },
      { z: 0.104, y: 0.11, rx: 0.027, ry: 0.031 },
      { z: 0.116, y: 0.104, rx: 0.016, ry: 0.021 },
      { z: 0.128, y: 0.098, rx: 0.006, ry: 0.009 },
    ],
    {
      radial: 28,
      uUlang: 2,
      vUlang: 1.6,
      warna: (theta, v) => {
        const sin = Math.sin(theta);
        let c = campurC(pal.badan, pal.punggung, mulus(0.25, 1, sin) * 0.8);
        c = c.lerp(C(pal.dada), mulus(0.1, -0.9, sin) * 0.55); // pipi/tenggorokan terang
        c = c.lerp(C(pal.sayapB), mulus(0.75, 1, v) * 0.25);
        return c;
      },
    },
  );
  // Kelopak mata krem tipis mengelilingi mata.
  const kelopak: Bagian[] = [-1, 1].map((s) => ({
    geo: new THREE.TorusGeometry(0.0072, 0.0012, 8, 20),
    m: matriks([s * 0.0285, 0.123, 0.082], [0.12, s * 1.18, 0]),
    warna: pal.sayapB,
  }));
  const leherKepala = gabung([{ geo: leher }, { geo: kepala }, ...kelopak]);

  // Paruh pipih: rahang atas berloft merunduk + rahang bawah + hidung.
  const paruhAtas = loft(
    [
      { z: 0.102, y: 0.097, rx: 0.019, ry: 0.0135 },
      { z: 0.122, y: 0.094, rx: 0.0215, ry: 0.0115 },
      { z: 0.14, y: 0.0915, rx: 0.0205, ry: 0.0098 },
      { z: 0.156, y: 0.088, rx: 0.018, ry: 0.008 },
      { z: 0.165, y: 0.085, rx: 0.014, ry: 0.0062 },
      { z: 0.173, y: 0.0825, rx: 0.007, ry: 0.004 },
    ],
    {
      radial: 24,
      warna: (theta, v) => {
        let c = campurC('#f6a83c', ORANYE, mulus(0.2, 1, Math.sin(theta)));
        c = c.lerp(C('#f9cd7d'), mulus(0.78, 1, v)); // kuku ujung pucat
        c = c.lerp(C(ORANYE_TUA), mulus(-0.3, -1, Math.sin(theta)) * 0.5);
        return c;
      },
    },
  );
  const paruhBawah = loft(
    [
      { z: 0.108, y: 0.086, rx: 0.013, ry: 0.006 },
      { z: 0.126, y: 0.0845, rx: 0.017, ry: 0.0062 },
      { z: 0.144, y: 0.082, rx: 0.016, ry: 0.0054 },
      { z: 0.16, y: 0.079, rx: 0.0125, ry: 0.0044 },
      { z: 0.17, y: 0.0768, rx: 0.006, ry: 0.003 },
    ],
    {
      radial: 20,
      warna: (theta, v) =>
        campurC('#eda03e', '#d97e18', mulus(0.4, -0.8, Math.sin(theta))).lerp(
          C('#f2bd72'),
          mulus(0.8, 1, v) * 0.6,
        ),
    },
  );
  const detailParuh: Bagian[] = [{ geo: paruhAtas }, { geo: paruhBawah }];
  for (const s of [-1, 1]) {
    // Lubang hidung lonjong gelap di pangkal paruh atas.
    detailParuh.push({
      geo: new THREE.SphereGeometry(1, 12, 8),
      m: matriks([s * 0.0082, 0.1028, 0.128], [-0.3, s * 0.3, 0], [0.0026, 0.0009, 0.0055]),
      warna: '#a8641c',
    });
    // Garis mulut tipis di sisi paruh.
    detailParuh.push({
      geo: tabung(
        [
          [s * 0.0175, 0.0895, 0.114],
          [s * 0.0205, 0.087, 0.136],
          [s * 0.018, 0.0835, 0.156],
          [s * 0.013, 0.0805, 0.17],
        ],
        (u) => {
          const r = lerp(0.0016, 0.001, u);
          return [r, r * 0.7];
        },
        { seg: 12, radial: 6, warna: () => C('#a55a10') },
      ),
    });
  }
  const paruh = gabung(detailParuh);

  // Mata hitam menonjol + highlight putih kecil.
  const mataBagian: Bagian[] = [];
  for (const s of [-1, 1]) {
    mataBagian.push({
      geo: new THREE.SphereGeometry(0.0064, 16, 12),
      m: matriks([s * 0.029, 0.123, 0.083], [0, s * 0.5, 0], [0.8, 1, 1]),
      warna: '#14100c',
    });
    mataBagian.push({
      geo: new THREE.SphereGeometry(0.0017, 8, 6),
      m: matriks([s * 0.0325, 0.1268, 0.088]),
      warna: '#ffffff',
    });
  }
  const mata = gabung(mataBagian);

  // Ekor kipas bilah naik di rump.
  const ekorBagian: Bagian[] = [];
  for (let i = 0; i < 7; i++) {
    const u = (i - 3) / 3;
    ekorBagian.push({
      geo: bilahBulu(0.085 - Math.abs(u) * 0.014, 0.034, 0.01, pal.sayapA, pal.primer),
      m: matriks([u * 0.026, 0.172 + (1 - Math.abs(u)) * 0.008, -0.126], [0.36 - Math.abs(u) * 0.08, u * 0.26, u * 0.16]),
    });
  }
  const ekor = gabung(ekorBagian);

  const hasil: GeometriBebek = {
    badan: badanPenuh,
    leherKepala,
    paruh,
    mata,
    sayapKiri: buatSayap(-1, pal),
    sayapKanan: buatSayap(1, pal),
    ekor,
    kaki: buatKaki(),
  };
  cacheBebek.set(warna, hasil);
  return hasil;
}

export function Bebek({
  posisi = [0, 0, 0],
  rotasiY = 0,
  skala = 1,
  frame = 0,
  fps = 30,
  mode = 'diam',
  warna = 'putih',
}: BebekProps) {
  const t = frame / fps;
  const geo = geometriBebek(warna);

  // Gerak per mode (semua fungsi frame → deterministik).
  let badanY = 0;
  let badanRotX = 0;
  let badanRotZ = 0;
  let kepalaRotX = 0;
  let kepalaRotY = 0;
  let kepalaZ = 0;
  let kakiKiri = 0;
  let kakiKanan = 0;
  let sayapKepak = 0;
  const langkah = t * Math.PI * 2 * 2.2; // langkah jalan ±2,2 Hz

  if (mode === 'jalan') {
    badanY = Math.abs(Math.sin(langkah)) * 0.012;
    badanRotZ = Math.sin(langkah) * 0.085; // goyang bebek (waddle)
    badanRotX = Math.sin(langkah * 2) * 0.02;
    kepalaZ = Math.sin(langkah) * 0.014; // kepala menyentak maju-mundur
    kepalaRotX = Math.sin(langkah) * 0.05;
    kakiKiri = Math.sin(langkah) * 0.72;
    kakiKanan = Math.sin(langkah + Math.PI) * 0.72;
    sayapKepak = Math.max(0, Math.sin(langkah * 0.5)) * 0.16;
  } else if (mode === 'berenang') {
    badanY = -0.058 + Math.sin(t * 2.4) * 0.008; // perut terendam, punggung di atas air
    badanRotZ = Math.sin(t * 1.7) * 0.04;
    badanRotX = Math.sin(t * 2.1) * 0.025;
    kepalaRotY = Math.sin(t * 0.9) * 0.22;
    kepalaRotX = Math.sin(t * 1.3) * 0.04;
    kakiKiri = Math.sin(t * Math.PI * 2 * 1.6) * 0.85; // kayuh di bawah air
    kakiKanan = Math.sin(t * Math.PI * 2 * 1.6 + Math.PI) * 0.85;
  } else if (mode === 'matuk') {
    // Patukan tajam: diam sebentar, lalu kepala menyambar ke bawah-depan.
    const fase = (t * 1.15) % 1;
    const sambar = fase < 0.45 ? Math.pow(Math.sin((fase / 0.45) * Math.PI), 1.6) : 0;
    kepalaRotX = sambar * 1.02;
    kepalaZ = sambar * 0.035;
    badanRotX = sambar * 0.2;
    badanY = -0.058 + Math.sin(t * 2.4) * 0.007;
    kakiKiri = Math.sin(t * Math.PI * 2 * 1.6) * 0.65;
    kakiKanan = Math.sin(t * Math.PI * 2 * 1.6 + Math.PI) * 0.65;
  } else {
    // diam: napas pelan + kepala menoleh sesekali
    badanY = Math.sin(t * 2.0) * 0.003;
    kepalaRotY = Math.sin(t * 0.55) * 0.35;
    kepalaRotX = Math.sin(t * 1.1) * 0.035;
  }
  const ekorGoyang = Math.sin(t * (mode === 'jalan' ? 9 : 5)) * 0.13;

  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skala}>
      <group position={[0, badanY, 0]} rotation={[badanRotX, 0, badanRotZ]}>
        <mesh geometry={geo.badan} material={matBulu()} castShadow receiveShadow />
        <mesh
          geometry={geo.ekor}
          material={matBilah()}
          rotation={[0, ekorGoyang, 0]}
          castShadow
        />
        {/* sayap berlapis di flank, mengepak halus saat jalan */}
        <group position={[-0.05, 0.192, -0.012]} rotation={[0, 0, sayapKepak]}>
          <mesh geometry={geo.sayapKiri} material={matBilah()} castShadow />
        </group>
        <group position={[0.05, 0.192, -0.012]} rotation={[0, 0, -sayapKepak]}>
          <mesh geometry={geo.sayapKanan} material={matBilah()} castShadow />
        </group>
        {/* leher-S + kepala + paruh (pivot pangkal leher untuk mematuk) */}
        <group position={[0, 0.168, 0.076 + kepalaZ]} rotation={[kepalaRotX, kepalaRotY, 0]}>
          <mesh geometry={geo.leherKepala} material={matBulu()} castShadow />
          <mesh geometry={geo.paruh} material={matParuhKaki()} castShadow />
          <mesh geometry={geo.mata} material={matMata()} />
        </group>
        {/* kaki oranye berselaput, pivot di pinggul */}
        <group position={[-0.042, 0.086, -0.004]} rotation={[kakiKiri, 0, 0.05]}>
          <mesh geometry={geo.kaki} material={matParuhKaki()} castShadow />
        </group>
        <group position={[0.042, 0.086, -0.004]} rotation={[kakiKanan, 0, -0.05]}>
          <mesh geometry={geo.kaki} material={matParuhKaki()} castShadow />
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* KeongMas — keong mas KECIL wajar (QC-7): skala=1 tinggi total       */
/* ±0,05 m, cangkang spiral cokelat berulir nyata Ø±0,048 m (jauh      */
/* lebih kecil dari kepala bebek), tubuh lunak abu-cokelat berlendir,  */
/* dua antena panjang lentur + sepasang palp pendek, TANPA capit,      */
/* mata titik di pangkal antena. Telur merah muda di samping cangkang. */
/* ------------------------------------------------------------------ */

export interface KeongMasProps {
  posisi?: Vec3;
  rotasiY?: number;
  skala?: number | Vec3;
  frame?: number;
  fps?: number;
  /** Tampilkan kelompok telur pink di samping cangkang. Default false. */
  telur?: boolean;
}

interface GeometriKeong {
  cangkang: THREE.BufferGeometry;
  tubuh: THREE.BufferGeometry;
  antenaKiri: THREE.BufferGeometry;
  antenaKanan: THREE.BufferGeometry;
  telur: THREE.BufferGeometry;
}

let cacheKeong: GeometriKeong | null = null;

function geometriKeong(): GeometriKeong {
  if (cacheKeong) return cacheKeong;

  /* Cangkang: tabung mengikuti spiral logaritmik 2,6 putaran di bidang
     YZ, radius tabung membesar ke mulut cangkang, permukaan berusuk
     garis pertumbuhan. Mulut (aperture) gelap berbibir krem. */
  const putaran = 2.6;
  const phiAkhir = -2.2; // mulut cangkang di bawah-belakang, menghadap bawah-depan
  const pusatSpiral: Vec3 = [0, 0.0265, -0.003];
  const titikSpiral: Vec3[] = [];
  const jumlahTitik = 42;
  for (let i = 0; i < jumlahTitik; i++) {
    const u = i / (jumlahTitik - 1);
    const phi = phiAkhir - (1 - u) * putaran * Math.PI * 2;
    const r = 0.0016 + 0.0098 * Math.pow(u, 1.25);
    titikSpiral.push([
      pusatSpiral[0] - (1 - u) * 0.005,
      pusatSpiral[1] + Math.sin(phi) * r,
      pusatSpiral[2] + Math.cos(phi) * r,
    ]);
  }
  const radiusCangkang = (u: number): [number, number] => {
    const r = 0.0016 + 0.0115 * Math.pow(u, 1.3);
    return [r * 0.92, r]; // sedikit pipih menyamping
  };
  const ulir = tabung(titikSpiral, radiusCangkang, {
    seg: 150,
    radial: 20,
    uUlang: 9,
    gelombang: (u) => 1 + 0.008 * Math.sin(u * putaran * Math.PI * 2 * 5),
    warna: (u, theta) => {
      let c = campurC('#77502c', '#9c6f3e', Math.pow(u, 1.4));
      c = c.lerp(C('#c09a62'), mulus(0.86, 1, u) * 0.5); // dekat bibir lebih terang
      return c;
    },
  });
  // Mulut cangkang: cakram gelap + bibir (peristom) krem mengikuti arah ujung spiral.
  const ujung = new THREE.Vector3(...titikSpiral[jumlahTitik - 1]);
  const sebelum = new THREE.Vector3(...titikSpiral[jumlahTitik - 4]);
  const arahMulut = ujung.clone().sub(sebelum).normalize();
  const kuaternionMulut = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    arahMulut,
  );
  const rMulut = radiusCangkang(1)[1];
  const matMulut = new THREE.Matrix4().compose(
    ujung.clone().addScaledVector(arahMulut, 0.0012),
    kuaternionMulut,
    new THREE.Vector3(rMulut * 0.94, rMulut * 1.04, 1),
  );
  const matBibir = new THREE.Matrix4().compose(
    ujung.clone().addScaledVector(arahMulut, 0.0018),
    kuaternionMulut,
    new THREE.Vector3(0.94, 1.04, 1),
  );
  const cangkang = gabung([
    { geo: ulir },
    { geo: new THREE.CircleGeometry(1, 24), m: matMulut, warna: '#2c1c10' },
    {
      geo: new THREE.TorusGeometry(rMulut, 0.0012, 10, 28),
      m: matBibir,
      warna: '#b8935e',
    },
  ]);

  /* Tubuh lunak abu-cokelat: telapak lebar pipih, mantel di bawah
     cangkang, kepala menjulur, palp pendek, mata titik. */
  const corak = (dasar: string, gelap: string) => (x: number, y: number, z: number) => {
    const n =
      0.5 +
      0.28 * Math.sin(x * 420 + z * 260) +
      0.22 * Math.sin(z * 640 - y * 380 + x * 180);
    return campurC(dasar, gelap, clamp01(n));
  };
  const telapak = loft(
    [
      { z: -0.027, y: 0.004, rx: 0.004, ry: 0.0026 },
      { z: -0.02, y: 0.0045, rx: 0.012, ry: 0.0034 },
      { z: -0.006, y: 0.0048, rx: 0.0125, ry: 0.0038 },
      { z: 0.01, y: 0.0048, rx: 0.0135, ry: 0.0038 },
      { z: 0.024, y: 0.0045, rx: 0.0115, ry: 0.0034 },
      { z: 0.033, y: 0.004, rx: 0.006, ry: 0.0026 },
    ],
    {
      radial: 22,
      uUlang: 3,
      vUlang: 3,
      warna: (_t, _v, x, y, z) => corak('#a5937d', '#7c6a55')(x, y, z),
    },
  );
  const badanKeong = loft(
    [
      { z: -0.025, y: 0.009, rx: 0.003, ry: 0.003 },
      { z: -0.017, y: 0.011, rx: 0.0105, ry: 0.0075 },
      { z: -0.004, y: 0.013, rx: 0.0125, ry: 0.009 },
      { z: 0.01, y: 0.0135, rx: 0.0115, ry: 0.0088 },
      { z: 0.023, y: 0.014, rx: 0.0098, ry: 0.0082 },
      { z: 0.034, y: 0.0135, rx: 0.0075, ry: 0.007 },
      { z: 0.041, y: 0.012, rx: 0.0032, ry: 0.004 },
    ],
    {
      radial: 24,
      uUlang: 3,
      vUlang: 3,
      warna: (theta, _v, x, y, z) => {
        let c = corak('#9a8a76', '#6f5f4f')(x, y, z);
        c = c.lerp(C('#a08b74'), mulus(-0.2, -1, Math.sin(theta)) * 0.5);
        return c;
      },
    },
  );
  const mantel = cat(
    new THREE.SphereGeometry(1, 20, 14),
    corak('#86755f', '#5d4e3e'),
  );
  const bagianTubuh: Bagian[] = [
    { geo: telapak },
    { geo: badanKeong },
    { geo: mantel, m: matriks([0, 0.013, -0.003], [0.15, 0, 0], [0.01, 0.0065, 0.012]) },
  ];
  for (const s of [-1, 1]) {
    // Palp labial pendek di depan mulut (bukan capit).
    bagianTubuh.push({
      geo: tabung(
        [
          [s * 0.004, 0.012, 0.037],
          [s * 0.0058, 0.0095, 0.043],
          [s * 0.0068, 0.007, 0.047],
        ],
        (u) => {
          const r = lerp(0.0016, 0.0009, u);
          return [r, r];
        },
        { seg: 10, radial: 8, warna: (u) => campurC('#7d6a58', '#a08b74', u) },
      ),
    });
    // Mata titik hitam di pangkal antena panjang.
    bagianTubuh.push({
      geo: new THREE.SphereGeometry(0.00145, 10, 8),
      m: matriks([s * 0.0078, 0.021, 0.033]),
      warna: '#17120d',
    });
  }
  const tubuh = gabung(bagianTubuh);

  // Antena panjang lentur (pivot pangkal, digoyang animasi).
  const buatAntena = (s: 1 | -1) =>
    tabung(
      [
        [0, 0, 0],
        [s * 0.004, 0.012, 0.006],
        [s * 0.009, 0.024, 0.009],
        [s * 0.015, 0.033, 0.007],
        [s * 0.02, 0.037, 0.002],
      ],
      (u) => {
        const r = lerp(0.00145, 0.0006, Math.pow(u, 0.8));
        return [r, r];
      },
      {
        seg: 22,
        radial: 8,
        warna: (u) => campurC('#6f5c48', '#b09a80', u * 0.8),
      },
    );

  // Kelompok telur pink rapat di samping cangkang.
  const bagianTelur: Bagian[] = [];
  for (let i = 0; i < 22; i++) {
    const a = i * 2.39996;
    const rr = 0.0015 + (i % 4) * 0.0019;
    bagianTelur.push({
      geo: new THREE.SphereGeometry(0.0018, 10, 8),
      m: matriks([
        0.022 + Math.cos(a) * rr,
        0.0026 + Math.floor(i / 8) * 0.0034,
        0.008 + Math.sin(a) * rr * 1.6,
      ]),
      warna: i % 3 === 0 ? '#ff8fab' : '#ff6f97',
    });
  }

  cacheKeong = {
    cangkang,
    tubuh,
    antenaKiri: buatAntena(-1),
    antenaKanan: buatAntena(1),
    telur: gabung(bagianTelur),
  };
  return cacheKeong;
}

export function KeongMas({
  posisi = [0, 0, 0],
  rotasiY = 0,
  skala = 1,
  frame = 0,
  fps = 30,
  telur = false,
}: KeongMasProps) {
  const t = frame / fps;
  const geo = geometriKeong();
  const goyangAntena = Math.sin(t * 2.6) * 0.1;
  const goyangAntena2 = Math.sin(t * 2.6 + 1.3) * 0.1;
  const rockCangkang = Math.sin(t * 1.4) * 0.025;

  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skala}>
      <mesh geometry={geo.tubuh} material={matTubuhKeong()} castShadow receiveShadow />
      {/* cangkang miring alami: sumbu spiral sedikit rebah */}
      <group rotation={[0.04, -0.12, 0.08 + rockCangkang]}>
        <mesh geometry={geo.cangkang} material={matCangkang()} castShadow receiveShadow />
      </group>
      <group position={[-0.006, 0.02, 0.033]} rotation={[goyangAntena2, 0, 0.08 + goyangAntena]}>
        <mesh geometry={geo.antenaKiri} material={matTubuhKeong()} castShadow />
      </group>
      <group position={[0.006, 0.02, 0.033]} rotation={[goyangAntena, 0, -0.08 - goyangAntena2]}>
        <mesh geometry={geo.antenaKanan} material={matTubuhKeong()} castShadow />
      </group>
      {telur && (
        <mesh
          geometry={geo.telur}
          material={material(
            'telur-keong',
            () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }),
          )}
          castShadow
        />
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Tekstur prosedural (canvas) — anyaman karung, serat kayu, batu,     */
/* gabah. Dibuat sekali (singleton), tanpa aset eksternal.             */
/* ------------------------------------------------------------------ */

function acakBenih(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const teksturCache = new Map<string, THREE.CanvasTexture>();
function teksturProsedural(
  nama: string,
  ukuran: number,
  gambar: (ctx: CanvasRenderingContext2D, s: number, rand: () => number) => void,
  ulang: [number, number] = [1, 1],
): THREE.CanvasTexture | undefined {
  if (typeof document === 'undefined') return undefined;
  const ada = teksturCache.get(nama);
  if (ada) return ada;
  const kanvas = document.createElement('canvas');
  kanvas.width = ukuran; kanvas.height = ukuran;
  const ctx = kanvas.getContext('2d');
  if (!ctx) return undefined;
  gambar(ctx, ukuran, acakBenih(nama.length * 7919 + ukuran));
  const tex = new THREE.CanvasTexture(kanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(ulang[0], ulang[1]);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  teksturCache.set(nama, tex);
  return tex;
}

/** Anyaman goni/plastik karung: pita vertikal-horizontal berselang-seling. */
const teksturAnyaman = () =>
  teksturProsedural('anyaman-karung', 256, (ctx, s, rand) => {
    ctx.fillStyle = '#b9905a'; ctx.fillRect(0, 0, s, s);
    const sel = 16;
    for (let y = 0; y < s / sel; y++) {
      for (let x = 0; x < s / sel; x++) {
        const tegak = (x + y) % 2 === 0;
        const terang = 0.82 + rand() * 0.36;
        const r = Math.round(205 * terang), g = Math.round(168 * terang), b = Math.round(105 * terang);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x * sel + 1, y * sel + 1, sel - 2, sel - 2);
        // serat searah pita
        ctx.strokeStyle = 'rgba(120,86,40,0.35)';
        ctx.lineWidth = 1;
        for (let k = 2; k < sel - 1; k += 3) {
          ctx.beginPath();
          if (tegak) { ctx.moveTo(x * sel + k, y * sel + 1); ctx.lineTo(x * sel + k, y * sel + sel - 1); }
          else { ctx.moveTo(x * sel + 1, y * sel + k); ctx.lineTo(x * sel + sel - 1, y * sel + k); }
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,240,200,0.18)';
        if (tegak) ctx.fillRect(x * sel + 2, y * sel + 1, 3, sel - 2);
        else ctx.fillRect(x * sel + 1, y * sel + 2, sel - 2, 3);
      }
    }
    // noda tanah & serat lepas
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(90,64,30,0.20)' : 'rgba(240,220,170,0.20)';
      ctx.fillRect(rand() * s, rand() * s, 1 + rand() * 5, 1);
    }
  }, [6, 4]);

/** Serat kayu gagang: garis memanjang + mata kayu. */
const teksturKayu = () =>
  teksturProsedural('kayu-gagang', 256, (ctx, s, rand) => {
    ctx.fillStyle = '#96683a'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      const x = rand() * s;
      ctx.strokeStyle = rand() > 0.45 ? 'rgba(70,42,16,0.45)' : 'rgba(214,170,110,0.40)';
      ctx.lineWidth = 0.6 + rand() * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, -4);
      ctx.bezierCurveTo(x + (rand() - 0.5) * 14, s * 0.33, x + (rand() - 0.5) * 14, s * 0.66, x + (rand() - 0.5) * 8, s + 4);
      ctx.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const x = rand() * s, y = rand() * s;
      for (let r = 7; r > 1; r -= 2) {
        ctx.strokeStyle = 'rgba(60,36,14,0.55)';
        ctx.beginPath(); ctx.ellipse(x, y, r * 0.7, r * 1.5, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }, [2, 1]);

/** Permukaan batu: bercak abu-cokelat + retak halus. */
const teksturBatu = () =>
  teksturProsedural('batu-jalan', 256, (ctx, s, rand) => {
    ctx.fillStyle = '#8d8478'; ctx.fillRect(0, 0, s, s);
    const warna = ['#7a7163', '#9c9282', '#6d6355', '#a89a86', '#84776a'];
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = warna[Math.floor(rand() * warna.length)];
      ctx.globalAlpha = 0.25 + rand() * 0.5;
      ctx.beginPath();
      ctx.ellipse(rand() * s, rand() * s, 3 + rand() * 20, 2 + rand() * 12, rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(52,46,38,0.5)';
    for (let i = 0; i < 26; i++) {
      let x = rand() * s, y = rand() * s;
      ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rand() - 0.5) * 42; y += (rand() - 0.5) * 42; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,235,0.25)' : 'rgba(40,34,26,0.30)';
      ctx.fillRect(rand() * s, rand() * s, 1.4, 1.4);
    }
  }, [1, 1]);

/** Gundukan gabah: butir-butir lonjong emas rapat. */
const teksturGabah = () =>
  teksturProsedural('gabah', 256, (ctx, s, rand) => {
    ctx.fillStyle = '#c9973a'; ctx.fillRect(0, 0, s, s);
    const warna = ['#eec25a', '#dfae3e', '#f4d67c', '#cf9a30', '#e8bc4e'];
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = warna[Math.floor(rand() * warna.length)];
      ctx.save();
      ctx.translate(rand() * s, rand() * s);
      ctx.rotate(rand() * Math.PI);
      ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 1.9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(140,96,24,0.45)'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke();
      ctx.restore();
    }
  }, [3, 2]);

/** Bayangan kontak lunak (elips gelap transparan di tanah). */
export function BayanganKontak({
  posisi = [0, 0.006, 0], radius = 0.4, skalaZ = 0.78, pekat = 0.3,
}: { posisi?: Vec3; radius?: number; skalaZ?: number; pekat?: number }) {
  return (
    <mesh position={posisi} rotation={[-Math.PI / 2, 0, 0]} scale={[1, skalaZ, 1]} renderOrder={1}>
      <circleGeometry args={[radius, 26]} />
      <meshBasicMaterial color="#1d1408" transparent opacity={pekat} depthWrite={false} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* KarungGabah — profil lathe menggembung (alas rata, perut, bahu,     */
/* leher terjepit), anyaman prosedural, jahitan samping, tambalan,     */
/* leher terikat tali rami + simpul, mulut terlipat terbuka dengan     */
/* gabah menggunduk & butir terlihat. `terbuka=false`: leher diikat    */
/* tertutup berjumbai (karung siap angkut). Tinggi penuh ±1,0 satuan   */
/* (±sepinggang karakter 2,18). API lama (isi) dipertahankan.          */
/* ------------------------------------------------------------------ */

export interface KarungGabahProps {
  posisi?: Vec3;
  rotasiY?: number;
  skala?: number | Vec3;
  /** Keterisian 0..1: gundukan gabah & gembung karung. Default 1 (penuh). */
  isi?: number;
  /** true = mulut terbuka gabah terlihat (default); false = diikat tertutup. */
  terbuka?: boolean;
}

export function KarungGabah({ posisi = [0, 0, 0], rotasiY = 0, skala = 1, isi = 1, terbuka = true }: KarungGabahProps) {
  const f = clamp01(isi);
  const tinggi = lerp(0.48, 0.76, f);
  const r = lerp(0.25, 0.34, f); // jari-jari perut
  const anyaman = teksturAnyaman();
  const gabahTex = teksturGabah();

  // Profil lathe: alas rata → perut menggembung → bahu → leher terjepit → mulut.
  const profil = useMemo(() => {
    const titik: Array<[number, number]> = [
      [0.001, 0.005], [r * 0.62, 0.005], [r * 0.9, 0.03], [r * 1.0, tinggi * 0.16],
      [r * 1.04, tinggi * 0.36], [r * 1.0, tinggi * 0.56], [r * 0.9, tinggi * 0.74],
      [r * 0.72, tinggi * 0.88], [r * 0.55, tinggi * 0.96],
    ];
    if (terbuka) {
      titik.push([r * 0.62, tinggi + 0.05], [r * 0.74, tinggi + 0.11], [r * 0.76, tinggi + 0.15]);
    } else {
      titik.push([r * 0.42, tinggi + 0.1], [r * 0.3, tinggi + 0.2], [r * 0.13, tinggi + 0.28], [0.001, tinggi + 0.31]);
    }
    return titik.map(([x, y]) => new THREE.Vector2(x, y));
  }, [r, tinggi, terbuka]);

  // Butir gabah lepas di permukaan gundukan + tumpahan di kaki karung.
  const butir = useMemo(() => {
    const rand = acakBenih(20261222);
    const diMulut = Array.from({ length: 80 }, () => {
      const a = rand() * Math.PI * 2;
      const rr = Math.sqrt(rand()) * r * 0.62;
      return {
        pos: [Math.cos(a) * rr, tinggi + 0.1 + f * 0.07 - (rr / (r * 0.72)) ** 2 * 0.055, Math.sin(a) * rr * 0.88] as Vec3,
        rot: [rand() * 0.9 - 0.45, rand() * Math.PI, rand() * 0.9 - 0.45] as Vec3,
        warna: ['#eec25a', '#dfae3e', '#f4d67c', '#cf9a30'][Math.floor(rand() * 4)],
      };
    });
    const tumpah = Array.from({ length: 34 }, () => {
      const a = -0.7 + rand() * 1.5; // condong ke depan (+Z)
      const rr = r * (1.02 + rand() * 0.75);
      return {
        pos: [Math.sin(a) * rr, 0.016 + rand() * 0.012, Math.cos(a) * rr] as Vec3,
        rot: [Math.PI / 2 + (rand() - 0.5) * 0.5, rand() * Math.PI, 0] as Vec3,
        warna: ['#eec25a', '#dfae3e', '#f4d67c'][Math.floor(rand() * 3)],
      };
    });
    return { diMulut, tumpah };
  }, [r, tinggi, f]);

  // Ujung tali rami menjuntai dari simpul di leher.
  const taliJuntai = useMemo(() => [0.09, -0.05].map((geser, i) => {
    const kurva = new THREE.CatmullRomCurve3([
      new THREE.Vector3(geser * 0.4, tinggi * 0.97, r * 0.52),
      new THREE.Vector3(geser, tinggi * 0.86, r * 0.82),
      new THREE.Vector3(geser * 1.5 + (i ? -0.03 : 0.04), tinggi * 0.7, r * 0.94),
    ]);
    return new THREE.TubeGeometry(kurva, 10, 0.014, 6, false);
  }), [r, tinggi]);

  const bahanKarung = (
    <meshStandardMaterial map={anyaman} bumpMap={anyaman} bumpScale={0.6} color="#f7ead0" roughness={0.96} />
  );

  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skala}>
      <BayanganKontak radius={r * 1.32} pekat={0.34} />
      {/* badan miring sangat tipis + pipih depan-belakang agar tidak silinder sempurna */}
      <group rotation={[0.012, 0, 0.028]} scale={[1, 1, 0.88]}>
        <mesh castShadow receiveShadow>
          <latheGeometry args={[profil, 30]} />
          {bahanKarung}
        </mesh>
        {/* garis warna pudar khas karung (dua pita tipis di bahu) */}
        {[0.8, 0.845].map((u) => (
          <mesh key={u} position={[0, tinggi * u, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r * (u === 0.8 ? 0.84 : 0.79), 0.006, 6, 34]} />
            <meshStandardMaterial color="#6b968a" roughness={0.95} />
          </mesh>
        ))}
        {/* jahitan alas */}
        <mesh position={[0, 0.045, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r * 0.94, 0.01, 6, 34]} />
          <meshStandardMaterial color="#8a683c" roughness={1} />
        </mesh>
        {/* jahitan samping: setik putus-putus mengikuti profil, condong ke depan */}
        {Array.from({ length: 13 }, (_, i) => {
          const u = 0.06 + (i / 12) * 0.86;
          const rr = r * (1.03 - Math.max(0, u - 0.55) * 0.85);
          const sudut = 0.62;
          return (
            <mesh
              key={i}
              position={[Math.sin(sudut) * rr, tinggi * u, Math.cos(sudut) * rr]}
              rotation={[0.25, sudut, 0.5]}
            >
              <boxGeometry args={[0.014, 0.045, 0.014]} />
              <meshStandardMaterial color="#6e4f24" roughness={1} />
            </mesh>
          );
        })}
        {/* tambalan kain di perut depan-kiri + setik kelilingnya */}
        <group position={[-r * 0.42, tinggi * 0.44, r * 0.9]} rotation={[-0.1, -0.42, 0.06]}>
          <mesh castShadow>
            <boxGeometry args={[0.21, 0.17, 0.016]} />
            <meshStandardMaterial map={anyaman} color="#b7c4a8" roughness={0.97} />
          </mesh>
          {Array.from({ length: 18 }, (_, i) => {
            const sisi = Math.floor(i / 5);
            const t = (i % 5) / 4 - 0.5;
            const p: Vec3 = sisi === 0 ? [t * 0.19, 0.075, 0.012]
              : sisi === 1 ? [t * 0.19, -0.075, 0.012]
              : sisi === 2 ? [-0.095, t * 0.15, 0.012] : [0.095, t * 0.15, 0.012];
            return (
              <mesh key={i} position={p} rotation={[0, 0, sisi < 2 ? 0.5 : 0.5 + Math.PI / 2]}>
                <boxGeometry args={[0.012, 0.032, 0.01]} />
                <meshStandardMaterial color="#5d4420" roughness={1} />
              </mesh>
            );
          })}
        </group>

        {/* ikatan tali rami di leher: 3 lilitan + simpul */}
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0, tinggi * (0.945 + i * 0.028), 0]} rotation={[Math.PI / 2 + (i - 1) * 0.05, 0, 0]} castShadow>
            <torusGeometry args={[r * 0.56, 0.017, 7, 30]} />
            <meshStandardMaterial color={i === 1 ? '#9a743f' : '#b08a4e'} roughness={1} />
          </mesh>
        ))}
        <mesh position={[0.02, tinggi * 0.97, r * 0.55]} rotation={[0.5, 0.3, 0.7]} castShadow>
          <torusGeometry args={[0.038, 0.016, 7, 16]} />
          <meshStandardMaterial color="#a37c42" roughness={1} />
        </mesh>
        {taliJuntai.map((geo, i) => (
          <mesh key={i} geometry={geo} castShadow>
            <meshStandardMaterial color="#a37c42" roughness={1} />
          </mesh>
        ))}

        {terbuka ? (
          <>
            {/* lipatan mulut tergulung keluar */}
            <mesh position={[0, tinggi + 0.145, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[r * 0.73, 0.042, 9, 32]} />
              <meshStandardMaterial map={anyaman} color="#f2e2c2" roughness={0.97} />
            </mesh>
            {/* dinding dalam gelap */}
            <mesh position={[0, tinggi + 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[r * 0.7, 26]} />
              <meshStandardMaterial color="#5d4423" roughness={1} />
            </mesh>
            {/* gundukan gabah sampai mulut + butir lepas di atasnya */}
            {f > 0.04 && (
              <>
                <mesh position={[0, tinggi + 0.045 + f * 0.045, 0]} scale={[r * 0.7, 0.085 + f * 0.075, r * 0.7]} castShadow receiveShadow>
                  <sphereGeometry args={[1, 24, 14]} />
                  <meshStandardMaterial map={gabahTex} bumpMap={gabahTex} bumpScale={0.8} color="#fff3cf" roughness={0.92} />
                </mesh>
                {butir.diMulut.map((b, i) => (
                  <mesh key={i} position={b.pos} rotation={b.rot} scale={[0.011, 0.034, 0.011]} castShadow>
                    <sphereGeometry args={[1, 7, 5]} />
                    <meshStandardMaterial color={b.warna} roughness={0.85} />
                  </mesh>
                ))}
              </>
            )}
          </>
        ) : (
          /* jumbai kain di atas ikatan (karung tertutup) */
          <group position={[0, tinggi + 0.24, 0]}>
            {[0, 1, 2, 3, 4].map((i) => (
              <mesh
                key={i}
                position={[Math.cos(i * 1.26) * r * 0.14, 0.03, Math.sin(i * 1.26) * r * 0.14]}
                rotation={[Math.sin(i * 1.26) * 0.55, 0, Math.cos(i * 1.26) * 0.55]}
                scale={[r * 0.16, 0.09, r * 0.16]}
                castShadow
              >
                <sphereGeometry args={[1, 10, 8]} />
                {bahanKarung}
              </mesh>
            ))}
          </group>
        )}
      </group>
      {/* gabah tumpah di tanah depan karung */}
      {f > 0.3 && butir.tumpah.map((b, i) => (
        <mesh key={i} position={b.pos} rotation={b.rot} scale={[0.008, 0.025, 0.008]} castShadow>
          <sphereGeometry args={[1, 7, 5]} />
          <meshStandardMaterial color={b.warna} roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* KandangBebek — pagar bambu keliling + pintu di sisi +X yang bisa    */
/* terbuka (prop `buka` 0..1) + naungan kecil di sudut belakang.       */
/* Ukuran lokal ±3,6 × 2,8, pagar tinggi ±0,85.                        */
/* ------------------------------------------------------------------ */

export interface KandangBebekProps {
  posisi?: Vec3;
  rotasiY?: number;
  skala?: number | Vec3;
  /** Bukaan pintu 0 (tertutup) .. 1 (terbuka lebar ±110°). Default 0. */
  buka?: number;
}

const BAMBU = '#c9a86a';
const BAMBU_TUA = '#a8843f';

const WARNA_BAMBU = ['#c9a86a', '#d9b878', '#b8945a', '#e0c184'];
function TiangBambu({ posisi, tinggi = 0.85, r = 0.035, benih = 0 }: { posisi: Vec3; tinggi?: number; r?: number; benih?: number }) {
  const warna = WARNA_BAMBU[Math.abs(benih) % WARNA_BAMBU.length];
  return (
    <group position={[posisi[0], 0, posisi[2]]}>
      <mesh position={[0, tinggi / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r, r * 1.12, tinggi, 9]} />
        <meshStandardMaterial color={warna} roughness={0.88} />
      </mesh>
      {/* ruas bambu: cincin gelap tipis tiap ±0,28 */}
      {[0.3, 0.58, 0.84].filter((u) => u < tinggi - 0.06).map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r * 1.04, r * 0.22, 5, 12]} />
          <meshStandardMaterial color={BAMBU_TUA} roughness={0.95} />
        </mesh>
      ))}
      {/* ujung potong terang */}
      <mesh position={[0, tinggi + 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[r * 0.92, 10]} />
        <meshStandardMaterial color="#ecd9a8" roughness={1} />
      </mesh>
    </group>
  );
}

/** Ikatan tali ijuk di pertemuan tiang-rel. */
function IkatanTali({ posisi }: { posisi: Vec3 }) {
  return (
    <group position={posisi}>
      {[0, 1].map((i) => (
        <mesh key={i} position={[0, (i - 0.5) * 0.035, 0]} rotation={[Math.PI / 2 + (i ? 0.35 : -0.35), 0, i ? 0.3 : -0.3]}>
          <torusGeometry args={[0.052, 0.011, 5, 14]} />
          <meshStandardMaterial color="#5f4520" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

/** Rel horizontal antara dua titik (rotasi grup yang benar). */
function Rel({ dari, ke, y }: { dari: [number, number]; ke: [number, number]; y: number }) {
  const dx = ke[0] - dari[0];
  const dz = ke[1] - dari[1];
  const panjang = Math.hypot(dx, dz);
  return (
    <group position={[(dari[0] + ke[0]) / 2, y, (dari[1] + ke[1]) / 2]} rotation={[0, Math.atan2(dx, dz), 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.028, 0.028, panjang, 8]} />
        <meshStandardMaterial color={BAMBU_TUA} roughness={0.9} />
      </mesh>
    </group>
  );
}

export function KandangBebek({ posisi = [0, 0, 0], rotasiY = 0, skala = 1, buka = 0 }: KandangBebekProps) {
  const W = 1.8; // setengah lebar (x)
  const D = 1.4; // setengah dalam (z)
  const pintuSetengah = 0.55; // celah pintu di sisi +X: z -0,55..0,55

  // Tiang-tiang vertikal rapat di keliling, kecuali celah pintu.
  const tiang: Vec3[] = [];
  const langkah = 0.24;
  for (let x = -W; x <= W + 0.001; x += langkah) {
    tiang.push([x, 0, -D], [x, 0, D]);
  }
  for (let z = -D + langkah; z <= D - langkah + 0.001; z += langkah) {
    tiang.push([-W, 0, z]);
    if (Math.abs(z) > pintuSetengah) tiang.push([W, 0, z]);
  }

  const sudutPintu = -clamp01(buka) * 1.92; // terbuka ke luar ±110°

  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skala}>
      {tiang.map((p, i) => (
        <TiangBambu key={i} posisi={p} tinggi={0.82 + ((i * 37) % 5) * 0.02} benih={i * 7 + 3} />
      ))}
      {/* tiang sudut & tiang engsel/kunci pintu lebih tebal */}
      {([[-W, -D], [-W, D], [W, -D], [W, D], [W, -pintuSetengah], [W, pintuSetengah]] as const).map(
        ([x, z], i) => (
          <TiangBambu key={`s${i}`} posisi={[x, 0, z]} tinggi={0.95} r={0.05} benih={i * 3 + 1} />
        ),
      )}
      {/* rel horizontal dua tingkat */}
      {[0.32, 0.68].map((y) => (
        <group key={y}>
          <Rel dari={[-W, -D]} ke={[W, -D]} y={y} />
          <Rel dari={[-W, D]} ke={[W, D]} y={y} />
          <Rel dari={[-W, -D]} ke={[-W, D]} y={y} />
          <Rel dari={[W, -D]} ke={[W, -pintuSetengah]} y={y} />
          <Rel dari={[W, pintuSetengah]} ke={[W, D]} y={y} />
        </group>
      ))}

      {/* ikatan tali di sudut & tiang pintu pada kedua tingkat rel */}
      {[0.32, 0.68].map((y) => (
        <group key={y}>
          {([[-W, -D], [-W, D], [W, -D], [W, D], [W, -pintuSetengah], [W, pintuSetengah], [0, -D], [0, D]] as const).map(([x, z], i) => (
            <IkatanTali key={i} posisi={[x, y, z]} />
          ))}
        </group>
      ))}

      {/* pintu bambu: engsel di (W, -pintuSetengah), berayun keluar */}
      <group position={[W, 0, -pintuSetengah]} rotation={[0, sudutPintu, 0]}>
        {[0.18, 0.42, 0.66, 0.9, 1.04].map((z) => (
          <TiangBambu key={z} posisi={[0, 0, z]} tinggi={0.8} r={0.032} />
        ))}
        {[0.3, 0.64].map((y) => (
          <Rel key={y} dari={[0, 0]} ke={[0, pintuSetengah * 2]} y={y} />
        ))}
        {/* palang diagonal pintu */}
        <group position={[0, 0.47, pintuSetengah]} rotation={[0.62, 0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.024, 0.024, 1.28, 8]} />
            <meshStandardMaterial color={BAMBU_TUA} roughness={0.9} />
          </mesh>
        </group>
      </group>

      {/* naungan/shelter kecil di sudut belakang (-X,-Z) */}
      <group position={[-W + 0.65, 0, -D + 0.55]}>
        {([[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.4], [0.5, 0.4]] as const).map(([x, z], i) => (
          <TiangBambu key={i} posisi={[x, 0, z]} tinggi={0.95} r={0.04} />
        ))}
        {/* atap jerami 3 lapis tumpang-tindih + bubungan + rumbai tepi */}
        {[
          { y: 0.94, r: 1.0, warna: '#7d5f2e' },
          { y: 1.06, r: 0.82, warna: '#8a6b35' },
          { y: 1.17, r: 0.6, warna: '#9a7a3e' },
        ].map((lapis, i) => (
          <mesh key={i} position={[0, lapis.y, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 0.78]} castShadow receiveShadow>
            <coneGeometry args={[lapis.r, 0.3, 4]} />
            <meshStandardMaterial color={lapis.warna} roughness={1} flatShading />
          </mesh>
        ))}
        <mesh position={[0, 1.34, 0]} scale={[0.16, 0.07, 0.13]} castShadow>
          <sphereGeometry args={[1, 12, 8]} />
          <meshStandardMaterial color="#6b4f24" roughness={1} />
        </mesh>
        {Array.from({ length: 28 }, (_, i) => {
          const a = (i / 28) * Math.PI * 2;
          const rx = Math.cos(a) * 0.68, rz = Math.sin(a) * 0.53;
          return (
            <mesh key={i} position={[rx, 0.86, rz]} rotation={[rz * 0.5, 0, -rx * 0.5]} castShadow>
              <coneGeometry args={[0.022, 0.17, 5]} />
              <meshStandardMaterial color={i % 2 ? '#a8843f' : '#8a6b35'} roughness={1} />
            </mesh>
          );
        })}
        <BayanganKontak posisi={[0, 0.008, 0]} radius={0.78} pekat={0.26} />
        {/* alas jerami + helai lepas berserakan */}
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[0.62, 0.7, 0.08, 14]} />
          <meshStandardMaterial color="#c9ab68" roughness={1} />
        </mesh>
        {Array.from({ length: 22 }, (_, i) => {
          const a = i * 2.4, rr = 0.18 + (i % 5) * 0.1;
          return (
            <mesh key={i} position={[Math.cos(a) * rr, 0.09, Math.sin(a) * rr * 0.8]}
              rotation={[Math.PI / 2, 0, a + 0.6]} castShadow>
              <cylinderGeometry args={[0.008, 0.008, 0.34, 5]} />
              <meshStandardMaterial color={i % 2 ? '#e6cc8a' : '#c9a85e'} roughness={1} />
            </mesh>
          );
        })}
      </group>
      {/* tempat pakan dekat pintu: ember berbingkai, pakan terlihat, gagang kawat */}
      <group position={[W - 0.45, 0, 0.85]}>
        <BayanganKontak radius={0.27} pekat={0.3} />
        <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.2, 0.15, 0.22, 18]} />
          <meshStandardMaterial color="#3f7fbf" roughness={0.62} />
        </mesh>
        <mesh position={[0, 0.225, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.2, 0.018, 7, 24]} />
          <meshStandardMaterial color="#2f639c" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.2, 0]} scale={[0.175, 0.035, 0.175]} receiveShadow>
          <sphereGeometry args={[1, 18, 10]} />
          <meshStandardMaterial color="#d9b36c" roughness={1} />
        </mesh>
        <mesh position={[0, 0.22, 0]} rotation={[0, 0.5, 0]} castShadow>
          <torusGeometry args={[0.19, 0.009, 6, 24, Math.PI]} />
          <meshStandardMaterial color="#4b5563" roughness={0.45} metalness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* MalaiPadi — rumpun padi: batang, daun melengkung, malai merunduk.   */
/* `matang` 0 = hijau muda, 1 = emas panen. Tinggi lokal ±1,0.         */
/* ------------------------------------------------------------------ */

export interface MalaiPadiProps {
  posisi?: Vec3;
  rotasiY?: number;
  skala?: number | Vec3;
  frame?: number;
  fps?: number;
  /** 0 hijau .. 1 emas. Default 1. */
  matang?: number;
}

export function MalaiPadi({
  posisi = [0, 0, 0],
  rotasiY = 0,
  skala = 1,
  frame = 0,
  fps = 30,
  matang = 1,
}: MalaiPadiProps) {
  const t = frame / fps;
  const m = clamp01(matang);
  const goyang = Math.sin(t * 1.6 + posisi[0] * 1.7 + posisi[2]) * 0.035;
  const warnaBatang = campurWarna('#4da33a', '#c9a83c', m);
  const warnaDaun = campurWarna('#3f9e35', '#b7a03e', m * 0.85);
  const warnaBulir = campurWarna('#8fce5e', '#f0bd2e', m);

  // 5 batang per rumpun, miring keluar; malai = bulir-bulir di lengkung runduk.
  const batang = [-0.5, -0.25, 0, 0.25, 0.5].map((a, i) => ({
    sudut: a,
    tinggi: 0.92 - Math.abs(a) * 0.22 + (i % 2) * 0.05,
    putar: (i / 5) * Math.PI * 2,
  }));

  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skala}>
      <group rotation={[goyang, 0, goyang * 0.7]}>
        {batang.map((b, i) => (
          <group key={i} rotation={[0, b.putar, 0]}>
            <group rotation={[0, 0, b.sudut * 0.55]}>
              <mesh position={[0, b.tinggi / 2, 0]} castShadow>
                <cylinderGeometry args={[0.012, 0.02, b.tinggi, 6]} />
                <meshStandardMaterial color={warnaBatang} roughness={0.9} />
              </mesh>
              {/* daun panjang melengkung keluar */}
              {[0.45, 0.68].map((u, j) => (
                <mesh
                  key={j}
                  position={[0.14, b.tinggi * u, 0]}
                  rotation={[0, j * 2.1, -1.05]}
                  scale={[1, 1, 0.16]}
                  castShadow
                >
                  <coneGeometry args={[0.035, 0.55, 6]} />
                  <meshStandardMaterial color={warnaDaun} roughness={0.9} />
                </mesh>
              ))}
              {/* malai merunduk: bulir mengikuti lengkung ke bawah */}
              {Array.from({ length: 9 }, (_, k) => {
                const u = k / 8;
                const x = Math.sin(u * 1.9) * 0.16;
                const y = b.tinggi + 0.06 - u * u * 0.3;
                return (
                  <mesh
                    key={k}
                    position={[x + (k % 2 ? 0.02 : -0.02), y, (k % 3 - 1) * 0.018]}
                    rotation={[0, 0, -0.5 - u * 0.7]}
                    scale={[0.02, 0.045, 0.02]}
                    castShadow
                  >
                    <sphereGeometry args={[1, 8, 6]} />
                    <meshStandardMaterial color={warnaBulir} roughness={0.8} />
                  </mesh>
                );
              })}
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}


/* ------------------------------------------------------------------ */
/* SapuIjuk — sapu lidi/ijuk detail. Origin di GENGGAMAN tangan,       */
/* gagang sepanjang sumbu Y: ujung atas +0,48, ujung kipas -1,24       */
/* (total ±1,72, seukuran sapu vs karakter 2,18 — terbaca dari jauh).  */
/* Gagang kayu bertekstur serat + lilitan rotan di genggaman, ikatan   */
/* ijuk berlapis tali menyilang + simpul, kipas ±105 helai lidi        */
/* melengkung 3 lapis kedalaman, ujung tidak rata.                     */
/* ------------------------------------------------------------------ */

export interface SapuIjukProps {
  posisi?: Vec3;
  rotasiY?: number;
  /** Rotasi bebas [x,y,z] (menimpa rotasiY bila diisi). */
  rotasi?: Vec3;
  skala?: number | Vec3;
}

export function SapuIjuk({ posisi = [0, 0, 0], rotasiY = 0, rotasi, skala = 1 }: SapuIjukProps) {
  const kayu = teksturKayu();

  // Satu helai lidi melengkung (geometri bersama, dipakai semua helai).
  const helaiGeo = useMemo(() => {
    const kurva = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.012, -0.16, 0),
      new THREE.Vector3(0.04, -0.32, 0),
      new THREE.Vector3(0.085, -0.46, 0),
    ]);
    return new THREE.TubeGeometry(kurva, 7, 0.0072, 5, false);
  }, []);

  const helai = useMemo(() => {
    const rand = acakBenih(777001);
    const warna = ['#a8743a', '#c49a58', '#8a5a2b', '#d9b36c', '#6e4520'];
    const daftar: Array<{ pos: Vec3; rotZ: number; rotX: number; panjang: number; warna: string }> = [];
    // 3 lapis kedalaman; lapis tengah paling lebar & panjang.
    const lapis = [
      { z: -0.05, jumlah: 32, sebar: 0.46, panjang: 0.94 },
      { z: 0, jumlah: 40, sebar: 0.54, panjang: 1.0 },
      { z: 0.05, jumlah: 32, sebar: 0.46, panjang: 0.96 },
    ];
    for (const l of lapis) {
      for (let i = 0; i < l.jumlah; i++) {
        const u = l.jumlah === 1 ? 0 : (i / (l.jumlah - 1)) * 2 - 1; // -1..1
        daftar.push({
          pos: [u * 0.035 + (rand() - 0.5) * 0.012, -0.8 - Math.abs(u) * 0.015, l.z + (rand() - 0.5) * 0.02],
          rotZ: u * l.sebar + (rand() - 0.5) * 0.05,
          rotX: (rand() - 0.5) * 0.14,
          panjang: l.panjang * (0.92 + rand() * 0.16) * (1 - Math.abs(u) * 0.07),
          warna: warna[Math.floor(rand() * warna.length)],
        });
      }
    }
    return daftar;
  }, []);

  // Tali simpul menjuntai dari ikatan.
  const taliIkatan = useMemo(() => [1, -1].map((s) => {
    const kurva = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.05, -0.7, 0.045),
      new THREE.Vector3(s * 0.1, -0.82, 0.07),
      new THREE.Vector3(s * 0.13, -0.95, 0.05),
    ]);
    return new THREE.TubeGeometry(kurva, 8, 0.009, 5, false);
  }), []);

  return (
    <group position={posisi} rotation={rotasi ?? [0, rotasiY, 0]} scale={skala}>
     <group scale={0.9}>
      {/* gagang kayu meruncing ke atas, serat memanjang */}
      <mesh position={[0, -0.07, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.03, 0.04, 1.1, 14]} />
        <meshStandardMaterial map={kayu} bumpMap={kayu} bumpScale={0.35} color="#ffffff" roughness={0.82} />
      </mesh>
      {/* ujung atas membulat + lubang gantungan tali */}
      <mesh position={[0, 0.485, 0]} scale={[0.031, 0.028, 0.031]} castShadow>
        <sphereGeometry args={[1, 12, 9]} />
        <meshStandardMaterial map={kayu} color="#e2c491" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.52, 0]} rotation={[0, 0, 0.35]} castShadow>
        <torusGeometry args={[0.035, 0.008, 6, 18]} />
        <meshStandardMaterial color="#8a683c" roughness={1} />
      </mesh>
      {/* lilitan rotan di zona genggaman */}
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[0, 0.1 - i * 0.032, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.0385, 0.009, 6, 18]} />
          <meshStandardMaterial color={i % 2 ? '#7a5228' : '#96683a'} roughness={0.95} />
        </mesh>
      ))}
      {/* cincin penguat di atas ikatan */}
      <mesh position={[0, -0.6, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.043, 0.012, 7, 20]} />
        <meshStandardMaterial color="#5f3d1a" roughness={0.9} />
      </mesh>

      {/* inti ikatan ijuk: bundel mengembang ke bawah */}
      <mesh position={[0, -0.72, 0]} scale={[1, 1, 0.62]} castShadow receiveShadow>
        <cylinderGeometry args={[0.052, 0.105, 0.24, 16]} />
        <meshStandardMaterial color="#7a5228" roughness={1} />
      </mesh>
      {/* lilitan tali ikatan berlapis + silang diagonal */}
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          position={[0, -0.635 - i * 0.045, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[1, 0.62, 1]}
          castShadow
        >
          <torusGeometry args={[0.06 + i * 0.013, 0.011, 6, 22]} />
          <meshStandardMaterial color={i % 2 ? '#4e3418' : '#6b4a22'} roughness={1} />
        </mesh>
      ))}
      {[0.5, -0.5].map((miring, i) => (
        <mesh key={i} position={[0, -0.71, 0]} rotation={[Math.PI / 2 + miring * 0.55, 0, miring * 0.4]} scale={[1, 0.62, 1]} castShadow>
          <torusGeometry args={[0.082, 0.009, 6, 22]} />
          <meshStandardMaterial color="#3f2a12" roughness={1} />
        </mesh>
      ))}
      {/* simpul + ujung tali menjuntai */}
      <mesh position={[0.055, -0.69, 0.05]} rotation={[0.6, 0.2, 0.8]} castShadow>
        <torusGeometry args={[0.026, 0.011, 6, 14]} />
        <meshStandardMaterial color="#6b4a22" roughness={1} />
      </mesh>
      {taliIkatan.map((geo, i) => (
        <mesh key={i} geometry={geo} castShadow>
          <meshStandardMaterial color="#6b4a22" roughness={1} />
        </mesh>
      ))}

      {/* massa gelap tipis di belakang kipas agar terbaca dari jauh */}
      <mesh position={[0, -0.99, -0.04]} scale={[1.15, 0.88, 0.28]} castShadow>
        <coneGeometry args={[0.17, 0.46, 18]} />
        <meshStandardMaterial color="#9a743f" roughness={1} flatShading />
      </mesh>
      {/* kipas helai lidi melengkung */}
      {helai.map((h, i) => (
        <mesh
          key={i}
          geometry={helaiGeo}
          position={h.pos}
          rotation={[h.rotX, 0, h.rotZ]}
          scale={[h.rotZ < 0 ? -1 : 1, h.panjang, 1]}
          castShadow
        >
          <meshStandardMaterial color={h.warna} roughness={0.92} />
        </mesh>
      ))}
     </group>
    </group>
  );
}

/** Alias nama lama/umum. */
export const SapuLidi = SapuIjuk;

/* ------------------------------------------------------------------ */
/* AlatSemprotPestisida — sprayer gendong: tangki berprofil lathe      */
/* pipih, tutup bergerigi, label, rusuk penguat, tali gendong +        */
/* gesper, tuas pompa berayun, selang melengkung, gagang + tongkat     */
/* semprot (lance) logam, nosel kuningan, kabut partikel deterministik */
/* dari `frame`. Origin di tanah tengah tangki, semprotan ke +Z.       */
/* Tinggi tangki ±0,85 (±sepinggang karakter).                         */
/* ------------------------------------------------------------------ */

export interface AlatSemprotProps {
  posisi?: Vec3;
  rotasiY?: number;
  skala?: number | Vec3;
  frame?: number;
  fps?: number;
  /** Kekuatan semprotan 0..1. Default 1. */
  semprot?: number;
}

export function AlatSemprotPestisida({
  posisi = [0, 0, 0], rotasiY = 0, skala = 1, frame = 0, fps = 30, semprot = 1,
}: AlatSemprotProps) {
  const t = frame / fps;
  const kuat = clamp01(semprot);
  const ayunTuas = Math.sin(t * Math.PI * 2 * 0.9) * 0.16 * (0.3 + kuat * 0.7);
  const spriteKabut = useMemo(() => teksturProsedural('sprite-kabut', 64, (ctx, s) => {
    const grad = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, s, s);
  }), []);

  const profilTangki = useMemo(() => [
    [0.001, 0.02], [0.2, 0.02], [0.27, 0.06], [0.3, 0.18], [0.305, 0.42],
    [0.29, 0.64], [0.24, 0.76], [0.15, 0.82], [0.13, 0.86],
  ].map(([x, y]) => new THREE.Vector2(x, y)), []);

  const labelTex = useMemo(() => teksturProsedural('label-semprot', 256, (ctx, s) => {
    ctx.fillStyle = '#f4ecd8'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#1e6b3a'; ctx.fillRect(0, 0, s, 52);
    ctx.fillStyle = '#c0392b'; ctx.fillRect(0, s - 40, s, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PESTISIDA', s / 2, 37);
    // gambar tetes + daun sederhana
    ctx.fillStyle = '#2e86c4';
    ctx.beginPath();
    ctx.moveTo(s / 2, 78);
    ctx.bezierCurveTo(s / 2 + 34, 122, s / 2 + 30, 152, s / 2, 158);
    ctx.bezierCurveTo(s / 2 - 30, 152, s / 2 - 34, 122, s / 2, 78);
    ctx.fill();
    ctx.fillStyle = '#3f9e35';
    ctx.beginPath(); ctx.ellipse(s / 2 + 44, 150, 26, 12, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#44403a';
    for (let i = 0; i < 4; i++) ctx.fillRect(38, 178 + i * 13, s - 76 - (i % 2) * 34, 6);
  }), []);

  // Selang: dari dasar tangki melingkar ke gagang tongkat.
  const selangGeo = useMemo(() => {
    const kurva = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.24, 0.14, 0.1),
      new THREE.Vector3(0.44, 0.1, 0.3),
      new THREE.Vector3(0.52, 0.34, 0.42),
      new THREE.Vector3(0.42, 0.6, 0.3),
      new THREE.Vector3(0.36, 0.66, 0.24),
    ]);
    return new THREE.TubeGeometry(kurva, 24, 0.024, 8, false);
  }, []);

  // Tali gendong di belakang tangki (-Z).
  const taliGendong = useMemo(() => [-0.14, 0.14].map((x) => {
    const kurva = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, 0.8, -0.16),
      new THREE.Vector3(x * 1.25, 0.55, -0.34),
      new THREE.Vector3(x * 1.25, 0.3, -0.34),
      new THREE.Vector3(x, 0.1, -0.18),
    ]);
    return new THREE.TubeGeometry(kurva, 16, 0.026, 6, false);
  }), []);

  // Kabut semprotan: partikel deterministik dari frame.
  const nosel: Vec3 = [0.52, 0.94, 0.92];
  const arah = useMemo(() => new THREE.Vector3(0.16, -0.14, 1).normalize(), []);
  const kabutGeo = useMemo(() => {
    const jumlah = 300;
    const pos = new Float32Array(jumlah * 3);
    const rand = acakBenih(424242);
    const benih = Array.from({ length: jumlah }, () => ({
      fase: rand(), sudut: rand() * Math.PI * 2, sebar: Math.sqrt(rand()),
    }));
    const samping = new THREE.Vector3(1, 0, -arah.x / arah.z).normalize();
    const atas = new THREE.Vector3().crossVectors(arah, samping);
    for (let i = 0; i < jumlah; i++) {
      const b = benih[i];
      const u = (b.fase + t * 0.85) % 1; // jarak tempuh ternormalisasi
      const jarak = u * 1.75 * kuat;
      const jari = 0.02 + u * 0.34 * b.sebar;
      const p = new THREE.Vector3(...nosel)
        .addScaledVector(arah, jarak)
        .addScaledVector(samping, Math.cos(b.sudut) * jari)
        .addScaledVector(atas, Math.sin(b.sudut) * jari)
        .add(new THREE.Vector3(0, -u * u * 0.3, 0)); // gravitasi kabut
      pos.set([p.x, p.y, p.z], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return geo;
    // nosel konstan lokal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, kuat, arah]);

  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skala}>
     <group scale={0.82}>
      <BayanganKontak radius={0.44} pekat={0.32} />
      {/* tangki pipih berprofil */}
      <group scale={[1, 1, 0.74]}>
        <mesh castShadow receiveShadow>
          <latheGeometry args={[profilTangki, 30]} />
          <meshStandardMaterial color="#e8a020" roughness={0.48} />
        </mesh>
        {/* rusuk penguat melingkar */}
        {[0.2, 0.42, 0.62].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.306 - Math.abs(y - 0.42) * 0.05, 0.014, 7, 34]} />
            <meshStandardMaterial color="#c9821a" roughness={0.55} />
          </mesh>
        ))}
        {/* alas/skirt bawah gelap */}
        <mesh position={[0, 0.045, 0]} castShadow>
          <cylinderGeometry args={[0.27, 0.29, 0.09, 26]} />
          <meshStandardMaterial color="#3a3f44" roughness={0.7} />
        </mesh>
      </group>
      {/* label depan */}
      <mesh position={[0, 0.44, 0.228]} rotation={[-0.04, 0, 0]}>
        <planeGeometry args={[0.34, 0.34]} />
        <meshStandardMaterial map={labelTex} roughness={0.6} />
      </mesh>
      {/* leher + tutup bergerigi + pegangan tutup */}
      <mesh position={[0, 0.875, 0]} castShadow>
        <cylinderGeometry args={[0.125, 0.135, 0.05, 22]} />
        <meshStandardMaterial color="#c9821a" roughness={0.55} />
      </mesh>
      <group position={[0, 0.93, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.115, 0.115, 0.07, 22]} />
          <meshStandardMaterial color="#1e6b3a" roughness={0.5} />
        </mesh>
        {Array.from({ length: 14 }, (_, i) => {
          const a = (i / 14) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.117, 0, Math.sin(a) * 0.117]} rotation={[0, -a, 0]} castShadow>
              <boxGeometry args={[0.016, 0.062, 0.016]} />
              <meshStandardMaterial color="#17522c" roughness={0.55} />
            </mesh>
          );
        })}
        <mesh position={[0, 0.05, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <torusGeometry args={[0.055, 0.014, 7, 18, Math.PI]} />
          <meshStandardMaterial color="#17522c" roughness={0.55} />
        </mesh>
      </group>
      {/* tali gendong + gesper */}
      {taliGendong.map((geo, i) => (
        <mesh key={i} geometry={geo} castShadow>
          <meshStandardMaterial color="#2c4632" roughness={0.95} />
        </mesh>
      ))}
      {[-0.175, 0.175].map((x) => (
        <mesh key={x} position={[x, 0.3, -0.345]} castShadow>
          <boxGeometry args={[0.07, 0.09, 0.025]} />
          <meshStandardMaterial color="#22262a" roughness={0.6} />
        </mesh>
      ))}
      {/* silinder pompa samping + tuas berayun */}
      <mesh position={[-0.31, 0.42, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.045, 0.52, 14]} />
        <meshStandardMaterial color="#9aa3ab" roughness={0.35} metalness={0.55} />
      </mesh>
      <group position={[-0.31, 0.66, 0]} rotation={[ayunTuas, 0, 0]}>
        <mesh position={[-0.16, 0.1, 0]} rotation={[0, 0, 1.05]} castShadow>
          <cylinderGeometry args={[0.018, 0.018, 0.42, 9]} />
          <meshStandardMaterial color="#6b7280" roughness={0.4} metalness={0.5} />
        </mesh>
        <mesh position={[-0.32, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.032, 0.032, 0.17, 12]} />
          <meshStandardMaterial color="#22262a" roughness={0.75} />
        </mesh>
      </group>
      {/* selang + sambungan kuningan */}
      <mesh geometry={selangGeo} castShadow>
        <meshStandardMaterial color="#26292d" roughness={0.8} />
      </mesh>
      <mesh position={[0.25, 0.14, 0.11]} rotation={[0.9, 0, -0.7]} castShadow>
        <cylinderGeometry args={[0.034, 0.034, 0.07, 12]} />
        <meshStandardMaterial color="#b08a3e" roughness={0.35} metalness={0.6} />
      </mesh>
      {/* gagang + pelatuk + tongkat logam ke nosel */}
      <group position={[0.36, 0.66, 0.24]} rotation={[0.42, -0.12, 0]}>
        <mesh position={[0, 0, 0.09]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.034, 0.2, 12]} />
          <meshStandardMaterial color="#1e6b3a" roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.045, 0.13]} rotation={[0.5, 0, 0]} castShadow>
          <boxGeometry args={[0.018, 0.11, 0.03]} />
          <meshStandardMaterial color="#c0392b" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.01, 0.47]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.013, 0.013, 0.58, 10]} />
          <meshStandardMaterial color="#c7ccd1" roughness={0.3} metalness={0.65} />
        </mesh>
        {/* nosel kuningan meruncing */}
        <mesh position={[0, 0.01, 0.79]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[0.032, 0.09, 14]} />
          <meshStandardMaterial color="#b08a3e" roughness={0.32} metalness={0.65} />
        </mesh>
        <mesh position={[0, 0.01, 0.72]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.026, 0.026, 0.05, 12]} />
          <meshStandardMaterial color="#8a6830" roughness={0.4} metalness={0.6} />
        </mesh>
      </group>
      {/* kabut partikel + kerucut tembus pandang tipis */}
      {kuat > 0.02 && (
        <>
          <points geometry={kabutGeo}>
            <pointsMaterial
              color="#eaf7ff" size={0.05} transparent opacity={0.55 * kuat}
              depthWrite={false} sizeAttenuation map={spriteKabut} alphaTest={0.01}
            />
          </points>
          <mesh
            position={[
              nosel[0] + arah.x * 0.85 * kuat,
              nosel[1] + arah.y * 0.85 * kuat - 0.07,
              nosel[2] + arah.z * 0.85 * kuat,
            ]}
            rotation={[Math.PI / 2 - 0.14, 0, -0.16]}
          >
            <coneGeometry args={[0.24 * kuat, 1.7 * kuat, 20, 1, true]} />
            <meshBasicMaterial color="#dff2ff" transparent opacity={0.04 * kuat} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        </>
      )}
     </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* BatuJalan — gugus batu jalan/pematang: dodecahedron pipih bertekstur */
/* batu prosedural, tertanam separuh di tanah (tidak melayang), tiap   */
/* batu punya bayangan kontak elips + bercak tanah di bawah gugus.     */
/* Origin di tengah gugus, sebaran ±lebar/2 × ±dalam/2.               */
/* ------------------------------------------------------------------ */

export interface BatuJalanProps {
  posisi?: Vec3;
  rotasiY?: number;
  skala?: number | Vec3;
  jumlah?: number;
  lebar?: number;
  dalam?: number;
  benih?: number;
}

export function BatuJalan({
  posisi = [0, 0, 0], rotasiY = 0, skala = 1, jumlah = 16, lebar = 2.4, dalam = 1.1, benih = 99,
}: BatuJalanProps) {
  const batuTex = teksturBatu();
  const batu = useMemo(() => {
    const rand = acakBenih(benih);
    const warna = ['#e8dfcf', '#d8cbb6', '#efe6d4', '#cbbca2', '#e0d2ba'];
    return Array.from({ length: jumlah }, () => {
      const rad = 0.055 + rand() * 0.105;
      const pipihY = 0.42 + rand() * 0.3;
      return {
        pos: [(rand() - 0.5) * lebar, rad * pipihY * 0.52, (rand() - 0.5) * dalam] as Vec3,
        rot: [(rand() - 0.5) * 0.7, rand() * Math.PI * 2, (rand() - 0.5) * 0.7] as Vec3,
        skalaBatu: [rad * (0.85 + rand() * 0.5), rad * pipihY, rad * (0.85 + rand() * 0.5)] as Vec3,
        rad,
        warna: warna[Math.floor(rand() * warna.length)],
      };
    });
  }, [jumlah, lebar, dalam, benih]);

  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skala}>
      {/* bercak tanah padat di bawah gugus */}
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, dalam / lebar, 1]} receiveShadow>
        <circleGeometry args={[lebar * 0.56, 30]} />
        <meshStandardMaterial color="#9a7d55" roughness={1} transparent opacity={0.55} depthWrite={false} />
      </mesh>
      {batu.map((b, i) => (
        <group key={i}>
          <BayanganKontak posisi={[b.pos[0] + 0.03, 0.007 + i * 0.0004, b.pos[2] + 0.02]} radius={b.rad * 1.18} pekat={0.32} />
          <mesh position={b.pos} rotation={b.rot} scale={b.skalaBatu} castShadow receiveShadow>
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial map={batuTex} bumpMap={batuTex} bumpScale={0.5} color={b.warna} roughness={1} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}
