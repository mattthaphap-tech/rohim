/**
 * karakter.tsx — Karakter stylized mulus gaya Asal Mula (versi original kita).
 *
 * Desain ulang (permintaan Matt: "karakter yang mulus dan logis, bentuk
 * bebas"): kepala besar ±0,52 m dari total 1,70 m, badan ramping, semua
 * permukaan profil melengkung halus (lathe spline segmen tinggi + bola/
 * kapsul yang menyatu), siluet bersih tanpa detail mikro yang tak terbaca.
 * Wajah besar: mata oval besar, alis tebal, mulut ekspresif — terbaca dari
 * medium shot. Pakaian kontras tegas: kemeja jenuh (hijau Rian / biru garis
 * tetangga) melawan celana cokelat sangat gelap, kerah V + manset + kelim
 * bertrim terang, pola besar (garis krem tebal / motif belah ketupat krem).
 *
 * Skala terkunci: 1 satuan = 1 meter, tinggi total 1,70 m (puncak kepala),
 * origin di tanah, wajah +Z. Kepala pusat y=1,44 · bahu 1,13 · pinggul
 * 0,80 · lutut 0,44 · mata kaki 0,10. API props sama seperti sebelumnya.
 *
 * Ekspresi parameter kontinu (mata/alis/mulut/pipi) bertransisi smoothstep
 * 0,3 dtk via ekspresiDari+frameTransisiMulai atau progresEkspresi; kedip
 * periodik otomatis, mulut bergerak bila bicara. Pose ber-easing/bob halus,
 * anggota badan menjauhi torso agar tidak menembus badan. Sapu dipegang
 * tegak di samping (fan ijuk di bawah), saat lari/jalan dipanggul miring,
 * dan pose menunjuk sambil membawa sapu menunjuk dengan tangan bebas.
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
  SplineCurve,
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
export type Pose = 'berdiri' | 'jalan' | 'lari' | 'menunjuk' | 'membawa' | 'jongkok'
  | 'membuka' | 'menyemprot' | 'menggiring';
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
  /** Warna kemeja. Default hijau. */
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
  /** Pegang sapu di tangan kanan. */
  bawaSapu?: boolean;
  /** Bawa ember (di depan dada saat pose 'membawa', selain itu di tangan kiri). */
  bawaEmber?: boolean;
  /** Warna kulit. Default cokelat hangat; caping sedikit lebih gelap. */
  warnaKulit?: string;
  /** Warna celana 3/4 (digelapkan agar kontras dengan kemeja). */
  warnaCelana?: string;
  /** Alas kaki. Default: caping → sandal, selain itu sepatu. */
  alasKaki?: AlasKaki;
}

const FPS = 30;
const DURASI_TRANSISI = 0.3 * FPS; // 0,3 dtk

/* ------------------------------------------------------------------ */
/* Warna                                                               */
/* ------------------------------------------------------------------ */

function redam(hex: string, kadar = 0.12): string {
  return `#${new Color(hex).lerp(new Color('#8a7a68'), kadar).getHexString()}`;
}
function gelapkan(hex: string, faktor = 0.78): string {
  return `#${new Color(hex).multiplyScalar(faktor).getHexString()}`;
}
function terangkan(hex: string, kadar = 0.2): string {
  return `#${new Color(hex).lerp(new Color('#ffffff'), kadar).getHexString()}`;
}
const KREM = '#f3e6c8';

/* ------------------------------------------------------------------ */
/* Geometri mulus: profil spline -> lathe segmen tinggi                */
/* ------------------------------------------------------------------ */

/**
 * Lathe dari titik kontrol [radius, y] yang dihaluskan kurva spline,
 * sehingga siluet melengkung mulus tanpa sudut patah antar titik.
 */
function latheHalus(titik: [number, number][], segmen = 56, sampel = 56): LatheGeometry {
  // Profil boleh ditulis atas->bawah (lengan/kaki); lathe butuh y menaik
  // agar normal menghadap keluar.
  const urut = titik[0][1] > titik[titik.length - 1][1] ? [...titik].reverse() : titik;
  const kurva = new SplineCurve(urut.map(([r, y]) => new Vector2(r, y)));
  const pts = kurva.getPoints(sampel);
  // Jaga y monoton (spline bisa overshoot tipis) agar normal tidak terbalik.
  let yTerakhir = -Infinity;
  const bersih = pts.map((p: Vector2) => {
    yTerakhir = Math.max(yTerakhir + 0.0004, p.y);
    return new Vector2(Math.max(p.x, 0.0015), yTerakhir);
  });
  const geo = new LatheGeometry(bersih, segmen);
  geo.computeVertexNormals();
  return geo;
}

function latheParsial(titik: [number, number][], phiMulai: number, phiPanjang: number): LatheGeometry {
  const kurva = new SplineCurve(titik.map(([r, y]) => new Vector2(r, y)));
  const pts = kurva.getPoints(44).map((p: Vector2) => new Vector2(Math.max(p.x, 0.0015), p.y));
  const geo = new LatheGeometry(pts, 56, phiMulai, phiPanjang);
  geo.computeVertexNormals();
  return geo;
}

/** Kepala besar: dagu membulat → pipi lebar → dahi → ubun-ubun. Tinggi 0,52. */
const GEO_KEPALA = latheHalus([
  [0.02, -0.255], [0.095, -0.242], [0.15, -0.21], [0.185, -0.16],
  [0.208, -0.095], [0.219, -0.025], [0.22, 0.045], [0.211, 0.115],
  [0.19, 0.172], [0.152, 0.217], [0.098, 0.246], [0.02, 0.26],
], 64);

/** Cangkang rambut belakang+samping (wajah terbuka ±60°). */
const GEO_RAMBUT = latheParsial([
  [0.212, -0.1], [0.228, -0.03], [0.232, 0.045], [0.223, 0.115],
  [0.202, 0.175], [0.163, 0.222], [0.108, 0.252], [0.02, 0.272],
], 1.02, Math.PI * 2 - 2.04);

/** Leher pendek berisi. */
const GEO_LEHER = latheHalus([
  [0.072, 1.06], [0.064, 1.13], [0.06, 1.2], [0.066, 1.27],
], 36);

/** Torso kemeja: kelim mengembang → pinggang → dada → bahu melandai. */
const GEO_TORSO = latheHalus([
  [0.03, 0.735], [0.145, 0.742], [0.188, 0.772], [0.202, 0.832],
  [0.192, 0.902], [0.179, 0.982], [0.188, 1.052], [0.2, 1.11],
  [0.19, 1.16], [0.155, 1.2], [0.1, 1.226], [0.056, 1.236],
], 60);

/** Pinggul celana di bawah kelim kemeja. */
const GEO_PINGGUL = latheHalus([
  [0.04, 0.648], [0.115, 0.662], [0.16, 0.7], [0.182, 0.752],
  [0.186, 0.812], [0.172, 0.862], [0.12, 0.888],
], 52);

/** Lengan atas kulit: bahu berisi meruncing ke siku. Origin bahu, ke -Y. */
const GEO_LENGAN_ATAS = latheHalus([
  [0.02, 0.03], [0.056, 0.012], [0.06, -0.06], [0.054, -0.14],
  [0.047, -0.21], [0.044, -0.26],
], 36);

/** Lengan bawah: perut otot dekat siku meruncing ke pergelangan. Origin siku. */
const GEO_LENGAN_BAWAH = latheHalus([
  [0.045, 0.01], [0.052, -0.05], [0.047, -0.12], [0.039, -0.19], [0.034, -0.24],
], 36);

/** Lengan baju pendek mengembang halus ke manset. Origin bahu. */
const GEO_LENGAN_BAJU = latheHalus([
  [0.03, 0.055], [0.07, 0.035], [0.086, -0.02], [0.088, -0.09], [0.092, -0.15], [0.094, -0.175],
], 44);

/** Paha celana berisi meruncing ke lutut. Origin pinggul, ke -Y. */
const GEO_PAHA = latheHalus([
  [0.06, 0.045], [0.088, 0.0], [0.086, -0.1], [0.076, -0.21],
  [0.066, -0.31], [0.06, -0.36],
], 40);

/** Celana 3/4 di bawah lutut, sedikit mengembang ke manset. Origin lutut. */
const GEO_BETIS_CELANA = latheHalus([
  [0.062, 0.02], [0.068, -0.05], [0.07, -0.1], [0.073, -0.135],
], 40);

/** Betis kulit: tonjolan otot lalu meruncing ke mata kaki. Origin lutut. */
const GEO_BETIS = latheHalus([
  [0.052, 0.01], [0.058, -0.07], [0.052, -0.15], [0.042, -0.24],
  [0.034, -0.31], [0.032, -0.34],
], 36);

/** Caping: kerucut melengkung cembung halus, puncak ke tepi lebar. */
const GEO_CAPING = latheHalus([
  [0.36, 0.0], [0.345, 0.014], [0.305, 0.04], [0.25, 0.072],
  [0.185, 0.106], [0.12, 0.136], [0.06, 0.158], [0.016, 0.172],
], 64);

/** Peci membulat. */
const GEO_PECI = latheHalus([
  [0.205, 0], [0.21, 0.05], [0.2, 0.11], [0.17, 0.15], [0.11, 0.175], [0.02, 0.185],
], 52);

/** Ember dinding melengkung. */
const GEO_EMBER = latheHalus([
  [0.02, -0.125], [0.105, -0.122], [0.125, -0.095], [0.142, -0.03],
  [0.155, 0.05], [0.162, 0.115], [0.166, 0.13],
], 48);

/** Gagang sapu meruncing halus. Origin genggaman. */
const GEO_GAGANG = latheHalus([
  [0.014, -0.32], [0.017, -0.1], [0.018, 0.15], [0.016, 0.38], [0.011, 0.5], [0.002, 0.525],
], 24);

const GEO_BOLA = new SphereGeometry(1, 40, 28);
/** Kapsul satuan: total tinggi 2, diameter 1 — diskala saat pakai. */
const GEO_KAPSUL = new CapsuleGeometry(0.5, 1, 8, 20);

/** Tapak kaki ekstrusi membulat: tumit sempit, jari lebar. */
function geoTapak(tebal: number): ExtrudeGeometry {
  const s = new Shape();
  s.moveTo(0, -0.085);
  s.bezierCurveTo(0.045, -0.088, 0.056, -0.05, 0.054, -0.005);
  s.bezierCurveTo(0.052, 0.045, 0.06, 0.095, 0.05, 0.14);
  s.bezierCurveTo(0.04, 0.182, 0.014, 0.198, -0.01, 0.196);
  s.bezierCurveTo(-0.04, 0.192, -0.058, 0.15, -0.056, 0.095);
  s.bezierCurveTo(-0.054, 0.045, -0.048, -0.01, -0.047, -0.052);
  s.bezierCurveTo(-0.046, -0.078, -0.024, -0.085, 0, -0.085);
  const geo = new ExtrudeGeometry(s, {
    depth: tebal, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008,
    bevelSegments: 3, curveSegments: 24,
  });
  geo.rotateX(-Math.PI / 2); // bidang XZ, tebal ke +Y, jari ke +Z
  return geo;
}
const GEO_TAPAK_SEPATU = geoTapak(0.022);
const GEO_TAPAK_SANDAL = geoTapak(0.014);

/** Kipas sapu: siluet segitiga melengkung lebar di belakang untaian ijuk. */
const GEO_KIPAS = (() => {
  const s = new Shape();
  s.moveTo(-0.04, 0);
  s.bezierCurveTo(-0.16, -0.1, -0.225, -0.21, -0.245, -0.325);
  s.bezierCurveTo(-0.13, -0.365, 0.13, -0.365, 0.245, -0.325);
  s.bezierCurveTo(0.225, -0.21, 0.16, -0.1, 0.04, 0);
  s.closePath();
  return new ExtrudeGeometry(s, {
    depth: 0.016, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005,
    bevelSegments: 2, curveSegments: 20,
  });
})();

function tabungKurva(titik: [number, number, number][], radius: number, segmen = 28): TubeGeometry {
  return new TubeGeometry(
    new CatmullRomCurve3(titik.map(([x, y, z]) => new Vector3(x, y, z))),
    segmen, radius, 10, false,
  );
}
/** Tali dagu caping (satu sisi, dicerminkan). */
const GEO_TALI_DAGU = tabungKurva(
  [[0.2, 0.0, 0.02], [0.215, -0.14, 0.05], [0.17, -0.27, 0.09], [0.08, -0.345, 0.11], [0.015, -0.365, 0.115]],
  0.0055, 32,
);
/** Strap sandal jepit tebal (satu sisi). */
const GEO_STRAP = tabungKurva(
  [[0.052, 0.014, 0.05], [0.044, 0.052, 0.105], [0.018, 0.06, 0.15], [0.002, 0.034, 0.168]],
  0.0105, 24,
);
/** Gagang ember melengkung. */
const GEO_GAGANG_EMBER = tabungKurva(
  [[-0.16, 0.12, 0], [-0.145, 0.245, 0], [0, 0.305, 0], [0.145, 0.245, 0], [0.16, 0.12, 0]],
  0.008, 36,
);

/* Radius torso (sumbu X) per tinggi — untuk menempel pola di permukaan. */
const PROFIL_TORSO: [number, number][] = [
  [0.772, 0.188], [0.832, 0.202], [0.902, 0.192], [0.982, 0.179],
  [1.052, 0.188], [1.11, 0.2], [1.16, 0.19],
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
const RASIO_TORSO_Z = 0.74;

/* ------------------------------------------------------------------ */
/* Potongan mulus siap pakai                                           */
/* ------------------------------------------------------------------ */

type Vec3 = [number, number, number];

function Bola({ posisi, skala, warna, kasar = 0.65, rotasi, tembus = 1 }: {
  posisi: Vec3; skala: Vec3; warna: string; kasar?: number;
  rotasi?: Vec3; tembus?: number;
}) {
  return (
    <mesh geometry={GEO_BOLA} position={posisi} rotation={rotasi} scale={skala} castShadow>
      <meshStandardMaterial color={warna} roughness={kasar}
        transparent={tembus < 1} opacity={tembus} />
    </mesh>
  );
}

/** Kapsul dari titik A ke B (alis, kerah, jari, untaian ijuk). */
function Kapsul({ dari, ke, r, warna, kasar = 0.65, pipih = 1 }: {
  dari: Vec3; ke: Vec3; r: number; warna: string; kasar?: number; pipih?: number;
}) {
  const a = new Vector3(...dari);
  const b = new Vector3(...ke);
  const tengah = a.clone().add(b).multiplyScalar(0.5);
  const arah = b.clone().sub(a);
  const panjang = arah.length() + r * 1.2;
  const rotZ = Math.atan2(arah.y, arah.x) - Math.PI / 2;
  const rotX = Math.atan2(arah.z, Math.hypot(arah.x, arah.y));
  return (
    <mesh geometry={GEO_KAPSUL} position={tengah.toArray() as Vec3}
      rotation={[rotX, 0, rotZ]} scale={[r * 2, panjang / 2, r * 2 * pipih]} castShadow>
      <meshStandardMaterial color={warna} roughness={kasar} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* Pose: dihitung dari frame, semua sudut radian                       */
/* ------------------------------------------------------------------ */

interface SudutLengan { x: number; z: number; siku: number }
interface SudutKaki { x: number; z: number; lutut: number }
interface HasilPose {
  badanY: number;
  badanRotX: number;
  badanRotZ: number;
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
  const napas = Math.sin(t * 1.9);
  const hasil: HasilPose = {
    badanY: napas * 0.007,
    badanRotX: 0.015,
    badanRotZ: Math.sin(t * 0.95) * 0.012,
    kepalaRotX: Math.sin(t * 1.3) * 0.02,
    kepalaRotZ: Math.sin(t * 0.8) * 0.022,
    // Lengan menjauh dari torso (z besar) agar tidak menembus badan.
    lenganKiri: { x: napas * 0.05, z: 0.24, siku: -0.3 },
    lenganKanan: { x: -napas * 0.05, z: -0.24, siku: -0.3 },
    kakiKiri: { x: 0.02, z: 0.055, lutut: 0.04 },
    kakiKanan: { x: -0.02, z: -0.055, lutut: 0.04 },
    genggamKiri: 0.2,
    genggamKanan: 0.2,
  };

  if (pose === 'jalan' || pose === 'lari') {
    const lari = pose === 'lari';
    const p = t * Math.PI * 2 * (lari ? 2.6 : 1.65);
    const ayunKaki = lari ? 0.95 : 0.58;
    const ayunLengan = lari ? 0.8 : 0.45;
    hasil.badanY = Math.abs(Math.sin(p)) * (lari ? 0.055 : 0.026);
    hasil.badanRotX = lari ? 0.2 : 0.07;
    hasil.badanRotZ = Math.sin(p) * 0.035;
    hasil.kepalaRotX = lari ? -0.1 : -0.03;
    // Lutut menekuk paling dalam saat kaki melayang ke depan.
    hasil.kakiKiri = { x: Math.sin(p) * ayunKaki, z: 0.04, lutut: Math.max(0, Math.sin(p - 0.7)) * (lari ? 1.25 : 0.7) + 0.06 };
    hasil.kakiKanan = { x: Math.sin(p + Math.PI) * ayunKaki, z: -0.04, lutut: Math.max(0, Math.sin(p + Math.PI - 0.7)) * (lari ? 1.25 : 0.7) + 0.06 };
    hasil.lenganKiri = { x: Math.sin(p + Math.PI) * ayunLengan, z: 0.2, siku: lari ? -1.15 : -0.55 };
    hasil.lenganKanan = { x: Math.sin(p) * ayunLengan, z: -0.2, siku: lari ? -1.15 : -0.55 };
    hasil.genggamKiri = hasil.genggamKanan = 0.6;
  } else if (pose === 'menunjuk') {
    const denyut = Math.sin(t * 3.2);
    hasil.badanY = Math.abs(denyut) * 0.012;
    hasil.badanRotX = 0.06;
    // Lengan kanan lurus menunjuk ke depan-atas, kiri menekuk di pinggang.
    hasil.lenganKanan = { x: -1.5 + denyut * 0.05, z: -0.1, siku: -0.08 };
    hasil.lenganKiri = { x: 0.3, z: 0.62, siku: -1.15 };
    hasil.kakiKanan = { x: -0.2, z: -0.09, lutut: 0.08 };
    hasil.kakiKiri = { x: 0.14, z: 0.09, lutut: 0.12 };
    hasil.genggamKanan = 0.8;
    hasil.genggamKiri = 0.7;
  } else if (pose === 'membawa') {
    hasil.badanY = Math.sin(t * 2.4) * 0.01;
    hasil.badanRotX = 0.09;
    hasil.lenganKiri = { x: -0.72, z: 0.3, siku: -0.85 };
    hasil.lenganKanan = { x: -0.72, z: -0.3, siku: -0.85 };
    hasil.genggamKiri = hasil.genggamKanan = 0.9;
  } else if (pose === 'jongkok') {
    // Pinggul turun, paha ke depan-atas, betis tegak: telapak tetap di tanah.
    hasil.badanY = -0.42 + Math.sin(t * 1.6) * 0.008;
    hasil.badanRotX = 0.3;
    hasil.kepalaRotX = -0.18;
    hasil.lenganKiri = { x: -0.85, z: 0.34, siku: -0.3 };
    hasil.lenganKanan = { x: -0.95, z: -0.3, siku: -0.22 };
    hasil.kakiKiri = { x: -1.78, z: 0.17, lutut: 1.98 };
    hasil.kakiKanan = { x: -1.78, z: -0.17, lutut: 1.98 };
    hasil.genggamKiri = hasil.genggamKanan = 0.35;
  }

  if (ekspresi === 'bingung') hasil.kepalaRotZ += 0.14;
  if (ekspresi === 'bangga') hasil.kepalaRotX -= 0.09;
  if (ekspresi === 'marah' || ekspresi === 'serius') hasil.kepalaRotX += 0.08;
  if (ekspresi === 'tertawa') hasil.kepalaRotX += Math.sin(t * 9) * 0.07 - 0.04;
  if (ekspresi === 'kaget') hasil.kepalaRotX -= 0.05;

  return hasil;
}

/* ------------------------------------------------------------------ */
/* Ekspresi kontinu: parameter wajah yang bisa diinterpolasi           */
/* ------------------------------------------------------------------ */

interface ParamWajah {
  mataBuka: number;     // 0 tertutup .. 1.3 membelalak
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
  senyum:  { mataBuka: 0.95, alisY: 0.004, alisMiring: -0.08, alisAsimetri: 0, mulutLebar: 0.062, mulutLengkung: 0.75, mulutBuka: 0.12, mulutGeser: 0, pipi: 0.5 },
  kaget:   { mataBuka: 1.3, alisY: 0.034, alisMiring: -0.2, alisAsimetri: 0, mulutLebar: 0.036, mulutLengkung: 0.05, mulutBuka: 0.95, mulutGeser: 0, pipi: 0 },
  marah:   { mataBuka: 0.55, alisY: -0.02, alisMiring: 0.65, alisAsimetri: 0, mulutLebar: 0.052, mulutLengkung: -0.8, mulutBuka: 0.2, mulutGeser: 0, pipi: 0.1 },
  tertawa: { mataBuka: 0.18, alisY: 0.02, alisMiring: -0.16, alisAsimetri: 0, mulutLebar: 0.074, mulutLengkung: 0.9, mulutBuka: 1, mulutGeser: 0, pipi: 0.9 },
  bingung: { mataBuka: 0.88, alisY: 0.01, alisMiring: 0.14, alisAsimetri: 0.032, mulutLebar: 0.048, mulutLengkung: -0.22, mulutBuka: 0.24, mulutGeser: 0.016, pipi: 0.05 },
  bangga:  { mataBuka: 0.42, alisY: 0.024, alisMiring: -0.18, alisAsimetri: 0, mulutLebar: 0.068, mulutLengkung: 0.85, mulutBuka: 0.4, mulutGeser: 0, pipi: 0.7 },
  serius:  { mataBuka: 0.82, alisY: -0.012, alisMiring: 0.3, alisAsimetri: 0, mulutLebar: 0.048, mulutLengkung: -0.14, mulutBuka: 0.04, mulutGeser: 0, pipi: 0 },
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
    const gerak = 0.34 + 0.3 * Math.abs(Math.sin(t * 7.3)) + 0.14 * Math.sin(t * 13.7);
    param.mulutBuka = Math.min(1, Math.max(param.mulutBuka, gerak));
  }
  return param;
}

/* ------------------------------------------------------------------ */
/* Wajah besar terbaca                                                 */
/* ------------------------------------------------------------------ */

const RAMBUT = '#2a1c12';
const BIBIR = '#9c5546';

function Mata({ x, param }: { x: number; param: ParamWajah }) {
  const sisi = Math.sign(x);
  const buka = Math.max(0.06, param.mataBuka);
  return (
    <group position={[x, 0.018, 0.172]} rotation={[0, sisi * 0.2, 0]}>
      <group scale={[1, buka, 1]}>
        {/* Sklera oval besar */}
        <Bola posisi={[0, 0, 0]} skala={[0.044, 0.056, 0.032]} warna="#fdf8ee" kasar={0.25} />
        {/* Iris besar + pupil + highlight */}
        <Bola posisi={[0, 0.002, 0.02]} skala={[0.026, 0.03, 0.014]} warna="#4a2a14" kasar={0.2} />
        <Bola posisi={[0, 0.002, 0.03]} skala={[0.0135, 0.016, 0.008]} warna="#140c06" kasar={0.15} />
        <mesh geometry={GEO_BOLA} position={[0.009, 0.013, 0.037]} scale={[0.006, 0.006, 0.003]}>
          <meshStandardMaterial color="#ffffff" roughness={0.1} emissive="#ffffff" emissiveIntensity={0.5} />
        </mesh>
      </group>
      {/* Garis kelopak atas tebal mengikuti bukaan mata */}
      <mesh position={[0, 0.006 + buka * 0.038, 0.026]} scale={[1, 0.55 * buka + 0.25, 1]}>
        <torusGeometry args={[0.042, 0.006, 10, 32, Math.PI]} />
        <meshStandardMaterial color={RAMBUT} roughness={0.6} />
      </mesh>
    </group>
  );
}

function Alis({ x, param }: { x: number; param: ParamWajah }) {
  const sisi = Math.sign(x);
  const asimetri = sisi > 0 ? param.alisAsimetri : -param.alisAsimetri * 0.4;
  const y = 0.118 + param.alisY + asimetri;
  // Pangkal dalam turun saat marah: ujung dalam lebih rendah dari ujung luar.
  const turunDalam = param.alisMiring * 0.045;
  return (
    <Kapsul
      dari={[x - sisi * 0.042, y - turunDalam, 0.182]}
      ke={[x + sisi * 0.048, y + 0.012 + turunDalam * 0.4, 0.162]}
      r={0.0135} warna={RAMBUT} kasar={0.7} pipih={0.55}
    />
  );
}

function Hidung({ warnaKulit }: { warnaKulit: string }) {
  const kulit = gelapkan(warnaKulit, 0.96);
  return (
    <group>
      {/* Hidung membulat sederhana: batang pendek + ujung bulat */}
      <Bola posisi={[0, -0.038, 0.188]} skala={[0.024, 0.04, 0.028]} warna={kulit} kasar={0.6} />
      <Bola posisi={[0, -0.072, 0.196]} skala={[0.03, 0.024, 0.026]} warna={kulit} kasar={0.6} />
      {[-1, 1].map((s) => (
        <Bola key={s} posisi={[s * 0.013, -0.086, 0.21]} skala={[0.006, 0.004, 0.004]}
          warna="#4a2c1c" kasar={0.8} />
      ))}
    </group>
  );
}

function Mulut({ param }: { param: ParamWajah }) {
  const lebar = param.mulutLebar;
  const buka = param.mulutBuka;
  const lengkung = param.mulutLengkung;
  const tinggiBuka = 0.006 + buka * 0.042;
  return (
    <group position={[param.mulutGeser, -0.148, 0.162]} rotation={[0.14, 0, param.mulutGeser * 1.6]}>
      {buka > 0.14 ? (
        <group>
          {/* Rongga mulut oval + gigi atas + lidah */}
          <Bola posisi={[0, -tinggiBuka * 0.3, 0.004]} skala={[lebar * 0.95, tinggiBuka, 0.02]}
            warna="#66291f" kasar={0.5} />
          {buka > 0.35 && (
            <Bola posisi={[0, tinggiBuka * 0.42, 0.016]} skala={[lebar * 0.78, 0.012, 0.008]}
              warna="#f7efdc" kasar={0.35} />
          )}
          {buka > 0.55 && (
            <Bola posisi={[0, -tinggiBuka * 0.68, 0.014]} skala={[lebar * 0.6, 0.013, 0.012]}
              warna="#c06a5e" kasar={0.5} />
          )}
          {/* Bibir melingkungi rongga */}
          <mesh position={[0, -tinggiBuka * 0.3, 0.014]} scale={[lebar, tinggiBuka + 0.006, 0.7]}>
            <torusGeometry args={[1, 0.09, 12, 40]} />
            <meshStandardMaterial color={BIBIR} roughness={0.55} />
          </mesh>
        </group>
      ) : (
        <group>
          {/* Busur bibir tebal: senyum/cemberut dari lengkung */}
          <mesh
            position={[0, lengkung >= 0 ? 0.018 : -0.02, 0.01]}
            rotation={[0, 0, lengkung >= 0 ? Math.PI : 0]}
            scale={[1, 0.32 + Math.abs(lengkung) * 0.55, 1]}
          >
            <torusGeometry args={[lebar, 0.0085, 12, 36, Math.PI]} />
            <meshStandardMaterial color={BIBIR} roughness={0.55} />
          </mesh>
          {/* Bibir bawah lembut */}
          <Bola posisi={[0, -0.016 - Math.abs(lengkung) * 0.006, 0.006]}
            skala={[lebar * 0.55, 0.011, 0.01]} warna={terangkan(BIBIR, 0.12)} kasar={0.55} />
        </group>
      )}
    </group>
  );
}

function Wajah({ param, warnaKulit }: { param: ParamWajah; warnaKulit: string }) {
  return (
    <group>
      <Mata x={-0.084} param={param} />
      <Mata x={0.084} param={param} />
      <Alis x={-0.086} param={param} />
      <Alis x={0.086} param={param} />
      <Hidung warnaKulit={warnaKulit} />
      <Mulut param={param} />
      {/* Telinga membulat menonjol */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Bola posisi={[s * 0.212, -0.015, -0.005]} skala={[0.026, 0.052, 0.042]}
            warna={gelapkan(warnaKulit, 0.96)} kasar={0.62} />
          <Bola posisi={[s * 0.228, -0.012, 0.0]} skala={[0.012, 0.03, 0.024]}
            warna={gelapkan(warnaKulit, 0.84)} kasar={0.7} />
        </group>
      ))}
      {/* Pipi membulat + rona */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Bola posisi={[s * 0.118, -0.085, 0.082]} skala={[0.055, 0.046, 0.046]}
            warna={warnaKulit} kasar={0.62} />
          {param.pipi > 0.03 && (
            <Bola posisi={[s * 0.138, -0.095, 0.14]} skala={[0.036, 0.023, 0.013]}
              warna="#cf7a58" kasar={0.85} tembus={param.pipi * 0.3} />
          )}
        </group>
      ))}
      {/* Dagu membulat */}
      <Bola posisi={[0, -0.225, 0.07]} skala={[0.055, 0.04, 0.05]} warna={warnaKulit} kasar={0.62} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Rambut mulus & penutup kepala                                       */
/* ------------------------------------------------------------------ */

function Rambut({ penuh }: { penuh: boolean }) {
  return (
    <group>
      {/* Cangkang belakang+samping mengikuti profil kepala */}
      <mesh geometry={GEO_RAMBUT} scale={[1, 1, 0.92]} castShadow>
        <meshStandardMaterial color={RAMBUT} roughness={0.55} side={DoubleSide} />
      </mesh>
      {/* Volume atas membulat menyatu dengan cangkang */}
      <Bola posisi={[0, 0.205, -0.03]} skala={[0.205, 0.105, 0.185]} warna={RAMBUT} kasar={0.55} />
      {penuh && (
        <group>
          {/* Poni menyapu miring: tiga lobus pipih menyatu di dahi */}
          <Bola posisi={[-0.1, 0.168, 0.128]} skala={[0.105, 0.062, 0.07]} warna={RAMBUT}
            kasar={0.55} rotasi={[0.25, 0.35, 0.28]} />
          <Bola posisi={[0.015, 0.192, 0.14]} skala={[0.12, 0.066, 0.075]} warna="#332216"
            kasar={0.55} rotasi={[0.3, 0, 0.1]} />
          <Bola posisi={[0.125, 0.175, 0.115]} skala={[0.09, 0.058, 0.065]} warna={RAMBUT}
            kasar={0.55} rotasi={[0.25, -0.4, -0.15]} />
          {/* Jambul kecil */}
          <Kapsul dari={[0.02, 0.27, 0.06]} ke={[0.09, 0.315, 0.1]} r={0.026}
            warna={RAMBUT} kasar={0.55} pipih={0.7} />
        </group>
      )}
      {/* Cambang pendek di depan telinga */}
      {[-1, 1].map((s) => (
        <Bola key={s} posisi={[s * 0.202, 0.06, 0.05]} skala={[0.03, 0.062, 0.046]}
          warna={RAMBUT} kasar={0.55} rotasi={[0, s * 0.3, s * 0.06]} />
      ))}
    </group>
  );
}

function Caping() {
  // Miring ke belakang (tepi depan terangkat) + geser ke belakang:
  // wajah tidak pernah tertutup bayangan tepi caping.
  const cincin: { r: number; y: number }[] = [
    { r: 0.1, y: 0.148 }, { r: 0.17, y: 0.117 }, { r: 0.235, y: 0.081 },
    { r: 0.295, y: 0.046 }, { r: 0.34, y: 0.017 },
  ];
  return (
    <group position={[0, 0.215, -0.055]} rotation={[-0.21, 0, 0.04]}>
      <mesh geometry={GEO_CAPING} scale={[1, 1, 0.97]} castShadow>
        <meshStandardMaterial color="#c9a45e" roughness={0.92} side={DoubleSide} />
      </mesh>
      {/* Cincin anyaman dua warna mengikuti lereng */}
      {cincin.map((c, i) => (
        <mesh key={c.r} position={[0, c.y + 0.003, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.97, 1]}>
          <torusGeometry args={[c.r, 0.0055, 8, 64]} />
          <meshStandardMaterial color={i % 2 ? '#a37f42' : '#dec07e'} roughness={0.95} />
        </mesh>
      ))}
      {/* Tepi diperkuat tebal + simpul puncak */}
      <mesh position={[0, 0.002, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.97, 1]} castShadow>
        <torusGeometry args={[0.358, 0.013, 10, 68]} />
        <meshStandardMaterial color="#8f6c34" roughness={0.92} />
      </mesh>
      <Bola posisi={[0, 0.178, 0]} skala={[0.038, 0.03, 0.038]} warna="#8f6c34" kasar={0.9} />
      {/* Tali dagu */}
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
        <group position={[0, 0.145, -0.015]} rotation={[0.04, 0, 0.03]}>
          <mesh geometry={GEO_PECI} scale={[1, 1, 0.92]} castShadow>
            <meshStandardMaterial color="#211c17" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.006, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.92, 1]}>
            <torusGeometry args={[0.204, 0.011, 10, 56]} />
            <meshStandardMaterial color="#3a2e22" roughness={0.9} />
          </mesh>
        </group>
      </group>
    );
  }
  if (topi === 'topi-biru') {
    const biru = redam('#2b5ea7', 0.1);
    return (
      <group>
        <Rambut penuh={false} />
        <Bola posisi={[0, 0.1, -0.025]} skala={[0.225, 0.185, 0.21]} warna={biru} kasar={0.85} />
        <Bola posisi={[0, 0.278, -0.025]} skala={[0.028, 0.016, 0.028]}
          warna={gelapkan(biru, 0.8)} kasar={0.85} />
        {/* Lidah topi membulat ke depan, miring ke belakang agar wajah terbuka */}
        <Bola posisi={[0, 0.135, 0.21]} skala={[0.145, 0.018, 0.13]}
          warna={gelapkan(biru, 0.88)} kasar={0.85} rotasi={[-0.14, 0, 0]} />
      </group>
    );
  }
  return <Rambut penuh />;
}

/* ------------------------------------------------------------------ */
/* Badan berpakaian kontras                                            */
/* ------------------------------------------------------------------ */

function PolaKemeja({ pola, warna }: { pola: PolaBaju; warna: string }) {
  if (pola === 'polos') return null;
  if (pola === 'garis') {
    // Garis krem tebal terbaca dari jauh (tetangga biru garis).
    return (
      <group>
        {[0.86, 0.955, 1.05, 1.145].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}
            scale={[1, RASIO_TORSO_Z, 1]}>
            <torusGeometry args={[radiusTorso(y) + 0.001, 0.011, 10, 60]} />
            <meshStandardMaterial color={KREM} roughness={0.92} transparent opacity={0.88} />
          </mesh>
        ))}
      </group>
    );
  }
  // Motif belah ketupat krem besar / bintik krem (Rian hijau motif).
  const baris = [0.885, 0.985, 1.085, 1.165];
  const sudut = [-1.15, -0.72, -0.34, 0.34, 0.72, 1.15];
  return (
    <group>
      {baris.map((y, i) =>
        sudut.map((a) => {
          const aa = a + (i % 2 === 0 ? 0 : 0.19);
          const r = radiusTorso(y) + 0.003;
          const pos: Vec3 = [Math.sin(aa) * r, y, Math.cos(aa) * r * RASIO_TORSO_Z];
          return pola === 'motif' ? (
            <Bola key={`${y}-${a}`} posisi={pos} skala={[0.018, 0.03, 0.008]} warna={KREM}
              kasar={0.92} rotasi={[0, aa, 0]} tembus={0.78} />
          ) : (
            <Bola key={`${y}-${a}`} posisi={pos} skala={[0.019, 0.019, 0.008]} warna={KREM}
              kasar={0.92} rotasi={[0, aa, 0]} tembus={0.9} />
          );
        }),
      )}
    </group>
  );
}

function Badan({ warnaBaju, polaBaju, warnaCelana, warnaKulit }: {
  warnaBaju: string; polaBaju: PolaBaju; warnaCelana: string; warnaKulit: string;
}) {
  const kain = redam(warnaBaju, 0.1); // jenuh: hijau/biru tegas terbaca
  const kainGelap = gelapkan(kain, 0.72);
  const trim = terangkan(kain, 0.28);
  const celana = gelapkan(redam(warnaCelana, 0.08), 0.58); // sangat gelap: kontras nilai
  return (
    <group>
      {/* Leher */}
      <mesh geometry={GEO_LEHER} position={[0, 0, 0.005]} castShadow>
        <meshStandardMaterial color={gelapkan(warnaKulit, 0.94)} roughness={0.62} />
      </mesh>

      {/* Kemeja torso melengkung */}
      <mesh geometry={GEO_TORSO} scale={[1, 1, RASIO_TORSO_Z]} castShadow>
        <meshStandardMaterial color={kain} roughness={0.9} />
      </mesh>
      <PolaKemeja pola={polaBaju} warna={kain} />
      {/* Bahu membulat menyambung lengan */}
      {[-1, 1].map((s) => (
        <Bola key={s} posisi={[s * 0.185, 1.125, 0]} skala={[0.082, 0.078, 0.078]}
          warna={kain} kasar={0.9} />
      ))}
      {/* Kelim bawah bertrim terang: batas kemeja-celana tegas */}
      <mesh position={[0, 0.778, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, RASIO_TORSO_Z, 1]}>
        <torusGeometry args={[0.196, 0.014, 10, 60]} />
        <meshStandardMaterial color={trim} roughness={0.9} />
      </mesh>

      {/* Kerah V: lingkaran leher + dua trim miring + kulit dada */}
      <mesh position={[0, 1.205, 0.0]} rotation={[Math.PI / 2 - 0.22, 0, 0]} scale={[1, 0.8, 1]}>
        <torusGeometry args={[0.074, 0.015, 12, 44]} />
        <meshStandardMaterial color={trim} roughness={0.9} />
      </mesh>
      <Bola posisi={[0, 1.185, 0.072]} skala={[0.037, 0.05, 0.027]} warna={warnaKulit} kasar={0.62} />
      {[-1, 1].map((s) => (
        <Kapsul key={s} dari={[s * 0.06, 1.212, 0.07]} ke={[0, 1.108, 0.13]}
          r={0.013} warna={trim} kasar={0.9} pipih={0.6} />
      ))}

      {/* Plaket + kancing krem besar (tanpa lubang mikro) */}
      <Kapsul dari={[0, 1.1, 0.142]} ke={[0, 0.815, 0.148]} r={0.021}
        warna={kainGelap} kasar={0.9} pipih={0.45} />
      {[1.02, 0.93, 0.845].map((y) => (
        <Bola key={y} posisi={[0, y, 0.155]} skala={[0.015, 0.015, 0.009]} warna={KREM} kasar={0.5} />
      ))}

      {/* Saku dada membulat */}
      <Bola posisi={[0.102, 1.015, 0.116]} skala={[0.046, 0.052, 0.011]} warna={kainGelap}
        kasar={0.9} rotasi={[0, 0.55, 0]} />
      <Kapsul dari={[0.066, 1.068, 0.132]} ke={[0.138, 1.068, 0.098]} r={0.01}
        warna={trim} kasar={0.9} pipih={0.6} />

      {/* Pinggul celana gelap + ikat pinggang */}
      <mesh geometry={GEO_PINGGUL} scale={[1, 1, 0.72]} castShadow>
        <meshStandardMaterial color={celana} roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.83, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.72, 1]}>
        <torusGeometry args={[0.182, 0.016, 10, 56]} />
        <meshStandardMaterial color={gelapkan(celana, 0.75)} roughness={0.94} />
      </mesh>
      <Bola posisi={[0, 0.83, 0.135]} skala={[0.026, 0.018, 0.01]} warna="#c9a45e" kasar={0.45} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Tangan besar membulat                                               */
/* ------------------------------------------------------------------ */

function Tangan({ sisi, genggam, warnaKulit, menunjuk = false }: {
  sisi: 1 | -1; genggam: number; warnaKulit: string; menunjuk?: boolean;
}) {
  // Origin pergelangan; telapak ke -Y, jari menekuk ke +Z sesuai genggaman.
  const tekuk = 0.25 + genggam * 1.6;
  const jariX = [-0.036, -0.012, 0.012, 0.035];
  return (
    <group>
      <Bola posisi={[0, -0.055, 0]} skala={[0.05, 0.068, 0.028]} warna={warnaKulit} kasar={0.62} />
      {jariX.map((x, i) => {
        const panjang = [0.075, 0.088, 0.082, 0.064][i];
        const lurus = menunjuk && i === 1; // jari telunjuk lurus saat menunjuk
        const sudut = lurus ? 0.05 : tekuk;
        const ujung: Vec3 = [
          x + x * 0.25,
          -0.115 - Math.cos(sudut) * panjang,
          0.008 + Math.sin(sudut) * panjang * 0.85,
        ];
        return (
          <Kapsul key={x} dari={[x, -0.105, 0.006]} ke={ujung} r={0.0135 - Math.abs(i - 1.5) * 0.0012}
            warna={warnaKulit} kasar={0.62} />
        );
      })}
      {/* Ibu jari di sisi dalam */}
      <Kapsul
        dari={[-sisi * 0.045, -0.055, 0.012]}
        ke={[-sisi * (0.075 - genggam * 0.045), -0.115 + genggam * 0.02, 0.03 + genggam * 0.02]}
        r={0.015} warna={warnaKulit} kasar={0.62}
      />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Sapu & ember                                                        */
/* ------------------------------------------------------------------ */

function Sapu() {
  // Origin di genggaman: gagang ke atas, kipas ijuk lebar ke bawah.
  const untaian = Array.from({ length: 13 }, (_, i) => i - 6);
  const warnaIjuk = ['#c2a25e', '#a8894e', '#d3b57c', '#96793f'];
  return (
    <group>
      <mesh geometry={GEO_GAGANG} castShadow>
        <meshStandardMaterial color="#8a5f33" roughness={0.88} />
      </mesh>
      {/* Lilitan pegangan */}
      {[-0.04, 0, 0.04].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.019, 0.005, 8, 24]} />
          <meshStandardMaterial color="#5a3d1e" roughness={0.95} />
        </mesh>
      ))}
      {/* Siluet kipas di belakang untaian agar terbaca dari jauh */}
      <mesh geometry={GEO_KIPAS} position={[0, -0.27, -0.018]} castShadow>
        <meshStandardMaterial color="#9a7c42" roughness={0.97} side={DoubleSide} />
      </mesh>
      {/* Untaian ijuk tebal menyebar membentuk kipas */}
      {untaian.map((i) => {
        const sebar = i / 6;
        return (
          <Kapsul key={i}
            dari={[sebar * 0.035, -0.3, (Math.abs(i) % 3 - 1) * 0.012]}
            ke={[sebar * 0.225, -0.6 + Math.abs(sebar) * 0.045, (Math.abs(i) % 3 - 1) * 0.014]}
            r={0.016} warna={warnaIjuk[Math.abs(i) % 4]} kasar={0.97} pipih={0.55} />
        );
      })}
      {/* Ikatan ijuk */}
      {[-0.29, -0.335].map((y, i) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.35 - i * 0.15, 0.6, 1]}>
          <torusGeometry args={[0.032, 0.01, 10, 32]} />
          <meshStandardMaterial color={i ? '#6e4f28' : '#86622f'} roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function Ember() {
  return (
    <group>
      <mesh geometry={GEO_EMBER} castShadow>
        <meshStandardMaterial color={redam('#3b7ca8', 0.12)} roughness={0.55} side={DoubleSide} />
      </mesh>
      <mesh position={[0, 0.13, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.165, 0.013, 10, 52]} />
        <meshStandardMaterial color={redam('#2f658c', 0.12)} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.088, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.15, 44]} />
        <meshStandardMaterial color="#a8d2e2" roughness={0.18} />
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

function Lengan({ sisi, sudut, warnaBaju, warnaKulit, genggam, menunjuk, children }: {
  sisi: 1 | -1; sudut: SudutLengan; warnaBaju: string; warnaKulit: string;
  genggam: number; menunjuk?: boolean; children?: React.ReactNode;
}) {
  const kain = redam(warnaBaju, 0.1);
  return (
    <group position={[sisi * 0.198, 1.125, 0]} rotation={[sudut.x, 0, sudut.z]}>
      {/* Lengan atas + lengan baju bermanset trim */}
      <mesh geometry={GEO_LENGAN_ATAS} castShadow>
        <meshStandardMaterial color={warnaKulit} roughness={0.62} />
      </mesh>
      <mesh geometry={GEO_LENGAN_BAJU} scale={[1, 1, 0.94]} castShadow>
        <meshStandardMaterial color={kain} roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.168, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.94, 1]}>
        <torusGeometry args={[0.09, 0.016, 10, 40]} />
        <meshStandardMaterial color={terangkan(kain, 0.28)} roughness={0.9} />
      </mesh>
      {/* Siku membulat → lengan bawah → tangan */}
      <group position={[0, -0.26, 0]} rotation={[sudut.siku, 0, 0]}>
        <Bola posisi={[0, 0, 0]} skala={[0.047, 0.047, 0.047]} warna={warnaKulit} kasar={0.62} />
        <mesh geometry={GEO_LENGAN_BAWAH} castShadow>
          <meshStandardMaterial color={warnaKulit} roughness={0.62} />
        </mesh>
        <group position={[0, -0.24, 0]}>
          <Tangan sisi={sisi} genggam={genggam} warnaKulit={warnaKulit} menunjuk={menunjuk} />
          {children}
        </group>
      </group>
    </group>
  );
}

function Sepatu() {
  const atas = '#6b4a30';
  return (
    <group position={[0, -0.34, 0]}>
      {/* Sol tapak membulat + garis tengah krem */}
      <mesh geometry={GEO_TAPAK_SEPATU} position={[0, 0.0, 0]} castShadow>
        <meshStandardMaterial color="#3c2f24" roughness={0.9} />
      </mesh>
      <mesh geometry={GEO_TAPAK_SEPATU} position={[0, 0.026, 0]} scale={[0.97, 0.5, 0.985]}>
        <meshStandardMaterial color={KREM} roughness={0.85} />
      </mesh>
      {/* Badan sepatu kubah memanjang mulus */}
      <Bola posisi={[0, 0.045, 0.045]} skala={[0.056, 0.05, 0.135]} warna={atas} kasar={0.78} />
      <Bola posisi={[0, 0.062, -0.05]} skala={[0.052, 0.06, 0.06]} warna={gelapkan(atas, 0.92)} kasar={0.78} />
      <Bola posisi={[0, 0.036, 0.15]} skala={[0.052, 0.036, 0.055]} warna={terangkan(atas, 0.14)} kasar={0.75} />
      {/* Tali bersilang tebal */}
      {[0.075, 0.04, 0.005].map((z, i) => (
        <group key={z}>
          {[-1, 1].map((s) => (
            <Kapsul key={s} dari={[-s * 0.034, 0.082 - i * 0.012, z - 0.014]}
              ke={[s * 0.034, 0.088 - i * 0.012, z + 0.014]} r={0.0055} warna={KREM} kasar={0.9} />
          ))}
        </group>
      ))}
    </group>
  );
}

function Sandal({ warnaKulit }: { warnaKulit: string }) {
  return (
    <group position={[0, -0.34, 0]}>
      <mesh geometry={GEO_TAPAK_SANDAL} position={[0, 0.0, 0]} castShadow>
        <meshStandardMaterial color="#46545c" roughness={0.9} />
      </mesh>
      {/* Kaki di atas sol + jari membulat */}
      <Bola posisi={[0, 0.04, 0.03]} skala={[0.05, 0.042, 0.125]} warna={warnaKulit} kasar={0.62} />
      {[-0.034, -0.012, 0.01, 0.03].map((x, i) => (
        <Bola key={x} posisi={[x, 0.026, 0.165 - Math.abs(i - 1) * 0.008]}
          skala={[0.014 - i * 0.0012, 0.012, 0.02]} warna={warnaKulit} kasar={0.62} />
      ))}
      {/* Strap Y jepit tebal */}
      {[1, -1].map((s) => (
        <mesh key={s} geometry={GEO_STRAP} scale={[s, 1, 1]} castShadow>
          <meshStandardMaterial color="#8a5636" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function Kaki({ sisi, sudut, warnaCelana, warnaKulit, alasKaki }: {
  sisi: 1 | -1; sudut: SudutKaki; warnaCelana: string; warnaKulit: string; alasKaki: AlasKaki;
}) {
  const celana = gelapkan(redam(warnaCelana, 0.08), 0.58);
  return (
    <group position={[sisi * 0.098, 0.8, 0]} rotation={[sudut.x, 0, sudut.z]}>
      {/* Paha celana */}
      <mesh geometry={GEO_PAHA} scale={[1, 1, 0.9]} castShadow>
        <meshStandardMaterial color={celana} roughness={0.94} />
      </mesh>
      {/* Lutut membulat → celana 3/4 bermanset → betis kulit */}
      <group position={[0, -0.36, 0]} rotation={[sudut.lutut, 0, 0]}>
        <Bola posisi={[0, 0, 0]} skala={[0.06, 0.06, 0.058]} warna={celana} kasar={0.94} />
        <mesh geometry={GEO_BETIS} castShadow>
          <meshStandardMaterial color={warnaKulit} roughness={0.62} />
        </mesh>
        <mesh geometry={GEO_BETIS_CELANA} scale={[1, 1, 0.92]} castShadow>
          <meshStandardMaterial color={celana} roughness={0.94} />
        </mesh>
        <mesh position={[0, -0.13, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.92, 1]}>
          <torusGeometry args={[0.07, 0.013, 10, 40]} />
          <meshStandardMaterial color={terangkan(celana, 0.22)} roughness={0.94} />
        </mesh>
        {alasKaki === 'sepatu' ? <Sepatu /> : <Sandal warnaKulit={warnaKulit} />}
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
  const skalaVec: Vec3 = typeof skala === 'number' ? [skala, skala, skala] : skala;
  const kulit = warnaKulit ?? (topi === 'caping' ? '#b57e52' : '#c78d5c');
  const alas: AlasKaki = alasKaki ?? (topi === 'caping' ? 'sandal' : 'sepatu');
  const param = hitungParamWajah({
    ekspresi, ekspresiDari, frameTransisiMulai, progresEkspresi,
    bicara, kedip, frame, geserKedip: topi === 'caping' ? 1.7 : 0,
  });

  // Sapu: logika pegangan mengikuti pose.
  // - jalan/lari: dipanggul miring di bahu kanan, kipas di belakang atas.
  // - menunjuk: tangan kanan memegang sapu tegak di samping, tangan kiri
  //   yang menunjuk (tidak melintangkan sapu di depan dada).
  // - selain itu: sapu tegak di samping badan, kipas ijuk di bawah.
  let sapuRotasi: Vec3 = [0.06, 0, 0.1];
  let menunjukKanan = pose === 'menunjuk';
  let menunjukKiri = false;
  if (bawaSapu) {
    if (pose === 'jalan' || pose === 'lari') {
      p.lenganKanan = { x: -0.55, z: -0.42, siku: -1.5 };
      p.genggamKanan = 1;
      sapuRotasi = [2.35, 0, -0.25];
    } else if (pose === 'menunjuk') {
      const denyut = Math.sin((frame / FPS) * 3.2);
      p.lenganKanan = { x: -0.12, z: -0.34, siku: -0.35 };
      p.lenganKiri = { x: -1.5 + denyut * 0.05, z: 0.1, siku: -0.08 };
      p.genggamKanan = 1;
      p.genggamKiri = 0.8;
      menunjukKanan = false;
      menunjukKiri = true;
      sapuRotasi = [0.05, 0, 0.14];
    } else {
      p.lenganKanan = { x: -0.1, z: -0.32, siku: -0.4 };
      p.genggamKanan = 1;
    }
  }

  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skalaVec}>
      <group position={[0, p.badanY, 0]} rotation={[p.badanRotX, 0, p.badanRotZ]}>
        <Kaki sisi={1} sudut={p.kakiKiri} warnaCelana={warnaCelana} warnaKulit={kulit} alasKaki={alas} />
        <Kaki sisi={-1} sudut={p.kakiKanan} warnaCelana={warnaCelana} warnaKulit={kulit} alasKaki={alas} />
        <Badan warnaBaju={warnaBaju} polaBaju={polaBaju} warnaCelana={warnaCelana} warnaKulit={kulit} />

        <Lengan sisi={1} sudut={p.lenganKiri} warnaBaju={warnaBaju} warnaKulit={kulit}
          genggam={bawaEmber && pose !== 'membawa' ? 0.95 : p.genggamKiri} menunjuk={menunjukKiri}>
          {bawaEmber && pose !== 'membawa' && (
            <group position={[0, -0.44, 0.02]}>
              <Ember />
            </group>
          )}
        </Lengan>
        <Lengan sisi={-1} sudut={p.lenganKanan} warnaBaju={warnaBaju} warnaKulit={kulit}
          genggam={p.genggamKanan} menunjuk={menunjukKanan}>
          {bawaSapu && (
            <group position={[0, -0.06, 0.015]} rotation={sapuRotasi}>
              <Sapu />
            </group>
          )}
        </Lengan>

        {bawaEmber && pose === 'membawa' && (
          <group position={[0, 0.7, 0.36]}>
            <Ember />
          </group>
        )}

        {/* Kepala besar: pusat 1,44, puncak 1,70 — total manusia 1,70 m */}
        <group position={[0, 1.44, 0]} rotation={[p.kepalaRotX, 0, p.kepalaRotZ]}>
          <mesh geometry={GEO_KEPALA} scale={[1, 1, 0.9]} castShadow>
            <meshStandardMaterial color={kulit} roughness={0.6} />
          </mesh>
          <Wajah param={param} warnaKulit={kulit} />
          <PenutupKepala topi={topi} />
        </group>
      </group>
    </group>
  );
}

export default Karakter;
