/**
 * adegan.tsx — Timeline animasi 22 shot (±68 detik) sesuai docs/storyboard.md,
 * disesuaikan ke koordinat environment.tsx yang sebenarnya:
 * sawah x -9..9, z -7..7, air y≈0,22, pematang selatan z=7 (y≈0,36),
 * jalan tanah z=8, rumah selatan (-15,2, 5,4).
 *
 * Beat: hook bebek menyerbu keluar kandang (0-6) → tetangga panik bawa sapu
 * (6-15) → Rian senyum menunjuk (15-18) → bukti: bebek matuk keong mas,
 * kaki mengaduk lumpur (18-45) → sawah menghijau (45-54) → panen karung
 * penuh (54-64) → penutup tetangga datang membawa bebek (64-68).
 *
 * Semua gerak fungsi murni dari `frame` (deterministik, seed tetap).
 * Kamera diset tiap render dari frame; hard cut antar shot, interpolasi
 * posisi/lookAt halus (smoothstep) di dalam shot, fov 55.
 * Tanpa teks/caption (modul lain).
 */
import React from 'react';
import { useThree } from '@react-three/fiber';
import type { ThreeElements } from '@react-three/fiber';
import { Environment } from './environment';
import { Karakter } from './karakter';
import type { Ekspresi, Pose } from './karakter';
import { Bebek, KeongMas, KarungGabah, KandangBebek, MalaiPadi, AlatSemprotPestisida, BatuJalan } from './properti';
import type { ModeBebek } from './properti';

declare global {
  namespace React {
    namespace JSX {
      // eslint-disable-next-line @typescript-eslint/no-empty-object-type
      interface IntrinsicElements extends ThreeElements {}
    }
  }
}

type Vec3 = [number, number, number];

export const DURASI_ADEGAN = 74; // detik, 22 shot

export interface ShotAdegan {
  n: number;
  mulai: number;
  selesai: number;
  catatan: string;
  posA: Vec3;
  posB: Vec3;
  lihatA: Vec3;
  lihatB: Vec3;
}

/** Shot list (detik) — kamera posA→posB, lihat lihatA→lihatB, ease smoothstep. */
export const SHOT_ADEGAN: ShotAdegan[] = [
  { n: 1, mulai: 0, selesai: 4.8, catatan: 'HOOK low angle: bebek menyerbu keluar kandang melewati kamera', posA: [-1.2, 1.5, 10.5], posB: [-2.2, 1.35, 9.6], lihatA: [-5.6, 0.8, 4.9], lihatB: [-5.2, 0.8, 4.7] },
  { n: 2, mulai: 4.8, selesai: 9.3, catatan: 'Aerial memutar: bebek menyebar ke seluruh petak', posA: [10, 14, 14], posB: [15, 18, 7], lihatA: [0, 0, 0], lihatB: [0, 0, 0] },
  { n: 3, mulai: 9.3, selesai: 12.5, catatan: 'Close-up tetangga kaget di teras, sapu terangkat', posA: [-9.6, 1.8, 8.6], posB: [-10.4, 1.75, 7.6], lihatA: [-12.9, 1.65, 5.2], lihatB: [-12.9, 1.65, 5.2] },
  { n: 4, mulai: 12.5, selesai: 15.5, catatan: 'Tracking: tetangga lari di jalan tanah bawa sapu', posA: [-11, 1.55, 11.3], posB: [-4.5, 1.55, 11.3], lihatA: [-11, 1.35, 8], lihatB: [-4.5, 1.35, 8] },
  { n: 5, mulai: 15.5, selesai: 17.9, catatan: 'Two-shot pematang: tetangga panik menunjuk, Rian santai', posA: [-2.7, 1.8, 10.4], posB: [-3.1, 1.75, 9.9], lihatA: [-5.3, 1.45, 6.85], lihatB: [-5.3, 1.45, 6.85] },
  { n: 6, mulai: 17.9, selesai: 21, catatan: 'PIVOT close-up Rian senyum menunjuk ke air sawah', posA: [-4.0, 2.05, 9.5], posB: [-4.25, 1.98, 9.15], lihatA: [-4.8, 1.95, 6.7], lihatB: [-4.8, 1.6, 6.7] },
  { n: 7, mulai: 21, selesai: 24.3, catatan: 'POV bebek meluncur ke rumpun berkeong mas (over-shoulder: kamera mundur+naik, bebek hero di foreground bawah-samping, tidak menutup frame)', posA: [-2.6, 1.05, 3.1], posB: [-0.9, 0.95, 1.9], lihatA: [0.9, 0.38, 0.4], lihatB: [0.95, 0.34, 0.38] },
  { n: 8, mulai: 24.3, selesai: 27.5, catatan: 'Extreme close-up paruh mematuk keong mas', posA: [2.2, 0.66, 1.85], posB: [2.02, 0.6, 1.65], lihatA: [0.92, 0.4, 0.42], lihatB: [0.92, 0.4, 0.42] },
  { n: 9, mulai: 27.5, selesai: 30, catatan: 'Low angle kaki bebek mengaduk lumpur', posA: [2.55, 0.48, 3.5], posB: [4.35, 0.48, 2.3], lihatA: [2.9, 0.28, 2.6], lihatB: [4.5, 0.28, 1.55] },
  { n: 10, mulai: 30, selesai: 33, catatan: 'Close-up tetangga bingung, sapu menurun', posA: [-5.15, 2.05, 9.8], posB: [-5.3, 2.0, 9.45], lihatA: [-6.0, 1.95, 7.0], lihatB: [-6.0, 1.95, 7.0] },
  { n: 11, mulai: 33, selesai: 36.2, catatan: 'Aerial arah berlawanan: bebek patroli merata', posA: [-13, 16, 11], posB: [-7, 15, 15], lihatA: [0, 0, 0], lihatB: [0, 0, 0] },
  { n: 12, mulai: 36.2, selesai: 40.1, catatan: 'POV bebek kedua mematuk hama, pan ke kawanan (over-shoulder sama seperti shot 7)', posA: [5.9, 1.05, -3.9], posB: [4.7, 0.95, -2.0], lihatA: [2.8, 0.32, -0.6], lihatB: [3.4, 0.4, 0.7] },
  { n: 13, mulai: 40.1, selesai: 42.9, catatan: 'Close-up rumpun bersih hijau, bebek lewat di belakang', posA: [-1.65, 0.88, -3.3], posB: [-1.5, 0.82, -3.05], lihatA: [-0.6, 0.58, -1.2], lihatB: [-0.6, 0.58, -1.2] },
  { n: 14, mulai: 42.9, selesai: 45.8, catatan: 'Rian & tetangga jongkok di pematang, lumpur ditunjukkan', posA: [-3.3, 1.45, 10.2], posB: [-3.7, 1.35, 9.7], lihatA: [-5.25, 1.05, 6.9], lihatB: [-5.25, 1.05, 6.9] },
  { n: 15, mulai: 45.8, selesai: 48.5, catatan: 'Close-up tetangga paham: senyum, menunjuk bebek', posA: [-5.05, 2.05, 9.7], posB: [-5.25, 2.0, 9.35], lihatA: [-5.9, 1.95, 7.0], lihatB: [-5.9, 1.95, 7.0] },
  { n: 16, mulai: 48.5, selesai: 52.5, catatan: 'Crane-up lompat waktu: padi tumbuh menghijau', posA: [6, 1.5, 10.8], posB: [7.5, 4.6, 12.6], lihatA: [0, 0.85, 0], lihatB: [0, 0.85, 0] },
  { n: 17, mulai: 52.5, selesai: 54, catatan: 'Aerial sawah hijau subur merata', posA: [14, 15, -6], posB: [8, 17, 10], lihatA: [0, 0, 0], lihatB: [0, 0, 0] },
  { n: 18, mulai: 54, selesai: 57.6, catatan: 'Low angle hero: berdua bangga di pematang di antara padi', posA: [0.9, 0.68, 3.0], posB: [-0.1, 0.82, 4.1], lihatA: [-4.15, 1.75, 6.95], lihatB: [-4.15, 1.75, 6.95] },
  { n: 19, mulai: 57.6, selesai: 60.9, catatan: 'Close-up malai emas merunduk, Rian menunjuk', posA: [2.75, 1.3, 2.75], posB: [2.55, 1.24, 2.5], lihatA: [1.5, 1.12, 0], lihatB: [1.5, 1.12, 0] },
  { n: 20, mulai: 60.9, selesai: 63.1, catatan: 'Panen berdua, bebek duduk di pematang, karung terisi', posA: [-1.6, 2.05, 12.4], posB: [1.6, 2.05, 12.4], lihatA: [-0.6, 0.95, 3.2], lihatB: [0.8, 0.95, 3.6] },
  { n: 21, mulai: 63.1, selesai: 67.6, catatan: 'Aerial pull-back sawah emas + karung berjejer di jalan', posA: [10, 13, 14], posB: [17, 21, 18], lihatA: [0, 0, 0], lihatB: [0, 0, 0] },
  { n: 22, mulai: 67.6, selesai: 74, catatan: 'Penutup: Rian senyum ke kamera, tetangga datang membawa bebek', posA: [-2.4, 1.9, 11.6], posB: [-2.7, 1.85, 11.0], lihatA: [-5.0, 1.15, 6.8], lihatB: [-5.0, 1.15, 6.8] },
];

/* ------------------------------------------------------------------ */
/* Util deterministik                                                  */
/* ------------------------------------------------------------------ */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (u: number) => u * u * (3 - 2 * clamp01(u)); // smoothstep
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
/** Arah hadap (rotasiY) dari titik a ke b; karakter/bebek menghadap +Z saat 0. */
const hadap = (a: Vec3, b: Vec3) => Math.atan2(b[0] - a[0], b[2] - a[2]);

/* ------------------------------------------------------------------ */
/* Kawanan bebek: 14 ekor, jalur melengkung kandang → petak sawah,     */
/* lalu patroli lingkaran kecil; saat panen duduk di pematang.         */
/* ------------------------------------------------------------------ */

const KANDANG_POS: Vec3 = [-6.8, 0.18, 4.6];
const KANDANG_ROT = 0.6; // pintu (+X lokal) menghadap timur laut ke tengah sawah
const PINTU: Vec3 = [-5.32, 0.2, 3.58];

interface BebekKawanan {
  awal: Vec3;
  target: Vec3;
  pematang: Vec3;
  tunda: number;
  fase: number;
  radius: number;
  kecepatan: number;
  warna: string;
  skala: number;
}

const KAWANAN: BebekKawanan[] = Array.from({ length: 30 }, (_, i) => {
  const a = i * 2.39996; // sebaran sudut emas, seed tetap
  const kolom = i % 5;
  const baris = Math.floor(i / 5);
  return {
    awal: [KANDANG_POS[0] + Math.cos(a) * 0.9, 0.2, KANDANG_POS[2] + Math.sin(a) * 0.7],
    target: [-6.4 + kolom * 3.3 + Math.sin(a * 3) * 0.8, 0.2, -4.6 + baris * 4.4 + Math.cos(a * 2) * 0.9],
    pematang: [-6 + i * 0.92, 0.36, 7.0 + (i % 2) * 0.22],
    tunda: (i % 7) * 0.14,
    fase: a,
    radius: 0.55 + (i % 4) * 0.22,
    kecepatan: 0.16 + (i % 3) * 0.05,
    warna: i % 7 === 3 ? '#f3e5c8' : 'putih',
    skala: 0.92 + (i % 4) * 0.07,
  };
});

function posisiKawanan(b: BebekKawanan, detik: number): Vec3 {
  // Serbuan keluar: bezier kuadratik awal → pintu → target (mulai mid-motion).
  const p = ease(clamp01((detik + 0.75 - b.tunda) / 3.6));
  const q0 = lerp3(b.awal, PINTU, p);
  const q1 = lerp3(PINTU, b.target, p);
  let pos = lerp3(q0, q1, p);
  // Patroli: lingkaran kecil di sekitar target setelah tiba.
  const tiba = clamp01((detik - 3.5) / 2.5);
  if (tiba > 0) {
    const w = detik * b.kecepatan + b.fase;
    pos = [
      lerp(pos[0], b.target[0] + Math.cos(w) * b.radius, tiba),
      0.2,
      lerp(pos[2], b.target[2] + Math.sin(w) * b.radius, tiba),
    ];
  }
  // Panen: berkumpul duduk di pematang selatan (54-57 dtk).
  const pulang = ease(clamp01((detik - 63) / 3));
  if (pulang > 0) pos = lerp3(pos, b.pematang, pulang);
  return pos;
}

function modeKawanan(b: BebekKawanan, detik: number): ModeBebek {
  if (detik < 4.2) return 'jalan';
  if (detik >= 66) return 'diam';
  if (detik > 30 && Math.sin(detik * 0.32 + b.fase * 2.7) > 0.5) return 'matuk';
  return 'berenang';
}

/* ------------------------------------------------------------------ */
/* Aktor per shot                                                      */
/* ------------------------------------------------------------------ */

interface Aktor {
  posisi: Vec3;
  rotasiY: number;
  pose: Pose;
  ekspresi: Ekspresi;
  bawaSapu?: boolean;
  tampak: boolean;
}

const PEMATANG_RIAN: Vec3 = [-4.8, 0.36, 6.7];
const PEMATANG_TETANGGA: Vec3 = [-6.0, 0.36, 7.0];

function aktor(shot: number, u: number): { rian: Aktor; tetangga: Aktor } {
  const rian: Aktor = { posisi: PEMATANG_RIAN, rotasiY: 0.15, pose: 'berdiri', ekspresi: 'senyum', tampak: true };
  const tetangga: Aktor = {
    posisi: PEMATANG_TETANGGA, rotasiY: 0.1, pose: 'berdiri', ekspresi: 'senyum', bawaSapu: true, tampak: true,
  };
  switch (shot) {
    case 1: // Rian membuka pintu kandang sambil tertawa
      rian.posisi = [-4.95, 0.2, 5.35]; rian.rotasiY = 0.75; rian.pose = 'menunjuk'; rian.ekspresi = 'senyum';
      tetangga.tampak = false;
      break;
    case 2:
      rian.posisi = [-4.95, 0.2, 5.35]; rian.ekspresi = 'bangga';
      tetangga.posisi = [-12.9, 0, 5.2]; tetangga.rotasiY = Math.PI / 2; tetangga.ekspresi = 'kaget';
      break;
    case 3: // tetangga kaget di teras rumah
      tetangga.posisi = [-12.9, 0, 5.2]; tetangga.rotasiY = Math.PI / 2; tetangga.ekspresi = 'kaget';
      rian.tampak = false;
      break;
    case 4: // lari di jalan tanah membawa sapu
      tetangga.posisi = [lerp(-11, -4.5, u), 0, 8]; tetangga.rotasiY = Math.PI / 2;
      tetangga.pose = 'lari'; tetangga.ekspresi = 'kaget';
      break;
    case 5: // panik menunjuk vs Rian santai
      tetangga.posisi = [-6.25, 0.36, 7.05]; tetangga.rotasiY = 0.85; tetangga.pose = 'menunjuk'; tetangga.ekspresi = 'marah';
      rian.rotasiY = -0.35; rian.ekspresi = 'serius';
      break;
    case 6: // pivot: senyum misterius menunjuk ke air
      rian.pose = 'menunjuk'; rian.ekspresi = 'senyum'; rian.rotasiY = 0.1;
      tetangga.posisi = [-6.25, 0.36, 7.05]; tetangga.ekspresi = 'bingung';
      break;
    case 10: // sapu menurun, bingung
      tetangga.ekspresi = 'bingung';
      break;
    case 14: // jongkok berdua, sapu sudah diletakkan
      rian.posisi = [-4.6, 0.36, 6.8]; rian.pose = 'jongkok'; rian.rotasiY = -0.3;
      tetangga.posisi = [-5.9, 0.36, 7.0]; tetangga.pose = 'jongkok'; tetangga.ekspresi = 'bingung';
      tetangga.bawaSapu = false;
      break;
    case 15: // paham: senyum bangga menunjuk bebek
      tetangga.posisi = [-5.9, 0.36, 7.0]; tetangga.pose = 'menunjuk'; tetangga.ekspresi = 'bangga';
      tetangga.bawaSapu = false;
      break;
    case 18: // hero berdua bangga
      rian.posisi = [-3.4, 0.36, 6.9]; rian.ekspresi = 'bangga'; rian.rotasiY = -0.55;
      tetangga.posisi = [-4.9, 0.36, 7.0]; tetangga.ekspresi = 'senyum'; tetangga.rotasiY = -0.45;
      break;
    case 19: // Rian di samping malai emas
      rian.posisi = [2.35, 0.2, 0.75]; rian.pose = 'menunjuk'; rian.ekspresi = 'bangga'; rian.rotasiY = -0.9;
      tetangga.tampak = false;
      break;
    case 20: // panen: Rian jongkok memotong, tetangga membawa ikatan
      rian.posisi = [-1.6, 0.2, 3.6]; rian.pose = 'jongkok'; rian.rotasiY = 0.4;
      tetangga.posisi = lerp3([1.9, 0.2, 3.7], [0.7, 0.2, 5.6], u);
      tetangga.pose = 'membawa'; tetangga.bawaSapu = false; tetangga.rotasiY = hadap(tetangga.posisi, [0.7, 0.2, 5.6]);
      break;
    case 21: // melambai dari pematang (pose menunjuk = tangan terangkat)
      rian.posisi = [-3.4, 0.36, 6.9]; rian.pose = 'menunjuk'; rian.ekspresi = 'tertawa';
      tetangga.posisi = [-4.9, 0.36, 7.0]; tetangga.pose = 'menunjuk'; tetangga.ekspresi = 'tertawa'; tetangga.bawaSapu = false;
      break;
    case 22: // penutup: tetangga datang MEMBAWA bebek (callback naskah)
      rian.posisi = [-4.2, 0.36, 6.9]; rian.ekspresi = 'tertawa'; rian.rotasiY = 0.08;
      tetangga.posisi = lerp3([-6.3, 0.36, 6.55], [-5.65, 0.36, 6.6], u);
      tetangga.pose = 'membawa'; tetangga.ekspresi = 'senyum'; tetangga.bawaSapu = false; tetangga.rotasiY = 0.35;
      break;
    default:
      break; // shot bukti/aerial: berdua di pematang latar
  }
  return { rian, tetangga };
}

/* ------------------------------------------------------------------ */
/* Adegan                                                              */
/* ------------------------------------------------------------------ */

export interface AdeganProps {
  frame: number;
  fps?: number;
  /** Cahaya dasar siang tropis. Matikan bila modul lighting menyediakan sendiri. */
  cahaya?: boolean;
}

export function Adegan({ frame, fps = 30, cahaya = true }: AdeganProps) {
  const camera = useThree((s) => s.camera);
  const detik = Math.min(frame / fps, DURASI_ADEGAN - 0.001);
  const shot = SHOT_ADEGAN.find((s) => detik >= s.mulai && detik < s.selesai) ?? SHOT_ADEGAN[SHOT_ADEGAN.length - 1];
  const u = ease((detik - shot.mulai) / (shot.selesai - shot.mulai));

  // Kamera deterministik dari frame: hard cut antar shot, ease di dalam shot.
  const posKamera = lerp3(shot.posA, shot.posB, u);
  if (shot.n === 4) posKamera[1] += Math.sin(detik * 13) * 0.03; // goyangan lari
  if (shot.n === 7 || shot.n === 12) posKamera[1] += Math.sin(detik * 5.2) * 0.02; // goyangan berenang POV
  const lihat = lerp3(shot.lihatA, shot.lihatB, u);
  camera.position.set(posKamera[0], posKamera[1], posKamera[2]);
  camera.lookAt(lihat[0], lihat[1], lihat[2]);
  const cam = camera as typeof camera & { fov?: number; near?: number; far?: number; updateProjectionMatrix?: () => void };
  if (cam.fov !== undefined && (cam.fov !== 55 || cam.near !== 0.1)) {
    cam.fov = 55;
    cam.near = 0.1;
    cam.far = 220;
    cam.updateProjectionMatrix?.();
  }

  const { rian, tetangga } = aktor(shot.n, u);
  const bukaKandang = shot.n === 1 ? lerp(0.55, 1, u) : detik < 45 ? 1 : 0.85;

  // Pertumbuhan & kematangan padi overlay (shot 16 menghijau → 19-21 emas).
  const tumbuh = 0; // fase padi environment menangani pertumbuhan
  const matang = detik < 48.5 ? 0.12 : detik < 54 ? lerp(0.12, 0.55, (detik - 48.5) / 5.5) : 1;
  const malaiGrid: Vec3[] = [];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++)
      malaiGrid.push([-6.2 + i * 4.1 + ((i + j) % 2) * 0.7, 0.2, -4.4 + j * 4.2]);

  // Keong tersebar di sawah: banyak di awal, hampir hilang setelah 45 dtk.
  const skalaKeongSebar = detik < 45 ? 0.8 : Math.max(0, 0.8 * (1 - (detik - 45) / 6));
  const keongSebar: Vec3[] = [
    [-2.5, 0.2, -2], [3.2, 0.2, 2.8], [-4.5, 0.2, 1], [5.5, 0.2, -3.5], [0.5, 0.2, -4.8], [-1.5, 0.2, 4.2],
  ];

  // Bebek hero per shot bukti.
  // Bebek hero POV: `maju` meter di depan kamera + `samping` meter
  // menyamping dari sumbu pandang, supaya ia jadi foreground
  // over-shoulder dan target (keong/rumpun) tetap terlihat.
  // QC still-660: maju 0,62 skala 1,2 = kamera di dalam bebek
  // (ekor kerucut raksasa menutup >80% frame).
  const heroPov = (maju: number, samping = 0): { posisi: Vec3; rotasiY: number } => {
    const arah: Vec3 = [lihat[0] - posKamera[0], 0, lihat[2] - posKamera[2]];
    const len = Math.hypot(arah[0], arah[2]) || 1;
    const ux = arah[0] / len;
    const uz = arah[2] / len;
    return {
      posisi: [
        posKamera[0] + ux * maju - uz * samping,
        0.16,
        posKamera[2] + uz * maju + ux * samping,
      ],
      rotasiY: Math.atan2(arah[0], arah[2]),
    };
  };
  const duckLumpurPos = lerp3([2.9, 0.18, 2.6], [4.5, 0.18, 1.55], u);

  return (
    <group>
      {cahaya && (
        <>
          <hemisphereLight args={['#bfe3ff', '#7a9a52', 0.85]} />
          <directionalLight position={[14, 22, 10]} intensity={1.9} castShadow
            shadow-mapSize={[2048, 2048]} shadow-camera-left={-22} shadow-camera-right={22}
            shadow-camera-top={22} shadow-camera-bottom={-22} shadow-camera-far={60} />
        </>
      )}
      <Environment time={detik} fasePadi={detik < 45.8 ? 'muda' : detik < 54 ? 'hijau' : 'kuning'} suasana={detik >= 42.9 && detik < 48.5 ? 'sore' : 'siang'} />
      <BatuJalan posisi={[0, 0, 8.9]} jumlah={9} lebar={16} dalam={1.2} benih={7} />
      {shot.n === 9 && <AlatSemprotPestisida posisi={[-3.2, 0, 7.6]} rotasiY={-0.7} frame={frame} semprot={0.9} />}

      <KandangBebek posisi={KANDANG_POS} rotasiY={KANDANG_ROT} buka={bukaKandang} />

      {/* Kawanan 14 bebek */}
      {KAWANAN.map((b, i) => {
        const pos = posisiKawanan(b, detik);
        const posDepan = posisiKawanan(b, detik + 0.08);
        const bergerak = Math.hypot(posDepan[0] - pos[0], posDepan[2] - pos[2]) > 0.002;
        return (
          <Bebek key={i} posisi={pos} rotasiY={bergerak ? hadap(pos, posDepan) : b.fase}
            skala={b.skala} frame={frame + i * 7} fps={fps} mode={modeKawanan(b, detik)} warna={b.warna} />
        );
      })}

      {/* Shot 1: satu bebek melompat mengepak tepat di depan lensa */}
      {shot.n === 1 && (
        <Bebek
          posisi={lerp3([-4.6, 0.25, 5.6], [-2.6, 0.35, 6.9], u)}
          rotasiY={2.25} skala={1.15} frame={frame} fps={fps} mode="jalan"
        />
      )}

      {/* Shot 7 & 12: POV over-shoulder — bebek hero 1,65 m di depan
          kamera, geser samping 0,27 m, skala 1,05: perkiraan ±38% lebar
          × ±33% tinggi frame di kanan-bawah (±13% luas, <40%),
          keong/rumpun di tengah tetap terbaca. */}
      {(shot.n === 7 || shot.n === 12) && (
        <Bebek {...heroPov(1.65, 0.27)} skala={1.05} frame={frame} fps={fps} mode="berenang" />
      )}
      {/* Shot 7-8: rumpun padi berkeong mas + telur pink */}
      {(shot.n === 7 || shot.n === 8) && (
        <group>
          <MalaiPadi posisi={[0.95, 0.18, 0.35]} skala={1.05} frame={frame} fps={fps} matang={0.05} />
          <KeongMas posisi={[0.88, 0.42, 0.42]} rotasiY={2.4} skala={0.9} frame={frame} fps={fps} telur />
          <KeongMas posisi={[1.12, 0.3, 0.22]} rotasiY={-0.8}
            skala={shot.n === 8 ? Math.max(0.01, 0.8 * (1 - clamp01((u - 0.55) / 0.3))) : 0.8}
            frame={frame} fps={fps} />
        </group>
      )}
      {/* Shot 8: bebek hero mematuk keong dari batang */}
      {shot.n === 8 && (
        <Bebek posisi={[0.42, 0.16, 0.78]} rotasiY={hadap([0.42, 0, 0.78], [0.92, 0, 0.4])}
          skala={1.3} frame={frame} fps={fps} mode="matuk" />
      )}
      {/* Shot 9: kaki mengaduk lumpur — bebek hero + lumpur keruh + gelembung */}
      {shot.n === 9 && (
        <group>
          <Bebek posisi={duckLumpurPos} rotasiY={hadap([2.9, 0, 2.6], [4.5, 0, 1.55])}
            skala={1.35} frame={frame} fps={fps} mode="jalan" />
          <mesh position={[duckLumpurPos[0], 0.235, duckLumpurPos[2]]} rotation={[-Math.PI / 2, 0, detik * 1.4]} receiveShadow>
            <circleGeometry args={[0.85, 24]} />
            <meshStandardMaterial color="#6d5133" transparent opacity={0.55} roughness={1} />
          </mesh>
          {[0, 1, 2].map((k) => {
            const fase = (detik * 0.9 + k / 3) % 1;
            return (
              <mesh key={k} position={[duckLumpurPos[0], 0.24, duckLumpurPos[2]]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.25 + fase * 0.75, 0.3 + fase * 0.75, 28]} />
                <meshStandardMaterial color="#dff3ff" transparent opacity={0.5 * (1 - fase)} roughness={0.4} />
              </mesh>
            );
          })}
          {Array.from({ length: 7 }, (_, k) => {
            const fase = (detik * 0.7 + k * 0.17) % 1;
            return (
              <mesh key={`g${k}`}
                position={[duckLumpurPos[0] + Math.sin(k * 2.4) * 0.4, 0.24 + fase * 0.16, duckLumpurPos[2] + Math.cos(k * 2.4) * 0.4]}>
                <sphereGeometry args={[0.025 + fase * 0.02, 8, 6]} />
                <meshStandardMaterial color="#eaf7ff" transparent opacity={0.75 * (1 - fase)} roughness={0.2} />
              </mesh>
            );
          })}
        </group>
      )}
      {/* Shot 12: keong kecil di permukaan air di depan POV */}
      {shot.n === 12 && (
        <KeongMas posisi={[3.1, 0.2, -0.35]} rotasiY={2.9} skala={1.15} frame={frame} fps={fps} telur />
      )}
      {/* Shot 13: rumpun bersih hijau + bebek lewat di belakangnya */}
      {shot.n === 13 && (
        <group>
          <MalaiPadi posisi={[-0.6, 0.18, -1.2]} skala={1.35} frame={frame} fps={fps} matang={0.1} />
          <Bebek posisi={lerp3([-2.1, 0.18, -0.35], [0.9, 0.18, -0.5], u)} rotasiY={Math.PI / 2}
            skala={1.05} frame={frame} fps={fps} mode="berenang" />
        </group>
      )}
      {/* Shot 19: malai emas close-up */}
      {shot.n === 19 && (
        <group>
          <MalaiPadi posisi={[1.5, 0.18, 0]} skala={1.7} frame={frame} fps={fps} matang={1} />
          <MalaiPadi posisi={[1.05, 0.18, -0.55]} skala={1.35} frame={frame} fps={fps} matang={0.95} />
          <MalaiPadi posisi={[1.95, 0.18, -0.4]} skala={1.25} frame={frame} fps={fps} matang={1} />
        </group>
      )}
      {/* Shot 22: bebek di samping Rian menoleh ke kamera + bebek yang dibawa tetangga */}
      {shot.n === 22 && (
        <group>
          <Bebek posisi={[-3.45, 0.36, 7.05]} rotasiY={0.05} skala={1.1} frame={frame} fps={fps} mode="diam" />
{Array.from({ length: 20 }, (_, i) => (
            <Bebek key={i} posisi={[-7.6 + (i % 5) * 0.62, 0.36, 5.9 + Math.floor(i / 5) * 0.55]}
              rotasiY={0.4 + (i % 3) * 0.2} skala={0.9} frame={frame + i * 5} fps={fps} mode="diam" warna={i % 6 === 2 ? '#f3e5c8' : 'putih'} />
          ))}
        </group>
      )}

      {/* Keong tersebar (menyusut/hilang menjelang sawah subur) */}
      {skalaKeongSebar > 0.02 &&
        keongSebar.map((p, i) => (
          <KeongMas key={i} posisi={p} rotasiY={i * 1.13} skala={skalaKeongSebar}
            frame={frame} fps={fps} telur={i % 2 === 0} />
        ))}

      {/* Padi overlay tumbuh menghijau → emas (shot 16-21) + tint hijau shot 16 */}
      {tumbuh > 0 && (
        <group>
          {malaiGrid.map((p, i) => (
            <MalaiPadi key={i} posisi={p} rotasiY={i * 0.77} skala={tumbuh * (0.95 + (i % 3) * 0.12)}
              frame={frame} fps={fps} matang={matang} />
          ))}
          {shot.n === 16 && (
            <mesh position={[0, 0.27, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[17.5, 13.5]} />
              <meshStandardMaterial color="#57b83e" transparent opacity={0.26 * Math.sin(Math.PI * clamp01(u))} depthWrite={false} />
            </mesh>
          )}
        </group>
      )}

      {/* Karung gabah: mulai terisi saat panen, berjejer penuh di jalan */}
      {detik >= 54 && (
        <group>
          {(shot.n >= 20
            ? [-4.2, -2.6, -1.0, 0.6, 2.2, 3.8]
            : [-0.9, 0.7]
          ).map((x, i) => (
            <KarungGabah key={i} posisi={[x, 0, 8.65]} rotasiY={i * 0.6}
              isi={shot.n >= 20 ? 1 : i === 0 ? 1 : 0.55} />
          ))}
        </group>
      )}

      {/* Karakter: Rian baju hijau motif rambut hitam; tetangga oranye garis caping */}
      {rian.tampak && (
        <Karakter posisi={rian.posisi} rotasiY={rian.rotasiY} warnaBaju="#2e7d32" polaBaju="motif"
          topi="rambut" ekspresi={rian.ekspresi} pose={rian.pose} frame={frame} />
      )}
      {tetangga.tampak && (
        <Karakter posisi={tetangga.posisi} rotasiY={tetangga.rotasiY} warnaBaju="#e67e22" polaBaju="garis"
          topi="caping" ekspresi={tetangga.ekspresi} pose={tetangga.pose} frame={frame} bawaSapu={tetangga.bawaSapu} bicara={shot.n === 22} />
      )}
    </group>
  );
}

export default Adegan;
