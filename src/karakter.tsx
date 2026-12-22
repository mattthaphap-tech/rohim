/**
 * karakter.tsx — Manusia detail gaya Asal Mula (versi original kita), revisi aset.
 *
 * Skala terkunci: 1 satuan = 1 meter, tinggi total ±1,70 m (telapak s.d. puncak
 * kepala; rambut/caping sedikit di atasnya). Origin di tanah, wajah +Z.
 * Kepala sedikit diperbesar dari proporsi realistis murni (±0,36 m) agar
 * ekspresi tetap terbaca dari medium shot, selebihnya proporsi manusia:
 * bahu 1,32 · pinggul 0,86 · lutut 0,44 · pergelangan kaki 0,07.
 *
 * Bentuk dibangun dari profil melengkung (LatheGeometry), loft tabung
 * (TubeGeometry mengikuti kurva), dan bentuk tapak hasil ekstrusi — bukan
 * bola/tabung primitif polos: kepala berpipi-dagu-rahang, hidung bertulang
 * + cuping, telinga berheliks, rambut berlapis helai meruncing, mata
 * bersklera-iris-pupil-highlight, badan berpakaian (kerah V, plaket kancing,
 * saku, lipatan kain, manset), lengan meruncing bersiku, tangan berjari,
 * sepatu bertali / sandal jepit berstrap, caping anyaman (cincin konsentris
 * + rusuk radial + tali dagu), sapu ijuk berkipas lebar terbaca.
 *
 * Ekspresi adalah parameter kontinu (mata/alis/mulut/pipi) sehingga bisa
 * bertransisi 0,3 dtk: beri `ekspresiDari` + `frameTransisiMulai` (atau
 * `progresEkspresi` 0..1 langsung). Kedip periodik otomatis dari `frame`,
 * mulut bergerak bila `bicara`. API lama tidak berubah; semua prop baru opsional.
 */
import React from 'react';
import {
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  LatheGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { ThreeElements } from '@react-three/fiber';

// Shim tipe: @types/react 19 memindahkan namespace JSX ke dalam modul 'react',
// sedangkan R3F v8 masih mengaugmentasi JSX global — tanpa ini <mesh>/<group>
// tidak dikenal tsc. Runtime tidak terpengaruh.
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements extends ThreeElements {}
  }
}

export type Ekspresi = 'senyum' | 'kaget' | 'marah' | 'tertawa' | 'bingung' | 'bangga' | 'serius';
export type Pose = 'berdiri' | 'jalan' | 'lari' | 'menunjuk' | 'membawa' | 'jongkok';
export type Topi = 'rambut' | 'caping' | 'peci' | 'topi-biru';
export type PolaBaju = 'motif' | 'garis' | 'bintik' | 'polos';
export type AlasKaki = 'sepatu' | 'sandal';

export interface KarakterProps {
  /** Posisi kaki di dunia. Default [0, 0, 0]. */
  posisi?: [number, number, number];
  /** Putaran menghadap (radian, sumbu Y). 0 = menghadap +Z (kamera). */
  rotasiY?: number;
  /** Skala seragam atau per sumbu. Default 1 (= manusia 1,70 m). */
  skala?: number | [number, number, number];
  /** Warna kemeja (otomatis diredam agar tidak jenuh kartun). Default hijau. */
  warnaBaju?: string;
  /** Pola kemeja. Default 'motif'. */
  polaBaju?: PolaBaju;
  /** Penutup kepala. Default 'rambut'. */
  topi?: Topi;
  /** Ekspresi wajah (tujuan akhir bila sedang bertransisi). Default 'senyum'. */
  ekspresi?: Ekspresi;
  /** Ekspresi awal transisi; tanpa ini ekspresi langsung jadi. */
  ekspresiDari?: Ekspresi;
  /** Frame saat transisi ekspresi mulai; durasi terkunci 0,3 dtk (9 frame). */
  frameTransisiMulai?: number;
  /** Progres transisi 0..1 langsung (menang atas frameTransisiMulai). */
  progresEkspresi?: number;
  /** Mulut buka-tutup seperti bicara. Default false. */
  bicara?: boolean;
  /** Kedip periodik otomatis. Default true. */
  kedip?: boolean;
  /** Pose badan. Default 'berdiri'. */
  pose?: Pose;
  /** Frame Remotion saat ini — menggerakkan bob, ayunan, kedip. Default 0. */
  frame?: number;
  /** Pegang sapu di tangan kanan (kepala sapu di atas saat jalan/lari). */
  bawaSapu?: boolean;
  /** Bawa ember (di depan dada saat pose 'membawa', selain itu di tangan kiri). */
  bawaEmber?: boolean;
  /** Warna kulit. Default cokelat medium; caping sedikit lebih gelap. */
  warnaKulit?: string;
  /** Warna celana 3/4. Default cokelat tua diredam. */
  warnaCelana?: string;
  /** Alas kaki. Default: caping → sandal, selain itu sepatu. */
  alasKaki?: AlasKaki;
}

const FPS = 30;
const DURASI_TRANSISI = 0.3 * FPS; // 0,3 dtk

/* ------------------------------------------------------------------ */
/* Warna: redam kejenuhan agar material terbaca kain/kulit, bukan kartun */
/* ------------------------------------------------------------------ */

function redam(hex: string, kadar = 0.3): string {
  return `#${new Color(hex).lerp(new Color('#8a7a68'), kadar).getHexString()}`;
}
function gelapkan(hex: string, faktor = 0.78): string {
  return `#${new Color(hex).multiplyScalar(faktor).getHexString()}`;
}
function terangkan(hex: string, kadar = 0.18): string {
  return `#${new Color(hex).lerp(new Color('#ffffff'), kadar).getHexString()}`;
}

/* ------------------------------------------------------------------ */
/* Geometri profil melengkung (dibuat sekali, dipakai bersama)         */
/* ------------------------------------------------------------------ */

function lathe(titik: [number, number][], segmen = 44): LatheGeometry {
  // Titik wajib menaik (y kecil -> besar); urutan menurun membalik normal
  // sehingga permukaan luar ter-cull dan bentuk tampak berongga.
  const urut = titik[0][1] > titik[titik.length - 1][1] ? [...titik].reverse() : titik;
  const geo = new LatheGeometry(urut.map(([r, y]) => new Vector2(Math.max(r, 0.0015), y)), segmen);
  geo.computeVertexNormals();
  return geo;
}

/** Kepala: dagu sempit → rahang → pipi lebar → pelipis → dahi → ubun-ubun. */
const GEO_KEPALA = lathe([
  [0.018, -0.182], [0.052, -0.176], [0.082, -0.162], [0.105, -0.138],
  [0.124, -0.104], [0.14, -0.062], [0.15, -0.018], [0.151, 0.028],
  [0.145, 0.078], [0.132, 0.122], [0.108, 0.154], [0.07, 0.176], [0.018, 0.186],
], 52);

/** Leher meruncing dengan lekuk tenggorokan. */
const GEO_LEHER = lathe([
  [0.066, 0], [0.054, 0.035], [0.047, 0.08], [0.045, 0.125], [0.052, 0.16],
], 32);

/** Torso kemeja: kelim → pinggang ramping → dada → bahu melandai → leher. */
const GEO_TORSO = lathe([
  [0.02, 0.852], [0.128, 0.856], [0.156, 0.878], [0.16, 0.918],
  [0.149, 0.995], [0.152, 1.06], [0.166, 1.13], [0.176, 1.21],
  [0.172, 1.27], [0.15, 1.322], [0.112, 1.352], [0.066, 1.368], [0.052, 1.374],
], 48);

/** Pinggul celana. */
const GEO_PINGGUL = lathe([
  [0.035, 0.75], [0.085, 0.765], [0.135, 0.8], [0.162, 0.83],
  [0.163, 0.885], [0.152, 0.93], [0.1, 0.95],
], 44);

/** Lengan atas (kulit): bahu berisi meruncing ke siku. Origin bahu, ke -Y. */
const GEO_LENGAN_ATAS = lathe([
  [0.0015, 0.012], [0.042, 0.004], [0.052, -0.05], [0.05, -0.12],
  [0.043, -0.19], [0.037, -0.245], [0.034, -0.272],
], 30);

/** Lengan bawah: perut otot dekat siku, meruncing ke pergelangan. Origin siku. */
const GEO_LENGAN_BAWAH = lathe([
  [0.034, 0.006], [0.042, -0.045], [0.04, -0.1], [0.033, -0.17],
  [0.027, -0.225], [0.024, -0.252],
], 30);

/** Lengan baju pendek: longgar, sedikit mengembang ke manset. Origin bahu. */
const GEO_LENGAN_BAJU = lathe([
  [0.024, 0.048], [0.056, 0.03], [0.07, -0.01], [0.068, -0.07], [0.064, -0.125], [0.068, -0.158],
], 34);

/** Paha celana: berisi di atas, meruncing ke lutut. Origin pinggul, ke -Y. */
const GEO_PAHA = lathe([
  [0.07, 0.02], [0.082, -0.04], [0.078, -0.14], [0.068, -0.26],
  [0.058, -0.36], [0.053, -0.42],
], 34);

/** Betis celana 3/4 (bagian atas betis). Origin lutut. */
const GEO_BETIS_CELANA = lathe([
  [0.06, 0.015], [0.065, -0.05], [0.063, -0.11], [0.066, -0.155],
], 32);

/** Betis kulit: tonjolan otot betis lalu meruncing ke mata kaki. Origin lutut. */
const GEO_BETIS = lathe([
  [0.05, 0.005], [0.056, -0.06], [0.052, -0.13], [0.041, -0.21],
  [0.032, -0.29], [0.027, -0.345], [0.026, -0.372],
], 32);

/** Helai rambut / ijuk: satuan, ujung bawah meruncing, pangkal membulat. */
const GEO_HELAI = lathe([
  [0.0015, -0.5], [0.16, -0.4], [0.3, -0.22], [0.4, 0.02],
  [0.42, 0.24], [0.3, 0.42], [0.0015, 0.5],
], 20);

/** Hidung: pangkal sempit, batang, ujung membulat. Sumbu Y, diputar saat pakai. */
const GEO_HIDUNG = lathe([
  [0.0015, -0.055], [0.02, -0.048], [0.026, -0.028], [0.02, 0.005],
  [0.013, 0.038], [0.008, 0.062],
], 24);

/** Caping: kerucut melengkung (cembung halus), puncak ke tepi. */
const GEO_CAPING = lathe([
  [0.014, 0.168], [0.06, 0.152], [0.12, 0.126], [0.185, 0.096],
  [0.25, 0.064], [0.305, 0.034], [0.34, 0.01], [0.352, 0.0],
], 56);

/** Cangkang rambut: profil kepala +0,009, lathe parsial (phi 0 = depan +Z). */
function latheParsial(titik: [number, number][], phiMulai: number, phiPanjang: number): LatheGeometry {
  const geo = new LatheGeometry(
    titik.map(([r, y]) => new Vector2(Math.max(r, 0.0015), y)), 48, phiMulai, phiPanjang,
  );
  geo.computeVertexNormals();
  return geo;
}
const PROFIL_RAMBUT: [number, number][] = [
  [0.149, -0.06], [0.159, -0.018], [0.16, 0.028], [0.154, 0.078],
  [0.141, 0.122], [0.117, 0.154], [0.079, 0.176], [0.02, 0.192],
];
/** Samping+belakang rambut turun sampai tengkuk, wajah terbuka. */
const GEO_RAMBUT_BELAKANG = latheParsial(PROFIL_RAMBUT, 0.92, Math.PI * 2 - 1.84);
/** Pita poni depan: garis rambut di dahi y=0,082 sampai ubun-ubun. */
const GEO_RAMBUT_DEPAN = latheParsial(
  [[0.153, 0.082], [0.141, 0.122], [0.117, 0.154], [0.079, 0.176], [0.02, 0.192]],
  -0.95, 1.9,
);

/** Peci: dinding tegak sedikit menyempit, atas membulat datar. */
const GEO_PECI = lathe([
  [0.15, 0], [0.152, 0.03], [0.146, 0.085], [0.132, 0.115], [0.1, 0.132], [0.04, 0.14], [0.0015, 0.142],
], 44);

/** Ember: dinding melengkung keluar ke bibir. */
const GEO_EMBER = lathe([
  [0.02, -0.125], [0.105, -0.122], [0.122, -0.1], [0.138, -0.03],
  [0.152, 0.05], [0.16, 0.115], [0.164, 0.13],
], 40);

/** Gagang sapu meruncing. */
const GEO_GAGANG = lathe([
  [0.013, -0.42], [0.017, -0.2], [0.019, 0.1], [0.017, 0.36], [0.011, 0.46], [0.0015, 0.475],
], 20);

/** Telapak tangan membulat memipih (satuan, diskala saat pakai). */
const GEO_TELAPAK = new SphereGeometry(1, 24, 18);
const GEO_JARI = new CapsuleGeometry(0.5, 1, 4, 12); // satuan, diskala
const GEO_BOLA = new SphereGeometry(1, 28, 20);

/** Tapak kaki hasil ekstrusi: tumit sempit, lengkung, jari lebar membulat. */
function geoTapak(tebal: number): ExtrudeGeometry {
  const s = new Shape();
  s.moveTo(0, -0.075);
  s.bezierCurveTo(0.038, -0.078, 0.046, -0.045, 0.044, -0.005);
  s.bezierCurveTo(0.042, 0.04, 0.05, 0.085, 0.042, 0.128);
  s.bezierCurveTo(0.034, 0.168, 0.012, 0.182, -0.008, 0.18);
  s.bezierCurveTo(-0.034, 0.176, -0.05, 0.14, -0.048, 0.09);
  s.bezierCurveTo(-0.046, 0.04, -0.04, -0.01, -0.04, -0.045);
  s.bezierCurveTo(-0.04, -0.068, -0.02, -0.075, 0, -0.075);
  const geo = new ExtrudeGeometry(s, {
    depth: tebal, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 20,
  });
  geo.rotateX(-Math.PI / 2); // bidang XZ, tebal ke +Y, jari ke +Z
  return geo;
}
const GEO_TAPAK_SEPATU = geoTapak(0.02);
const GEO_TAPAK_SANDAL = geoTapak(0.012);

/** Kipas sapu: siluet segitiga melengkung di belakang untaian ijuk. */
const GEO_KIPAS = (() => {
  const s = new Shape();
  s.moveTo(-0.035, 0);
  s.bezierCurveTo(-0.14, -0.1, -0.2, -0.2, -0.225, -0.3);
  s.bezierCurveTo(-0.12, -0.335, 0.12, -0.335, 0.225, -0.3);
  s.bezierCurveTo(0.2, -0.2, 0.14, -0.1, 0.035, 0);
  s.closePath();
  return new ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 16 });
})();

function tabungKurva(titik: [number, number, number][], radius: number, segmen = 24): TubeGeometry {
  return new TubeGeometry(
    new CatmullRomCurve3(titik.map(([x, y, z]) => new Vector3(x, y, z))),
    segmen, radius, 8, false,
  );
}

/** Lipatan kain vertikal bergelombang halus (satuan tinggi, diskala). */
const GEO_LIPATAN = tabungKurva(
  [[0, 0.5, 0], [0.012, 0.25, 0.004], [-0.01, 0, 0.006], [0.01, -0.25, 0.004], [0, -0.5, 0]],
  0.006, 28,
);
/** Tali dagu caping (satu sisi, dicerminkan). */
const GEO_TALI_DAGU = tabungKurva(
  [[0.155, 0.02, 0.01], [0.16, -0.09, 0.03], [0.13, -0.2, 0.055], [0.07, -0.265, 0.07], [0.012, -0.285, 0.075]],
  0.0045, 28,
);
/** Strap sandal jepit (satu sisi). */
const GEO_STRAP = tabungKurva(
  [[0.046, 0.012, 0.045], [0.038, 0.045, 0.095], [0.016, 0.052, 0.135], [0.002, 0.03, 0.152]],
  0.0075, 20,
);
/** Gagang ember melengkung. */
const GEO_GAGANG_EMBER = tabungKurva(
  [[-0.158, 0.12, 0], [-0.14, 0.24, 0], [0, 0.3, 0], [0.14, 0.24, 0], [0.158, 0.12, 0]],
  0.007, 32,
);

/* Radius torso (sumbu X) per tinggi — untuk menempel pola/kancing/lipatan. */
const PROFIL_TORSO: [number, number][] = [
  [0.878, 0.156], [0.918, 0.16], [0.995, 0.149], [1.06, 0.152],
  [1.13, 0.166], [1.21, 0.176], [1.27, 0.172], [1.322, 0.15],
];
function radiusTorso(y: number): number {
  const p = PROFIL_TORSO;
  if (y <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) {
    if (y <= p[i][0]) {
      const [y0, r0] = p[i - 1];
      const [y1, r1] = p[i];
      return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    }
  }
  return p[p.length - 1][1];
}
const RASIO_TORSO_Z = 0.66;

/* ------------------------------------------------------------------ */
/* Pose: dihitung dari frame, semua sudut radian                       */
/* ------------------------------------------------------------------ */

interface SudutLengan { x: number; z: number; siku: number }
interface SudutKaki { x: number; z: number; lutut: number }
interface HasilPose {
  badanY: number;
  badanRotX: number;
  kepalaRotX: number;
  kepalaRotZ: number;
  lenganKiri: SudutLengan;   // sisi +X karakter
  lenganKanan: SudutLengan;  // sisi -X karakter
  kakiKiri: SudutKaki;
  kakiKanan: SudutKaki;
  genggamKiri: number;       // 0 terbuka .. 1 menggenggam
  genggamKanan: number;
}

function hitungPose(pose: Pose, ekspresi: Ekspresi, frame: number): HasilPose {
  const t = frame / FPS;
  const santai = Math.sin(t * 1.8);
  const hasil: HasilPose = {
    badanY: Math.sin(t * 2.2) * 0.008,
    badanRotX: 0,
    kepalaRotX: 0,
    kepalaRotZ: Math.sin(t * 0.9) * 0.018,
    lenganKiri: { x: santai * 0.045, z: 0.13, siku: -0.22 },
    lenganKanan: { x: -santai * 0.045, z: -0.13, siku: -0.22 },
    kakiKiri: { x: 0, z: 0.035, lutut: 0.03 },
    kakiKanan: { x: 0, z: -0.035, lutut: 0.03 },
    genggamKiri: 0.25,
    genggamKanan: 0.25,
  };

  if (pose === 'jalan' || pose === 'lari') {
    const lari = pose === 'lari';
    const p = t * Math.PI * 2 * (lari ? 2.7 : 1.7);
    const ayunKaki = lari ? 0.92 : 0.55;
    const ayunLengan = lari ? 0.85 : 0.48;
    const tekuk = lari ? 0.95 : 0.5;
    hasil.badanY = Math.abs(Math.cos(p)) * (lari ? 0.065 : 0.03);
    hasil.badanRotX = lari ? 0.17 : 0.05;
    hasil.kakiKiri = { x: Math.sin(p) * ayunKaki, z: 0.025, lutut: Math.max(0, -Math.cos(p)) * tekuk + 0.05 };
    hasil.kakiKanan = { x: Math.sin(p + Math.PI) * ayunKaki, z: -0.025, lutut: Math.max(0, Math.cos(p)) * tekuk + 0.05 };
    hasil.lenganKiri = { x: Math.sin(p + Math.PI) * ayunLengan, z: 0.11, siku: lari ? -1.05 : -0.5 };
    hasil.lenganKanan = { x: Math.sin(p) * ayunLengan, z: -0.11, siku: lari ? -1.05 : -0.5 };
    hasil.genggamKiri = hasil.genggamKanan = 0.55;
  } else if (pose === 'menunjuk') {
    hasil.badanY = Math.abs(Math.sin(t * 3)) * 0.014;
    hasil.lenganKanan = { x: -1.62 + Math.sin(t * 3) * 0.04, z: -0.07, siku: -0.06 };
    hasil.lenganKiri = { x: 0.24, z: 0.5, siku: -0.85 };
    hasil.kakiKanan = { x: -0.17, z: -0.08, lutut: 0.06 };
    hasil.kakiKiri = { x: 0.13, z: 0.08, lutut: 0.1 };
    hasil.genggamKanan = 0.85;
  } else if (pose === 'membawa') {
    hasil.badanY = Math.sin(t * 2.4) * 0.011;
    hasil.badanRotX = 0.06;
    hasil.lenganKiri = { x: -0.62, z: 0.26, siku: -0.75 };
    hasil.lenganKanan = { x: -0.62, z: -0.26, siku: -0.75 };
    hasil.genggamKiri = hasil.genggamKanan = 0.9;
  } else if (pose === 'jongkok') {
    hasil.badanY = -0.34 + Math.sin(t * 1.6) * 0.009;
    hasil.badanRotX = 0.24;
    hasil.kepalaRotX = -0.14;
    hasil.lenganKiri = { x: -0.5, z: 0.2, siku: -0.35 };
    hasil.lenganKanan = { x: -0.5, z: -0.2, siku: -0.35 };
    hasil.kakiKiri = { x: -1.88, z: 0.14, lutut: 2.02 };
    hasil.kakiKanan = { x: -1.88, z: -0.14, lutut: 2.02 };
  }

  if (ekspresi === 'bingung') hasil.kepalaRotZ += 0.12;
  if (ekspresi === 'bangga') hasil.kepalaRotX -= 0.08;
  if (ekspresi === 'marah' || ekspresi === 'serius') hasil.kepalaRotX += 0.07;
  if (ekspresi === 'tertawa') hasil.kepalaRotX += Math.sin(t * 9) * 0.06 - 0.035;
  if (ekspresi === 'kaget') hasil.kepalaRotX -= 0.045;

  return hasil;
}

/* ------------------------------------------------------------------ */
/* Ekspresi kontinu: parameter wajah yang bisa diinterpolasi           */
/* ------------------------------------------------------------------ */

interface ParamWajah {
  mataBuka: number;     // 0 tertutup .. 1.25 membelalak
  alisY: number;        // geser vertikal alis
  alisMiring: number;   // + pangkal dalam turun (marah), - terangkat
  alisAsimetri: number; // alis kiri lebih tinggi (bingung)
  mulutLebar: number;
  mulutLengkung: number; // + senyum, - cemberut
  mulutBuka: number;     // 0..1
  mulutGeser: number;    // asimetri mulut
  pipi: number;          // rona pipi 0..1
}

const PARAM_EKSPRESI: Record<Ekspresi, ParamWajah> = {
  senyum:  { mataBuka: 0.92, alisY: 0.002, alisMiring: -0.06, alisAsimetri: 0, mulutLebar: 0.042, mulutLengkung: 0.7, mulutBuka: 0.1, mulutGeser: 0, pipi: 0.45 },
  kaget:   { mataBuka: 1.28, alisY: 0.026, alisMiring: -0.18, alisAsimetri: 0, mulutLebar: 0.024, mulutLengkung: 0.05, mulutBuka: 0.9, mulutGeser: 0, pipi: 0 },
  marah:   { mataBuka: 0.52, alisY: -0.016, alisMiring: 0.62, alisAsimetri: 0, mulutLebar: 0.036, mulutLengkung: -0.75, mulutBuka: 0.18, mulutGeser: 0, pipi: 0.1 },
  tertawa: { mataBuka: 0.16, alisY: 0.016, alisMiring: -0.14, alisAsimetri: 0, mulutLebar: 0.05, mulutLengkung: 0.85, mulutBuka: 1, mulutGeser: 0, pipi: 0.85 },
  bingung: { mataBuka: 0.85, alisY: 0.008, alisMiring: 0.12, alisAsimetri: 0.024, mulutLebar: 0.033, mulutLengkung: -0.2, mulutBuka: 0.22, mulutGeser: 0.012, pipi: 0.05 },
  bangga:  { mataBuka: 0.38, alisY: 0.018, alisMiring: -0.16, alisAsimetri: 0, mulutLebar: 0.047, mulutLengkung: 0.8, mulutBuka: 0.38, mulutGeser: 0, pipi: 0.65 },
  serius:  { mataBuka: 0.8, alisY: -0.01, alisMiring: 0.28, alisAsimetri: 0, mulutLebar: 0.033, mulutLengkung: -0.12, mulutBuka: 0.03, mulutGeser: 0, pipi: 0 },
};

function campurParam(a: ParamWajah, b: ParamWajah, u: number): ParamWajah {
  const hasil = {} as ParamWajah;
  (Object.keys(a) as (keyof ParamWajah)[]).forEach((k) => {
    hasil[k] = a[k] + (b[k] - a[k]) * u;
  });
  return hasil;
}

function hitungParamWajah(props: {
  ekspresi: Ekspresi; ekspresiDari?: Ekspresi; frameTransisiMulai?: number;
  progresEkspresi?: number; bicara: boolean; kedip: boolean; frame: number; geserKedip: number;
}): ParamWajah {
  let param = PARAM_EKSPRESI[props.ekspresi];
  if (props.ekspresiDari && props.ekspresiDari !== props.ekspresi) {
    let u = props.progresEkspresi;
    if (u === undefined && props.frameTransisiMulai !== undefined) {
      u = (props.frame - props.frameTransisiMulai) / DURASI_TRANSISI;
    }
    if (u !== undefined) {
      const c = Math.min(1, Math.max(0, u));
      const halus = c * c * (3 - 2 * c); // smoothstep 0,3 dtk
      param = campurParam(PARAM_EKSPRESI[props.ekspresiDari], param, halus);
    }
  }
  param = { ...param };
  // Kedip periodik ±3,4 dtk, menutup-membuka ±0,13 dtk.
  if (props.kedip) {
    const fase = ((props.frame / FPS + props.geserKedip) % 3.4 + 3.4) % 3.4;
    if (fase < 0.13) {
      const tutup = Math.sin((fase / 0.13) * Math.PI);
      param.mataBuka *= 1 - tutup * 0.96;
    }
  }
  // Mulut bicara: buka-tutup tidak beraturan halus.
  if (props.bicara) {
    const t = props.frame / FPS;
    const gerak = 0.32 + 0.3 * Math.abs(Math.sin(t * 7.3)) + 0.14 * Math.sin(t * 13.7);
    param.mulutBuka = Math.min(1, Math.max(param.mulutBuka, gerak));
  }
  return param;
}

/* ------------------------------------------------------------------ */
/* Wajah                                                               */
/* ------------------------------------------------------------------ */

const KULIT_GELAP = '#8a5a3c';
const RAMBUT = '#241a14';
const BIBIR = '#96584a';

function Mata({ x, param, warnaKulit }: { x: number; param: ParamWajah; warnaKulit: string }) {
  const sisi = Math.sign(x);
  const buka = Math.max(0.07, param.mataBuka);
  return (
    <group position={[x, 0.018, 0.128]} rotation={[0, sisi * 0.22, 0]}>
      {/* Kelopak atas: tonjolan kulit di atas bola mata */}
      <mesh geometry={GEO_BOLA} position={[0, 0.02, -0.008]} scale={[0.033, 0.016, 0.018]}>
        <meshStandardMaterial color={gelapkan(warnaKulit, 0.94)} roughness={0.65} />
      </mesh>
      <group scale={[1, buka, 1]}>
        {/* Sklera */}
        <mesh geometry={GEO_BOLA} scale={[0.0305, 0.0215, 0.016]}>
          <meshStandardMaterial color="#f4efe6" roughness={0.22} />
        </mesh>
        {/* Iris + pupil + highlight */}
        <mesh geometry={GEO_BOLA} position={[0, 0.001, 0.011]} scale={[0.0155, 0.0155, 0.007]}>
          <meshStandardMaterial color="#4a2c17" roughness={0.18} />
        </mesh>
        <mesh geometry={GEO_BOLA} position={[0, 0.001, 0.016]} scale={[0.0078, 0.0078, 0.004]}>
          <meshStandardMaterial color="#120c08" roughness={0.12} />
        </mesh>
        <mesh geometry={GEO_BOLA} position={[0.005, 0.007, 0.019]} scale={[0.0032, 0.0032, 0.002]}>
          <meshStandardMaterial color="#ffffff" roughness={0.1} emissive="#ffffff" emissiveIntensity={0.35} />
        </mesh>
        <mesh geometry={GEO_BOLA} position={[-0.006, -0.006, 0.018]} scale={[0.0018, 0.0018, 0.0012]}>
          <meshStandardMaterial color="#ffffff" roughness={0.1} emissive="#ffffff" emissiveIntensity={0.2} />
        </mesh>
      </group>
      {/* Garis bulu mata atas mengikuti lengkung kelopak */}
      <mesh position={[0, 0.004 + buka * 0.012, 0.013]} scale={[1, 0.62 * buka + 0.18, 1]}>
        <torusGeometry args={[0.029, 0.0034, 8, 24, Math.PI]} />
        <meshStandardMaterial color={RAMBUT} roughness={0.6} />
      </mesh>
      {/* Garis bawah mata halus */}
      <mesh position={[0, -0.006 - buka * 0.01, 0.011]} rotation={[0, 0, Math.PI]} scale={[1, 0.4, 1]}>
        <torusGeometry args={[0.026, 0.0016, 6, 20, Math.PI]} />
        <meshStandardMaterial color={gelapkan(warnaKulit, 0.72)} roughness={0.7} />
      </mesh>
    </group>
  );
}

function Alis({ x, param }: { x: number; param: ParamWajah }) {
  const sisi = Math.sign(x);
  const asimetri = sisi > 0 ? param.alisAsimetri : -param.alisAsimetri * 0.4;
  return (
    <group
      position={[x, 0.072 + param.alisY + asimetri, 0.126]}
      rotation={[0, sisi * 0.3, sisi * param.alisMiring]}
    >
      {/* Alis meruncing di ujung luar: helai pipih memanjang */}
      <mesh geometry={GEO_HELAI} rotation={[0, 0, sisi > 0 ? -Math.PI / 2 : Math.PI / 2]}
        scale={[0.011, 0.062, 0.007]}>
        <meshStandardMaterial color={RAMBUT} roughness={0.75} />
      </mesh>
    </group>
  );
}

function Hidung({ warnaKulit }: { warnaKulit: string }) {
  const kulit = gelapkan(warnaKulit, 0.97);
  return (
    <group position={[0, -0.012, 0.128]}>
      {/* Batang + ujung hidung dari profil lathe, miring mengikuti wajah */}
      <mesh geometry={GEO_HIDUNG} position={[0, 0.012, 0.012]} rotation={[0.5, 0, 0]} scale={[0.92, 0.88, 0.92]} castShadow>
        <meshStandardMaterial color={kulit} roughness={0.6} />
      </mesh>
      {/* Cuping hidung kiri-kanan */}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={GEO_BOLA} position={[s * 0.021, -0.036, 0.02]} scale={[0.014, 0.011, 0.013]} castShadow>
          <meshStandardMaterial color={kulit} roughness={0.62} />
        </mesh>
      ))}
      {/* Lubang hidung */}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={GEO_BOLA} position={[s * 0.011, -0.045, 0.028]} scale={[0.006, 0.0035, 0.004]}>
          <meshStandardMaterial color="#4a2e1e" roughness={0.8} />
        </mesh>
      ))}
      {/* Alur bibir atas (philtrum) halus */}
      <mesh geometry={GEO_BOLA} position={[0, -0.062, 0.008]} scale={[0.008, 0.014, 0.006]}>
        <meshStandardMaterial color={gelapkan(warnaKulit, 0.92)} roughness={0.65} />
      </mesh>
    </group>
  );
}

function Mulut({ param }: { param: ParamWajah }) {
  const lebar = param.mulutLebar;
  const buka = param.mulutBuka;
  const lengkung = param.mulutLengkung;
  const tinggiBuka = 0.004 + buka * 0.03;
  return (
    <group position={[param.mulutGeser, -0.098, 0.12]} rotation={[0.12, 0, param.mulutGeser * 2]}>
      {/* Rongga mulut */}
      {buka > 0.12 && (
        <mesh geometry={GEO_BOLA} position={[0, -tinggiBuka * 0.35, 0.002]} scale={[lebar * 0.92, tinggiBuka, 0.014]}>
          <meshStandardMaterial color="#5e2a24" roughness={0.55} />
        </mesh>
      )}
      {/* Gigi atas */}
      {buka > 0.3 && (
        <mesh position={[0, tinggiBuka * 0.32, 0.011]} scale={[1, 1, 1]}>
          <boxGeometry args={[lebar * 1.35, 0.011 + buka * 0.006, 0.006]} />
          <meshStandardMaterial color="#f2ead8" roughness={0.35} />
        </mesh>
      )}
      {/* Lidah */}
      {buka > 0.55 && (
        <mesh geometry={GEO_BOLA} position={[0, -tinggiBuka * 0.72, 0.008]} scale={[lebar * 0.62, 0.009, 0.01]}>
          <meshStandardMaterial color="#b96a62" roughness={0.5} />
        </mesh>
      )}
      {/* Bibir: cincin saat terbuka, busur saat tertutup */}
      {buka > 0.32 ? (
        <mesh position={[0, -tinggiBuka * 0.35, 0.008]} scale={[lebar, tinggiBuka + 0.004, 0.6]}>
          <torusGeometry args={[1, 0.085, 10, 36]} />
          <meshStandardMaterial color={BIBIR} roughness={0.55} />
        </mesh>
      ) : (
        <mesh
          position={[0, lengkung >= 0 ? 0.012 : -0.014, 0.006]}
          rotation={[0, 0, lengkung >= 0 ? Math.PI : 0]}
          scale={[1, 0.3 + Math.abs(lengkung) * 0.5, 1]}
        >
          <torusGeometry args={[lebar, 0.0048, 8, 28, Math.PI]} />
          <meshStandardMaterial color={BIBIR} roughness={0.55} />
        </mesh>
      )}
      {/* Sudut mulut */}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={GEO_BOLA}
          position={[s * lebar * 0.98, lengkung * 0.014 - buka * 0.004, 0.004]}
          scale={[0.005, 0.004, 0.004]}>
          <meshStandardMaterial color={gelapkan(BIBIR, 0.85)} roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

function Telinga({ sisi, warnaKulit }: { sisi: 1 | -1; warnaKulit: string }) {
  return (
    <group position={[sisi * 0.146, -0.008, -0.004]} rotation={[0, sisi * 0.25, sisi * -0.06]}>
      {/* Daun telinga pipih */}
      <mesh geometry={GEO_BOLA} scale={[0.013, 0.037, 0.026]} castShadow>
        <meshStandardMaterial color={gelapkan(warnaKulit, 0.96)} roughness={0.62} />
      </mesh>
      {/* Heliks: lengkung tepi luar */}
      <mesh position={[sisi * 0.008, 0.004, 0]} rotation={[0, Math.PI / 2, 0]} scale={[1, 1.35, 1]}>
        <torusGeometry args={[0.024, 0.005, 8, 24, Math.PI * 1.45]} />
        <meshStandardMaterial color={gelapkan(warnaKulit, 0.9)} roughness={0.62} />
      </mesh>
      {/* Lekuk dalam + cuping bawah */}
      <mesh geometry={GEO_BOLA} position={[sisi * 0.009, 0.002, 0.002]} scale={[0.006, 0.018, 0.013]}>
        <meshStandardMaterial color={gelapkan(warnaKulit, 0.8)} roughness={0.7} />
      </mesh>
      <mesh geometry={GEO_BOLA} position={[sisi * 0.004, -0.036, 0.002]} scale={[0.01, 0.012, 0.014]}>
        <meshStandardMaterial color={warnaKulit} roughness={0.62} />
      </mesh>
    </group>
  );
}

function Wajah({ param, warnaKulit }: { param: ParamWajah; warnaKulit: string }) {
  return (
    <group>
      <Mata x={-0.056} param={param} warnaKulit={warnaKulit} />
      <Mata x={0.056} param={param} warnaKulit={warnaKulit} />
      <Alis x={-0.057} param={param} />
      <Alis x={0.057} param={param} />
      <Hidung warnaKulit={warnaKulit} />
      <Mulut param={param} />
      <Telinga sisi={-1} warnaKulit={warnaKulit} />
      <Telinga sisi={1} warnaKulit={warnaKulit} />
      {/* Tonjolan pipi (tulang pipi + pipi senyum) */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh geometry={GEO_BOLA} position={[s * 0.085, -0.04, 0.05]} scale={[0.04, 0.034, 0.032]}>
            <meshStandardMaterial color={warnaKulit} roughness={0.62} />
          </mesh>
          {param.pipi > 0.03 && (
            <mesh geometry={GEO_BOLA} position={[s * 0.098, -0.054, 0.092]} scale={[0.03, 0.02, 0.016]}>
              <meshStandardMaterial color="#c47a5e" roughness={0.85} transparent opacity={param.pipi * 0.38} />
            </mesh>
          )}
        </group>
      ))}
      {/* Dagu */}
      <mesh geometry={GEO_BOLA} position={[0, -0.16, 0.042]} scale={[0.038, 0.028, 0.034]}>
        <meshStandardMaterial color={warnaKulit} roughness={0.62} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Rambut berlapis & penutup kepala                                    */
/* ------------------------------------------------------------------ */

function HelaiRambut({ posisi, rotasi, skala, warna = RAMBUT }: {
  posisi: [number, number, number]; rotasi: [number, number, number];
  skala: [number, number, number]; warna?: string;
}) {
  return (
    <mesh geometry={GEO_HELAI} position={posisi} rotation={rotasi} scale={skala} castShadow>
      <meshStandardMaterial color={warna} roughness={0.52} />
    </mesh>
  );
}

function Rambut({ penuh }: { penuh: boolean }) {
  // Poni: helai meruncing menyapu dahi, panjang bervariasi.
  // Lapisan belakang & samping mengelilingi kepala.
  const keliling = [0.98, 1.3, 1.52, 1.92, 2.32, 2.72, 3.1, -3.1, -2.72, -2.32, -1.92, -1.52, -1.3, -0.98];
  return (
    <group>
      {/* Cangkang rambut mengikuti profil kepala: belakang-samping + pita poni */}
      <mesh geometry={GEO_RAMBUT_BELAKANG} scale={[1, 1, 0.94]} castShadow>
        <meshStandardMaterial color={RAMBUT} roughness={0.52} side={DoubleSide} />
      </mesh>
      <mesh geometry={GEO_RAMBUT_DEPAN} scale={[1, 1, 0.94]} castShadow>
        <meshStandardMaterial color={RAMBUT} roughness={0.52} side={DoubleSide} />
      </mesh>
      {/* Helai keliling: samping menutup sebagian telinga, belakang sampai tengkuk */}
      {keliling.filter((a) => penuh || Math.abs(a) > 1.0).map((a, i) => {
        const belakang = Math.abs(a) > 2.2;
        const panjang = belakang ? 0.24 : 0.17 + (i % 3) * 0.02;
        return (
          <HelaiRambut key={a}
            posisi={[Math.sin(a) * 0.148, belakang ? 0.03 : 0.055, Math.cos(a) * 0.138]}
            rotasi={[Math.cos(a) * 0.16, a, Math.sin(a) * -0.16]}
            skala={[0.056, panjang, 0.024]}
            warna={i % 2 ? '#2a1d15' : RAMBUT} />
        );
      })}
      {/* Cambang di depan telinga */}
      {[-1, 1].map((s) => (
        <HelaiRambut key={s} posisi={[s * 0.142, 0.045, 0.045]}
          rotasi={[0.08, s * 0.5, s * 0.1]} skala={[0.034, 0.13, 0.026]} />
      ))}
    </group>
  );
}

function Caping() {
  const cincin: { r: number; y: number }[] = [
    { r: 0.075, y: 0.146 }, { r: 0.125, y: 0.122 }, { r: 0.178, y: 0.098 },
    { r: 0.23, y: 0.073 }, { r: 0.278, y: 0.05 }, { r: 0.318, y: 0.028 }, { r: 0.346, y: 0.009 },
  ];
  const rusuk = Array.from({ length: 28 }, (_, i) => (i / 28) * Math.PI * 2);
  return (
    <group position={[0, 0.118, -0.008]} rotation={[0.07, 0, 0.035]}>
      {/* Anyaman dasar: kerucut melengkung dua sisi */}
      <mesh geometry={GEO_CAPING} scale={[1, 1, 0.96]} castShadow>
        <meshStandardMaterial color="#c2a068" roughness={0.92} side={DoubleSide} />
      </mesh>
      {/* Cincin anyaman konsentris mengikuti lereng */}
      {cincin.map((c, i) => (
        <mesh key={c.r} position={[0, c.y + 0.0025, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.96, 1]}>
          <torusGeometry args={[c.r, 0.0038, 6, 56]} />
          <meshStandardMaterial color={i % 2 ? '#a9854e' : '#d3b57c'} roughness={0.95} />
        </mesh>
      ))}
      {/* Rusuk radial bambu */}
      {rusuk.map((a, i) => (
        <group key={a} rotation={[0, a, 0]}>
          <mesh position={[0.182, 0.09, 0]} rotation={[0, 0, -0.47]}>
            <boxGeometry args={[0.37, 0.0045, 0.007]} />
            <meshStandardMaterial color={i % 2 ? '#b28c52' : '#c9a86a'} roughness={0.95} />
          </mesh>
        </group>
      ))}
      {/* Tepi diperkuat + simpul puncak */}
      <mesh position={[0, 0.002, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.96, 1]} castShadow>
        <torusGeometry args={[0.35, 0.009, 8, 60]} />
        <meshStandardMaterial color="#8f6c3a" roughness={0.92} />
      </mesh>
      <mesh geometry={GEO_HELAI} position={[0, 0.185, 0]} rotation={[Math.PI, 0, 0]} scale={[0.045, 0.07, 0.045]} castShadow>
        <meshStandardMaterial color="#8f6c3a" roughness={0.9} />
      </mesh>
      {/* Lingkaran dalam penopang kepala */}
      <mesh position={[0, 0.018, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.94, 1]}>
        <torusGeometry args={[0.152, 0.011, 8, 44]} />
        <meshStandardMaterial color="#7d5c30" roughness={0.95} />
      </mesh>
      {/* Tali dagu dua sisi */}
      {[1, -1].map((s) => (
        <mesh key={s} geometry={GEO_TALI_DAGU} scale={[s, 1, 1]}>
          <meshStandardMaterial color="#6e4f28" roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function PenutupKepala({ topi }: { topi: Topi }) {
  if (topi === 'caping') {
    return (
      <group>
        <Rambut penuh={false} />
        <Caping />
      </group>
    );
  }
  if (topi === 'peci') {
    return (
      <group>
        <Rambut penuh={false} />
        <group position={[0, 0.128, -0.012]} rotation={[0.03, 0, 0.03]}>
          <mesh geometry={GEO_PECI} scale={[1, 1, 0.94]} castShadow>
            <meshStandardMaterial color="#1d1a17" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.004, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.94, 1]}>
            <torusGeometry args={[0.148, 0.008, 8, 44]} />
            <meshStandardMaterial color="#33291f" roughness={0.9} />
          </mesh>
        </group>
      </group>
    );
  }
  if (topi === 'topi-biru') {
    const biru = redam('#2b5ea7', 0.25);
    return (
      <group>
        <Rambut penuh={false} />
        <mesh position={[0, 0.032, -0.018]} rotation={[-0.16, 0, 0]} scale={[1.05, 0.94, 1]} castShadow>
          <sphereGeometry args={[0.16, 44, 26, 0, Math.PI * 2, 0, 1.45]} />
          <meshStandardMaterial color={biru} roughness={0.85} side={DoubleSide} />
        </mesh>
        {/* Jahitan panel + kancing atas */}
        {[0, 1.05, 2.1, 3.14, -2.1, -1.05].map((a) => (
          <group key={a} rotation={[0, a, 0]}>
            <mesh position={[0, 0.115, 0.082]} rotation={[0.72, 0, 0]}>
              <boxGeometry args={[0.004, 0.15, 0.004]} />
              <meshStandardMaterial color={gelapkan(biru, 0.75)} roughness={0.9} />
            </mesh>
          </group>
        ))}
        <mesh geometry={GEO_BOLA} position={[0, 0.178, -0.018]} scale={[0.02, 0.012, 0.02]}>
          <meshStandardMaterial color={gelapkan(biru, 0.8)} roughness={0.85} />
        </mesh>
        {/* Lidah topi melengkung ke depan */}
        <mesh position={[0, 0.082, 0.17]} rotation={[0.16, 0, 0]} scale={[0.105, 0.012, 0.115]} castShadow>
          <cylinderGeometry args={[1, 1, 1, 36]} />
          <meshStandardMaterial color={gelapkan(biru, 0.88)} roughness={0.85} />
        </mesh>
      </group>
    );
  }
  return <Rambut penuh />;
}

/* ------------------------------------------------------------------ */
/* Badan berpakaian                                                    */
/* ------------------------------------------------------------------ */

function PolaKemeja({ pola, warna }: { pola: PolaBaju; warna: string }) {
  if (pola === 'polos') return null;
  const polaWarna = terangkan(warna, 0.42);
  if (pola === 'garis') {
    return (
      <group>
        {[0.94, 1.03, 1.12, 1.21].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}
            scale={[1, RASIO_TORSO_Z, 1]}>
            <torusGeometry args={[radiusTorso(y) + 0.0005, 0.0068, 8, 52]} />
            <meshStandardMaterial color={polaWarna} roughness={0.92} transparent opacity={0.5} />
          </mesh>
        ))}
      </group>
    );
  }
  const baris = [0.93, 1.015, 1.1, 1.185, 1.26];
  const sudut = [-1.2, -0.82, -0.44, -0.08, 0.3, 0.68, 1.06];
  return (
    <group>
      {baris.map((y, i) =>
        sudut.map((a) => {
          const aa = a + (i % 2 === 0 ? 0 : 0.19);
          if (Math.abs(aa) < 0.16) return null; // jangan menabrak plaket kancing
          const r = radiusTorso(y) + 0.002;
          const pos: [number, number, number] = [Math.sin(aa) * r, y, Math.cos(aa) * r * RASIO_TORSO_Z];
          return pola === 'motif' ? (
            <mesh key={`${y}-${a}`} position={pos} rotation={[0, aa, Math.PI / 4]}>
              <boxGeometry args={[0.021, 0.021, 0.005]} />
              <meshStandardMaterial color={polaWarna} roughness={0.92} transparent opacity={0.55} />
            </mesh>
          ) : (
            <mesh key={`${y}-${a}`} geometry={GEO_BOLA} position={pos} rotation={[0, aa, 0]}
              scale={[0.013, 0.013, 0.006]}>
              <meshStandardMaterial color={polaWarna} roughness={0.92} transparent opacity={0.8} />
            </mesh>
          );
        }),
      )}
    </group>
  );
}

function Badan({ warnaBaju, polaBaju, warnaCelana, warnaKulit }: {
  warnaBaju: string; polaBaju: PolaBaju; warnaCelana: string; warnaKulit: string;
}) {
  const kain = redam(warnaBaju, 0.38);
  const kainGelap = gelapkan(kain, 0.8);
  const kainTerang = terangkan(kain, 0.09);
  const celana = redam(warnaCelana, 0.22);
  return (
    <group>
      {/* Leher + trapezius */}
      <mesh geometry={GEO_LEHER} position={[0, 1.3, 0.004]} castShadow>
        <meshStandardMaterial color={gelapkan(warnaKulit, 0.95)} roughness={0.62} />
      </mesh>
      <mesh geometry={GEO_BOLA} position={[0, 1.328, -0.012]} scale={[0.112, 0.05, 0.08]}>
        <meshStandardMaterial color={gelapkan(warnaKulit, 0.93)} roughness={0.62} />
      </mesh>
      {/* Bayangan di bawah rahang */}
      <mesh position={[0, 1.432, 0.006]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.9, 1]}>
        <torusGeometry args={[0.05, 0.012, 8, 32]} />
        <meshStandardMaterial color={gelapkan(warnaKulit, 0.78)} roughness={0.7} />
      </mesh>

      {/* Kemeja: torso profil melengkung elips */}
      <mesh geometry={GEO_TORSO} scale={[1, 1, RASIO_TORSO_Z]} castShadow>
        <meshStandardMaterial color={kain} roughness={0.94} />
      </mesh>
      <PolaKemeja pola={polaBaju} warna={kain} />
      {/* Bahu membulat menyambung lengan */}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={GEO_BOLA} position={[s * 0.15, 1.295, 0]} scale={[0.06, 0.056, 0.056]} castShadow>
          <meshStandardMaterial color={kain} roughness={0.94} />
        </mesh>
      ))}
      {/* Kelim bawah kemeja + jahitan */}
      <mesh position={[0, 0.885, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, RASIO_TORSO_Z, 1]}>
        <torusGeometry args={[0.158, 0.009, 8, 52]} />
        <meshStandardMaterial color={kainGelap} roughness={0.94} />
      </mesh>

      {/* Kerah V: dua daun kerah miring + kerah belakang */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.052, 1.338, 0.082]} rotation={[0.28, s * -0.42, s * 0.72]} castShadow>
          <boxGeometry args={[0.105, 0.038, 0.008]} />
          <meshStandardMaterial color={kainTerang} roughness={0.92} />
        </mesh>
      ))}
      <mesh position={[0, 1.362, -0.028]} rotation={[Math.PI / 2 - 0.35, 0, 0]} scale={[1, 0.85, 1]}>
        <torusGeometry args={[0.072, 0.016, 8, 36, Math.PI]} />
        <meshStandardMaterial color={kainTerang} roughness={0.92} />
      </mesh>
      {/* Kulit dada terlihat di V kerah */}
      <mesh geometry={GEO_BOLA} position={[0, 1.328, 0.052]} scale={[0.036, 0.042, 0.026]}>
        <meshStandardMaterial color={warnaKulit} roughness={0.62} />
      </mesh>

      {/* Plaket kancing: strip mengikuti permukaan dada + kancing berlubang */}
      {[1.27, 1.19, 1.11, 1.03, 0.95].map((y) => {
        const z = radiusTorso(y) * RASIO_TORSO_Z;
        return (
          <group key={y}>
            <mesh position={[0, y, z + 0.001]} rotation={[-0.06, 0, 0]}>
              <boxGeometry args={[0.028, 0.082, 0.005]} />
              <meshStandardMaterial color={kainTerang} roughness={0.92} />
            </mesh>
            <mesh geometry={GEO_BOLA} position={[0, y, z + 0.007]} scale={[0.011, 0.011, 0.005]}>
              <meshStandardMaterial color="#3a3128" roughness={0.45} />
            </mesh>
            {[-0.004, 0.004].map((dx) => (
              <mesh key={dx} geometry={GEO_BOLA} position={[dx, y, z + 0.011]} scale={[0.0016, 0.0016, 0.0012]}>
                <meshStandardMaterial color="#171310" roughness={0.6} />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* Saku dada kiri + tutup + jahitan */}
      <group position={[0.088, 1.155, 0.088]} rotation={[0, 0.52, 0]}>
        <mesh>
          <boxGeometry args={[0.072, 0.082, 0.007]} />
          <meshStandardMaterial color={kainGelap} roughness={0.94} />
        </mesh>
        <mesh position={[0, 0.048, 0.003]}>
          <boxGeometry args={[0.076, 0.026, 0.009]} />
          <meshStandardMaterial color={kainTerang} roughness={0.92} />
        </mesh>
        <mesh geometry={GEO_BOLA} position={[0, 0.048, 0.01]} scale={[0.008, 0.008, 0.004]}>
          <meshStandardMaterial color="#3a3128" roughness={0.45} />
        </mesh>
      </group>

      {/* Lipatan kain: garis vertikal bergelombang di sisi & bawah dada */}
      {[-0.115, -0.062, 0.062, 0.115].map((x, i) => {
        const y = 1.04;
        const r = radiusTorso(y);
        const z = RASIO_TORSO_Z * Math.sqrt(Math.max(r * r - x * x, 0.001));
        return (
          <mesh key={x} geometry={GEO_LIPATAN} position={[x, y, z + 0.001]}
            rotation={[0, x * 3.2, (i % 2 ? -1 : 1) * 0.04]} scale={[1, 0.34, 1]}>
            <meshStandardMaterial color={kainGelap} roughness={0.96} transparent opacity={0.55} />
          </mesh>
        );
      })}
      {/* Kerutan ketiak */}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={GEO_LIPATAN} position={[s * 0.148, 1.19, 0.045]}
          rotation={[0, s * 0.9, s * 0.5]} scale={[0.8, 0.16, 0.8]}>
          <meshStandardMaterial color={kainGelap} roughness={0.96} transparent opacity={0.5} />
        </mesh>
      ))}

      {/* Pinggul celana + ikat pinggang + saku + resleting */}
      <mesh geometry={GEO_PINGGUL} scale={[1, 1, 0.68]} castShadow>
        <meshStandardMaterial color={celana} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.902, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.68, 1]}>
        <torusGeometry args={[0.15, 0.012, 8, 48]} />
        <meshStandardMaterial color={gelapkan(celana, 0.82)} roughness={0.95} />
      </mesh>
      {[-0.09, -0.045, 0, 0.045, 0.09].map((x) => (
        <mesh key={x} position={[x, 0.902, 0.68 * Math.sqrt(Math.max(0.152 ** 2 - x * x, 0.001)) + 0.004]}
          rotation={[0, x * 4, 0]}>
          <boxGeometry args={[0.013, 0.026, 0.005]} />
          <meshStandardMaterial color={gelapkan(celana, 0.75)} roughness={0.95} />
        </mesh>
      ))}
      <mesh position={[0, 0.855, 0.112]}>
        <boxGeometry args={[0.008, 0.11, 0.005]} />
        <meshStandardMaterial color={gelapkan(celana, 0.72)} roughness={0.95} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.118, 0.875, 0.072]} rotation={[0, s * 0.75, s * -0.5]}>
          <boxGeometry args={[0.07, 0.009, 0.006]} />
          <meshStandardMaterial color={gelapkan(celana, 0.78)} roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Tangan berjari                                                      */
/* ------------------------------------------------------------------ */

function Tangan({ sisi, genggam, warnaKulit }: { sisi: 1 | -1; genggam: number; warnaKulit: string }) {
  // Origin pergelangan; telapak ke -Y, jari melanjutkan ke -Y lalu menekuk ke +Z.
  const jari = [
    { x: -0.027, panjang: 0.072, r: 0.0095 },
    { x: -0.009, panjang: 0.084, r: 0.01 },
    { x: 0.009, panjang: 0.079, r: 0.0095 },
    { x: 0.026, panjang: 0.06, r: 0.0085 },
  ];
  const tekuk = 0.18 + genggam * 1.5;
  return (
    <group>
      {/* Telapak + punggung tangan */}
      <mesh geometry={GEO_TELAPAK} position={[0, -0.042, 0]} scale={[0.04, 0.058, 0.018]} castShadow>
        <meshStandardMaterial color={warnaKulit} roughness={0.62} />
      </mesh>
      <mesh geometry={GEO_TELAPAK} position={[0, -0.078, 0.002]} scale={[0.04, 0.026, 0.02]}>
        <meshStandardMaterial color={gelapkan(warnaKulit, 0.97)} roughness={0.62} />
      </mesh>
      {/* Empat jari, dua ruas, menekuk sesuai genggaman */}
      {jari.map((j) => (
        <group key={j.x} position={[j.x, -0.088, 0.004]} rotation={[-tekuk * 0.55, 0, j.x * 1.1]}>
          <mesh geometry={GEO_JARI} position={[0, -j.panjang * 0.28, 0]}
            scale={[j.r * 2, j.panjang * 0.34, j.r * 2]} castShadow>
            <meshStandardMaterial color={warnaKulit} roughness={0.62} />
          </mesh>
          <group position={[0, -j.panjang * 0.56, 0]} rotation={[-tekuk * 0.75, 0, 0]}>
            <mesh geometry={GEO_JARI} position={[0, -j.panjang * 0.22, 0]}
              scale={[j.r * 1.8, j.panjang * 0.27, j.r * 1.8]} castShadow>
              <meshStandardMaterial color={gelapkan(warnaKulit, 0.98)} roughness={0.62} />
            </mesh>
            {/* Kuku */}
            <mesh geometry={GEO_BOLA} position={[0, -j.panjang * 0.42, -j.r * 0.75]}
              scale={[j.r * 0.72, j.r * 0.95, j.r * 0.32]}>
              <meshStandardMaterial color="#d9b8a4" roughness={0.4} />
            </mesh>
          </group>
        </group>
      ))}
      {/* Ibu jari di sisi dalam, menyilang saat menggenggam */}
      <group position={[-sisi * 0.04, -0.052, 0.01]}
        rotation={[-0.35 - genggam * 0.5, 0, sisi * (0.75 - genggam * 0.35)]}>
        <mesh geometry={GEO_JARI} position={[0, -0.026, 0]} scale={[0.021, 0.03, 0.021]} castShadow>
          <meshStandardMaterial color={warnaKulit} roughness={0.62} />
        </mesh>
        <group position={[0, -0.052, 0]} rotation={[-tekuk * 0.5, 0, 0]}>
          <mesh geometry={GEO_JARI} position={[0, -0.02, 0]} scale={[0.019, 0.024, 0.019]}>
            <meshStandardMaterial color={gelapkan(warnaKulit, 0.98)} roughness={0.62} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Sapu & ember                                                        */
/* ------------------------------------------------------------------ */

function Sapu({ kepalaDiAtas }: { kepalaDiAtas: boolean }) {
  // Origin di genggaman. Kipas ijuk lebar di bawah, gagang panjang ke atas.
  const untaian = Array.from({ length: 19 }, (_, i) => i - 9);
  const warnaIjuk = ['#b99a5e', '#a8894e', '#c9ac70', '#96793f'];
  return (
    <group rotation={[0, kepalaDiAtas ? Math.PI : 0, kepalaDiAtas ? -0.12 : 0.1]}>
      <mesh geometry={GEO_GAGANG} castShadow>
        <meshStandardMaterial color="#7d5630" roughness={0.88} />
      </mesh>
      {/* Serat kayu gagang */}
      {[0.6, 2.4, 4.2].map((a) => (
        <mesh key={a} position={[Math.cos(a) * 0.0165, 0.02, Math.sin(a) * 0.0165]}>
          <cylinderGeometry args={[0.0018, 0.0018, 0.8, 5]} />
          <meshStandardMaterial color="#5f3f20" roughness={0.92} />
        </mesh>
      ))}
      {/* Lilitan pegangan */}
      {[-0.035, 0, 0.035].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.0195, 0.004, 6, 20]} />
          <meshStandardMaterial color="#4e3418" roughness={0.95} />
        </mesh>
      ))}
      {/* Siluet kipas di belakang untaian agar terbaca dari jauh */}
      <mesh geometry={GEO_KIPAS} position={[0, -0.335, -0.016]} castShadow>
        <meshStandardMaterial color="#8f743f" roughness={0.97} side={DoubleSide} />
      </mesh>
      {/* Untaian ijuk menyebar membentuk kipas */}
      {untaian.map((i) => {
        const sebar = i / 9;
        return (
          <mesh key={i} geometry={GEO_HELAI}
            position={[sebar * 0.105, -0.5 - Math.abs(sebar) * 0.012, (Math.abs(i) % 3 - 1) * 0.011]}
            rotation={[0, 0, -sebar * 0.62]}
            scale={[0.025, 0.35 - Math.abs(sebar) * 0.04, 0.016]}
            castShadow>
            <meshStandardMaterial color={warnaIjuk[Math.abs(i) % 4]} roughness={0.97} />
          </mesh>
        );
      })}
      {/* Ikatan ijuk tiga lapis */}
      {[-0.345, -0.385, -0.425].map((y, i) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.3 - i * 0.1, 0.55, 1]}>
          <torusGeometry args={[0.031, 0.008, 8, 28]} />
          <meshStandardMaterial color={i === 1 ? '#6e4f28' : '#86622f'} roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function Ember() {
  return (
    <group>
      <mesh geometry={GEO_EMBER} castShadow>
        <meshStandardMaterial color={redam('#3b7ca8', 0.3)} roughness={0.55} side={DoubleSide} />
      </mesh>
      {/* Bibir + rusuk penguat */}
      <mesh position={[0, 0.13, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.164, 0.011, 8, 44]} />
        <meshStandardMaterial color={redam('#2f658c', 0.3)} roughness={0.55} />
      </mesh>
      <mesh position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.146, 0.006, 6, 44]} />
        <meshStandardMaterial color={redam('#2f658c', 0.3)} roughness={0.6} />
      </mesh>
      {/* Air */}
      <mesh position={[0, 0.085, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.148, 40]} />
        <meshStandardMaterial color="#9fc4d4" roughness={0.18} />
      </mesh>
      <mesh geometry={GEO_GAGANG_EMBER} castShadow>
        <meshStandardMaterial color="#4a4a4c" roughness={0.45} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Lengan & kaki                                                       */
/* ------------------------------------------------------------------ */

function Lengan({ sisi, sudut, warnaBaju, warnaKulit, genggam, children }: {
  sisi: 1 | -1; sudut: SudutLengan; warnaBaju: string; warnaKulit: string;
  genggam: number; children?: React.ReactNode;
}) {
  const kain = redam(warnaBaju, 0.38);
  return (
    <group position={[sisi * 0.185, 1.298, 0]} rotation={[sudut.x, 0, sudut.z]}>
      {/* Lengan atas kulit + lengan baju pendek bermanset */}
      <mesh geometry={GEO_LENGAN_ATAS} castShadow>
        <meshStandardMaterial color={warnaKulit} roughness={0.62} />
      </mesh>
      <mesh geometry={GEO_LENGAN_BAJU} scale={[1, 1, 0.92]} castShadow>
        <meshStandardMaterial color={kain} roughness={0.94} />
      </mesh>
      <mesh position={[0, -0.152, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.92, 1]}>
        <torusGeometry args={[0.06, 0.008, 8, 32]} />
        <meshStandardMaterial color={gelapkan(kain, 0.82)} roughness={0.94} />
      </mesh>
      {/* Lipatan lengan baju */}
      <mesh geometry={GEO_LIPATAN} position={[sisi * 0.052, -0.075, 0.032]}
        rotation={[0, sisi * 0.7, sisi * 0.12]} scale={[0.7, 0.13, 0.7]}>
        <meshStandardMaterial color={gelapkan(kain, 0.8)} roughness={0.96} transparent opacity={0.5} />
      </mesh>
      {/* Siku → lengan bawah → tangan */}
      <group position={[0, -0.272, 0]} rotation={[sudut.siku, 0, 0]}>
        <mesh geometry={GEO_LENGAN_BAWAH} castShadow>
          <meshStandardMaterial color={warnaKulit} roughness={0.62} />
        </mesh>
        <group position={[0, -0.252, 0]}>
          <Tangan sisi={sisi} genggam={genggam} warnaKulit={warnaKulit} />
          {children}
        </group>
      </group>
    </group>
  );
}

function Sepatu({ sisi }: { sisi: 1 | -1 }) {
  const atas = '#5d4a38';
  return (
    <group position={[0, -0.372, 0]}>
      {/* Sol ekstrusi berbentuk tapak + garis sol tengah */}
      <mesh geometry={GEO_TAPAK_SEPATU} position={[0, 0.002, 0]} castShadow>
        <meshStandardMaterial color="#3c332a" roughness={0.9} />
      </mesh>
      <mesh geometry={GEO_TAPAK_SEPATU} position={[0, 0.024, 0]} scale={[0.97, 0.45, 0.985]}>
        <meshStandardMaterial color="#cbbfa8" roughness={0.85} />
      </mesh>
      {/* Badan sepatu: kubah memanjang, tumit lebih tinggi */}
      <mesh geometry={GEO_BOLA} position={[0, 0.032, 0.038]} scale={[0.047, 0.042, 0.118]} castShadow>
        <meshStandardMaterial color={atas} roughness={0.78} />
      </mesh>
      <mesh geometry={GEO_BOLA} position={[0, 0.052, -0.045]} scale={[0.045, 0.052, 0.055]} castShadow>
        <meshStandardMaterial color={gelapkan(atas, 0.92)} roughness={0.78} />
      </mesh>
      {/* Ujung jari + jahitan */}
      <mesh geometry={GEO_BOLA} position={[0, 0.026, 0.128]} scale={[0.046, 0.03, 0.052]}>
        <meshStandardMaterial color={terangkan(atas, 0.1)} roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.038, 0.098]} rotation={[0.5, 0, 0]} scale={[1, 0.55, 1]}>
        <torusGeometry args={[0.044, 0.0028, 6, 28, Math.PI]} />
        <meshStandardMaterial color="#cbbfa8" roughness={0.85} />
      </mesh>
      {/* Lidah + tali bersilang */}
      <mesh position={[0, 0.072, 0.028]} rotation={[0.55, 0, 0]}>
        <boxGeometry args={[0.045, 0.07, 0.01]} />
        <meshStandardMaterial color={gelapkan(atas, 0.85)} roughness={0.85} />
      </mesh>
      {[0.062, 0.038, 0.014].map((z, i) => (
        <group key={z}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[0, 0.082 - i * 0.011, z]} rotation={[0.35, s * 0.5, Math.PI / 2]}>
              <cylinderGeometry args={[0.0035, 0.0035, 0.062, 6]} />
              <meshStandardMaterial color="#ddd2bc" roughness={0.9} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Lubang tali */}
      {[-1, 1].map((sx) => [0.062, 0.038, 0.014].map((z, i) => (
        <mesh key={`${sx}-${z}`} geometry={GEO_BOLA}
          position={[sx * 0.03, 0.08 - i * 0.011, z]} scale={[0.004, 0.004, 0.004]}>
          <meshStandardMaterial color="#2c241c" roughness={0.6} />
        </mesh>
      )))}
      {/* Tarikan tumit */}
      <mesh position={[0, 0.098, -0.082]} rotation={[0.3, 0, 0]}>
        <torusGeometry args={[0.014, 0.0035, 6, 16, Math.PI]} />
        <meshStandardMaterial color={gelapkan(atas, 0.8)} roughness={0.85} />
      </mesh>
      <group position={[sisi * 0.001, 0, 0]} />
    </group>
  );
}

function Sandal({ warnaKulit }: { warnaKulit: string }) {
  return (
    <group position={[0, -0.372, 0]}>
      {/* Sol jepit berbentuk tapak */}
      <mesh geometry={GEO_TAPAK_SANDAL} position={[0, 0.002, 0]} castShadow>
        <meshStandardMaterial color="#3f4a50" roughness={0.9} />
      </mesh>
      <mesh geometry={GEO_TAPAK_SANDAL} position={[0, 0.016, 0]} scale={[0.96, 0.4, 0.98]}>
        <meshStandardMaterial color="#55636a" roughness={0.92} />
      </mesh>
      {/* Kaki di atas sol: punggung kaki + jari */}
      <mesh geometry={GEO_BOLA} position={[0, 0.032, 0.02]} scale={[0.042, 0.034, 0.105]} castShadow>
        <meshStandardMaterial color={warnaKulit} roughness={0.62} />
      </mesh>
      {[-0.03, -0.015, 0, 0.015, 0.029].map((x, i) => (
        <mesh key={x} geometry={GEO_JARI} position={[x, 0.02, 0.138 - Math.abs(i - 1) * 0.006]}
          rotation={[Math.PI / 2 - 0.18, 0, 0]}
          scale={[0.018 - i * 0.0013, 0.024 - i * 0.0022, 0.016 - i * 0.0012]}>
          <meshStandardMaterial color={warnaKulit} roughness={0.62} />
        </mesh>
      ))}
      {/* Strap Y jepit + tiang antar jari */}
      {[1, -1].map((s) => (
        <mesh key={s} geometry={GEO_STRAP} scale={[s, 1, 1]} castShadow>
          <meshStandardMaterial color="#7a4a2e" roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 0.026, 0.15]}>
        <cylinderGeometry args={[0.006, 0.007, 0.035, 10]} />
        <meshStandardMaterial color="#7a4a2e" roughness={0.8} />
      </mesh>
    </group>
  );
}

function Kaki({ sisi, sudut, warnaCelana, warnaKulit, alasKaki }: {
  sisi: 1 | -1; sudut: SudutKaki; warnaCelana: string; warnaKulit: string; alasKaki: AlasKaki;
}) {
  const celana = redam(warnaCelana, 0.22);
  return (
    <group position={[sisi * 0.088, 0.862, 0]} rotation={[sudut.x, 0, sudut.z]}>
      {/* Paha celana + lipatan depan */}
      <mesh geometry={GEO_PAHA} scale={[1, 1, 0.88]} castShadow>
        <meshStandardMaterial color={celana} roughness={0.95} />
      </mesh>
      <mesh geometry={GEO_LIPATAN} position={[sisi * 0.03, -0.2, 0.058]}
        rotation={[0, sisi * 0.4, sisi * 0.05]} scale={[0.8, 0.3, 0.8]}>
        <meshStandardMaterial color={gelapkan(celana, 0.8)} roughness={0.96} transparent opacity={0.5} />
      </mesh>
      {/* Lutut → betis celana 3/4 bermanset + betis kulit */}
      <group position={[0, -0.42, 0]} rotation={[sudut.lutut, 0, 0]}>
        <mesh geometry={GEO_BETIS} castShadow>
          <meshStandardMaterial color={warnaKulit} roughness={0.62} />
        </mesh>
        <mesh geometry={GEO_BETIS_CELANA} scale={[1, 1, 0.9]} castShadow>
          <meshStandardMaterial color={celana} roughness={0.95} />
        </mesh>
        <mesh position={[0, -0.152, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.9, 1]}>
          <torusGeometry args={[0.064, 0.01, 8, 32]} />
          <meshStandardMaterial color={gelapkan(celana, 0.84)} roughness={0.95} />
        </mesh>
        {/* Mata kaki */}
        {[-1, 1].map((s) => (
          <mesh key={s} geometry={GEO_BOLA} position={[s * 0.027, -0.352, 0]} scale={[0.011, 0.014, 0.013]}>
            <meshStandardMaterial color={gelapkan(warnaKulit, 0.95)} roughness={0.62} />
          </mesh>
        ))}
        {alasKaki === 'sepatu' ? <Sepatu sisi={sisi} /> : <Sandal warnaKulit={warnaKulit} />}
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Komponen utama                                                      */
/* ------------------------------------------------------------------ */

export function Karakter({
  posisi = [0, 0, 0],
  rotasiY = 0,
  skala = 1,
  warnaBaju = '#2e7d32',
  polaBaju = 'motif',
  topi = 'rambut',
  ekspresi = 'senyum',
  ekspresiDari,
  frameTransisiMulai,
  progresEkspresi,
  bicara = false,
  kedip = true,
  pose = 'berdiri',
  frame = 0,
  bawaSapu = false,
  bawaEmber = false,
  warnaKulit,
  warnaCelana = '#5a4632',
  alasKaki,
}: KarakterProps) {
  const p = hitungPose(pose, ekspresi, frame);
  const skalaVec: [number, number, number] =
    typeof skala === 'number' ? [skala, skala, skala] : skala;
  const sapuDiAtas = pose === 'lari' || pose === 'jalan';
  if (bawaSapu && sapuDiAtas) {
    p.lenganKanan = { x: -2.35 + Math.sin((frame / FPS) * 8) * 0.1, z: -0.28, siku: -0.32 };
  }
  const kulit = warnaKulit ?? (topi === 'caping' ? '#a06a44' : '#b07a52');
  const alas: AlasKaki = alasKaki ?? (topi === 'caping' ? 'sandal' : 'sepatu');
  const param = hitungParamWajah({
    ekspresi, ekspresiDari, frameTransisiMulai, progresEkspresi,
    bicara, kedip, frame, geserKedip: topi === 'caping' ? 1.7 : 0,
  });

  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skalaVec}>
      <group position={[0, p.badanY, 0]} rotation={[p.badanRotX, 0, 0]}>
        <Kaki sisi={1} sudut={p.kakiKiri} warnaCelana={warnaCelana} warnaKulit={kulit} alasKaki={alas} />
        <Kaki sisi={-1} sudut={p.kakiKanan} warnaCelana={warnaCelana} warnaKulit={kulit} alasKaki={alas} />
        <Badan warnaBaju={warnaBaju} polaBaju={polaBaju} warnaCelana={warnaCelana} warnaKulit={kulit} />

        <Lengan sisi={1} sudut={p.lenganKiri} warnaBaju={warnaBaju} warnaKulit={kulit}
          genggam={bawaEmber && pose !== 'membawa' ? 0.95 : p.genggamKiri}>
          {bawaEmber && pose !== 'membawa' && (
            <group position={[0, -0.42, 0.02]}>
              <Ember />
            </group>
          )}
        </Lengan>
        <Lengan sisi={-1} sudut={p.lenganKanan} warnaBaju={warnaBaju} warnaKulit={kulit}
          genggam={bawaSapu ? 1 : p.genggamKanan}>
          {bawaSapu && (
            <group position={[0, -0.055, 0.012]}>
              <Sapu kepalaDiAtas={sapuDiAtas} />
            </group>
          )}
        </Lengan>

        {bawaEmber && pose === 'membawa' && (
          <group position={[0, 0.72, 0.34]}>
            <Ember />
          </group>
        )}

        {/* Kepala: pusat 1,52, puncak ±1,71 — total manusia 1,70 m */}
        <group position={[0, 1.52, 0]} rotation={[p.kepalaRotX, 0, p.kepalaRotZ]}>
          <mesh geometry={GEO_KEPALA} scale={[1, 1, 0.92]} castShadow>
            <meshStandardMaterial color={kulit} roughness={0.62} />
          </mesh>
          <Wajah param={param} warnaKulit={kulit} />
          <PenutupKepala topi={topi} />
        </group>
      </group>
    </group>
  );
}

export default Karakter;
