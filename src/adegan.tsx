/**
 * adegan.tsx — Timeline 50,2 detik SEJAJAR kalimat voice Matt
 * (voice/timing-matt.json). Setiap shot membuktikan kalimat yang sedang
 * dibacakan: subjek narasi selalu di tengah frame, skala terkunci
 * (manusia 1,7 m, bebek 0,35 m, keong 0,05 m, padi muda 0,42 m,
 * padi hijau 0,92 m, padi kuning 0,88 m), tidak ada shot kosong.
 *
 * Koordinat: sawah x -9..9, z -7..7, air y≈0,22, pematang selatan
 * z=7 (y≈0,36), jalan tanah z=8. Kandang bebek di TEPI BARAT sawah
 * (-10,5, 5,0) di daratan halaman rumah (x -12..-9), pintu menghadap
 * timur ke sawah; bebek keluar pintu lalu masuk petak. Arah hadap
 * karakter mengikuti aksi: melihat sawah = membelakangi kamera
 * (menghadap utara, rotY≈π), bicara = menghadap lawan, jalan = searah.
 * Semua gerak fungsi murni dari frame (deterministik).
 */
import React from 'react';
import { useThree } from '@react-three/fiber';
import type { ThreeElements } from '@react-three/fiber';
import { Environment } from './environment';
import { GameMobile } from './model-karakter';
import type { Ekspresi, KarakterProps, Pose } from './karakter';
import { Bebek, KeongMas, KarungGabah, KandangBebek, AlatSemprotPestisida, BatuJalan } from './properti';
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
export const DURASI_ADEGAN = 50.2;

export interface ShotAdegan {
  n: number; mulai: number; selesai: number; catatan: string;
  posA: Vec3; posB: Vec3; lihatA: Vec3; lihatB: Vec3;
}

/** Shot per kalimat voice Matt; kamera selalu menghadap subjek narasi. */
export const SHOT_ADEGAN: ShotAdegan[] = [
  { n: 1, mulai: 0, selesai: 2.95, catatan: 'HOOK: kandang di tepi barat sawah dekat rumah, pintu timur terbuka; 30 bebek mengalir keluar pintu masuk sawah sejak frame 0, Rian di pematang tepi menggiring menghadap kawanan', posA: [-3.6, 1.85, 1.4], posB: [-3.9, 1.78, 1.75], lihatA: [-9.1, 0.62, 5.25], lihatB: [-8.95, 0.62, 5.2] },
  { n: 2, mulai: 2.95, selesai: 4.33, catatan: 'Padi dua minggu: rumpun muda pendek setinggi bebek, Rian jongkok menyentuh daun', posA: [-0.55, 1.45, 9.9], posB: [-0.85, 1.4, 9.6], lihatA: [-3.55, 0.55, 6.3], lihatB: [-3.55, 0.55, 6.3] },
  { n: 3, mulai: 4.33, selesai: 6.31, catatan: 'Tetangga LARI membawa sapu (kipas ijuk terlihat) di jalan tanah', posA: [-11.5, 1.75, 13.4], posB: [-7.2, 1.75, 13.4], lihatA: [-11.5, 1.15, 8.1], lihatB: [-7.2, 1.15, 8.1] },
  { n: 4, mulai: 6.31, selesai: 9.15, catatan: 'Two-shot: tetangga menunjuk panik berteriak, Rian tenang, bebek di latar sawah', posA: [-2.2, 1.85, 11.2], posB: [-2.5, 1.8, 10.8], lihatA: [-5.2, 1.35, 6.9], lihatB: [-5.2, 1.35, 6.9] },
  { n: 5, mulai: 9.15, selesai: 12.03, catatan: 'Rian tersenyum membuka pintu kandang tepi sawah lebih lebar menghadap pintu, bebek mengalir masuk petak', posA: [-3.2, 1.95, 11.6], posB: [-3.6, 1.9, 11.2], lihatA: [-8.2, 0.85, 5.3], lihatB: [-8.2, 0.85, 5.3] },
  { n: 6, mulai: 12.03, selesai: 14.34, catatan: 'Keong mas menyerang: kelompok keong + telur pink di batang padi muda, daun rusak', posA: [1.15, 0.95, 7.3], posB: [0.95, 0.9, 7.05], lihatA: [0.15, 0.42, 5.35], lihatB: [0.15, 0.42, 5.35] },
  { n: 7, mulai: 14.34, selesai: 16.4, catatan: 'MALAM: keong memakan batang padi muda dari dekat, cahaya biru gelap', posA: [1.0, 0.82, 6.95], posB: [0.85, 0.78, 6.75], lihatA: [0.18, 0.4, 5.4], lihatB: [0.18, 0.4, 5.4] },
  { n: 8, mulai: 16.4, selesai: 18.73, catatan: 'Seperempat petak rusak: petak cokelat gundul di sudut, sisanya hijau; berdua menatap', posA: [3.4, 5.4, 13.2], posB: [2.7, 4.9, 12.6], lihatA: [-2.7, 0.3, 3.6], lihatB: [-2.7, 0.3, 3.6] },
  { n: 9, mulai: 18.73, selesai: 21.02, catatan: 'Pestisida dicoba: Rian menyemprot, keong di foreground tetap bergerak datang', posA: [-0.6, 1.5, 9.8], posB: [-0.9, 1.45, 9.4], lihatA: [-3.4, 0.9, 5.4], lihatB: [-3.4, 0.9, 5.4] },
  { n: 10, mulai: 21.02, selesai: 23.74, catatan: 'PIVOT: Rian senyum menunjuk kawanan bebek yang bekerja di sawah', posA: [-1.6, 1.8, 10.8], posB: [-1.9, 1.75, 10.4], lihatA: [-4.6, 1.05, 5.8], lihatB: [-4.6, 1.05, 5.8] },
  { n: 11, mulai: 23.74, selesai: 27.09, catatan: 'Bebek doyan keong: bebek hero mematuk keong kecil, kawanan mematuk di sekitar', posA: [1.55, 1.75, 8.75], posB: [1.4, 1.68, 8.55], lihatA: [0.55, 0.3, 6.3], lihatB: [0.55, 0.3, 6.3] },
  { n: 12, mulai: 27.09, selesai: 29.39, catatan: 'Kaki mengaduk lumpur: low angle kaki bebek + riak lumpur keruh, gulma tercabut', posA: [2.9, 1.4, 8.25], posB: [2.75, 1.35, 8.05], lihatA: [1.75, 0.25, 6.1], lihatB: [1.75, 0.25, 6.1] },
  { n: 13, mulai: 29.39, selesai: 30.96, catatan: 'Kotoran jadi pupuk: bebek di antara rumpun hijau segar, gundukan pupuk terlihat', posA: [-0.5, 1.0, 6.6], posB: [-0.75, 0.95, 6.4], lihatA: [-1.9, 0.45, 4.5], lihatB: [-1.9, 0.45, 4.5] },
  { n: 14, mulai: 30.96, selesai: 32.71, catatan: 'SORE: bebek berbaris digiring pulang lewat pintu kandang tepi sawah, Rian menggiring dari belakang kawanan', posA: [-2.4, 2.1, 12.0], posB: [-3.0, 2.05, 11.6], lihatA: [-7.8, 0.75, 5.5], lihatB: [-8.1, 0.75, 5.4] },
  { n: 15, mulai: 32.71, selesai: 35.86, catatan: 'Beberapa minggu kemudian: padi hijau rapat setinggi pinggang, pagi cerah, berdua bangga', posA: [-0.9, 2.85, 9.25], posB: [-1.15, 2.75, 9.0], lihatA: [-5.0, 0.9, 6.0], lihatB: [-5.0, 0.9, 6.0] },
  { n: 16, mulai: 35.86, selesai: 39.16, catatan: 'Keong berkurang, hemat pestisida: alat semprot tergeletak tak dipakai, bebek patroli, rumpun bersih', posA: [0.0, 2.65, 9.3], posB: [-0.25, 2.55, 9.05], lihatA: [-4.05, 0.8, 5.8], lihatB: [-4.05, 0.8, 5.8] },
  { n: 17, mulai: 39.16, selesai: 40.85, catatan: 'Tetangga menatap lama ke sawah (profil dari samping, wajah tidak ke kamera): ekspresi bingung berubah paham', posA: [-3.15, 1.95, 4.85], posB: [-3.35, 1.92, 5.05], lihatA: [-5.9, 1.45, 6.95], lihatB: [-5.9, 1.45, 6.95] },
  { n: 18, mulai: 40.85, selesai: 43.21, catatan: 'Panen: padi emas, berdua memanen, karung gabah penuh berjejer di pematang', posA: [-0.2, 2.0, 12.2], posB: [-0.6, 1.95, 11.8], lihatA: [-3.6, 1.0, 6.2], lihatB: [-3.6, 1.0, 6.2] },
  { n: 19, mulai: 43.21, selesai: 45.07, catatan: 'Musim berikutnya tetangga datang lagi berjalan di pematang, bebek mengikuti di belakang', posA: [-1.2, 1.9, 11.8], posB: [-1.6, 1.85, 11.4], lihatA: [-5.0, 1.1, 6.6], lihatB: [-5.2, 1.1, 6.6] },
  { n: 20, mulai: 45.07, selesai: 46.24, catatan: 'Bukan membawa sapu: tangan tetangga kosong terangkat, Rian tertawa', posA: [-2.6, 1.9, 11.0], posB: [-2.8, 1.87, 10.8], lihatA: [-5.2, 1.35, 6.8], lihatB: [-5.2, 1.35, 6.8] },
  { n: 21, mulai: 46.24, selesai: 48.1, catatan: 'Dua puluh bebek muda masuk berbaris lewat pagar, terhitung dalam frame', posA: [-1.4, 2.2, 11.6], posB: [-1.8, 2.15, 11.2], lihatA: [-4.9, 0.7, 6.0], lihatB: [-4.9, 0.7, 6.0] },
  { n: 22, mulai: 48.1, selesai: 50.2, catatan: 'Penutup two-shot: tetangga bicara memohon, Rian senyum, 20 bebek + karung di frame', posA: [-2.3, 1.95, 11.4], posB: [-2.55, 1.9, 11.05], lihatA: [-5.05, 1.2, 6.7], lihatB: [-5.05, 1.2, 6.7] },
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (u: number) => u * u * (3 - 2 * clamp01(u));
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const hadap = (a: Vec3, b: Vec3) => Math.atan2(b[0] - a[0], b[2] - a[2]);
/** Transisi halus antar fase pada jendela [a,b]. */
const geser = (detik: number, a: number, b: number) => ease(clamp01((detik - a) / (b - a)));

/* Kawanan 30 bebek: target terkonsentrasi di petak selatan-tengah
   supaya selalu terbaca dalam frame, bukan titik di aerial. */
// Kandang di daratan tepi barat sawah (halaman rumah x -12..-9),
// BUKAN di dalam petak. Skala 0,8: tapak x -11,94..-9,06 (seluruhnya
// di daratan), z 3,88..6,12. Pintu sisi +X menghadap sawah di timur.
const KANDANG_POS: Vec3 = [-10.5, 0.02, 5.0];
const KANDANG_ROT = 0;
const KANDANG_SKALA = 0.8;
const PINTU: Vec3 = [-8.85, 0.12, 5.0];

interface BebekKawanan {
  awal: Vec3; target: Vec3; pematang: Vec3; barisPulang: Vec3;
  tunda: number; fase: number; radius: number; kecepatan: number;
  warna: string; skala: number;
}
const KAWANAN: BebekKawanan[] = Array.from({ length: 30 }, (_, i) => {
  const a = i * 2.39996;
  const kolom = i % 6;
  const baris = Math.floor(i / 6);
  return {
    awal: [KANDANG_POS[0] + Math.cos(a) * 0.95, 0.05, KANDANG_POS[2] + Math.sin(a) * 0.7],
    target: [-5.6 + kolom * 1.55 + Math.sin(a * 3) * 0.35, 0.2, 0.6 + baris * 1.05 + Math.cos(a * 2) * 0.3],
    pematang: [-6.4 + (i % 10) * 0.78, 0.36, 6.85 + Math.floor(i / 10) * 0.3],
    barisPulang: [-11.3 + (i % 6) * 0.32, 0.05, 4.35 + Math.floor(i / 6) * 0.32],
    tunda: (i % 10) * 0.09,
    fase: a,
    radius: 0.34 + (i % 4) * 0.13,
    kecepatan: 0.22 + (i % 3) * 0.07,
    warna: i % 7 === 3 ? '#f3e5c8' : 'putih',
    skala: 0.95 + (i % 4) * 0.06,
  };
});

function posisiKawanan(b: BebekKawanan, detik: number): Vec3 {
  // +1,35: di frame 0 kawanan sudah mengalir keluar pintu kandang tepi
  // masuk sawah (hook terbaca), sebagian masih di pintu/daratan tepi.
  const p = ease(clamp01((detik + 1.35 - b.tunda) / 3.4));
  const q0 = lerp3(b.awal, PINTU, p);
  const q1 = lerp3(PINTU, b.target, p);
  let pos = lerp3(q0, q1, p);
  const tiba = clamp01((detik - 2.4) / 1.6);
  if (tiba > 0) {
    const w = detik * b.kecepatan + b.fase;
    pos = [lerp(pos[0], b.target[0] + Math.cos(w) * b.radius, tiba), 0.2,
      lerp(pos[2], b.target[2] + Math.sin(w) * b.radius, tiba)];
  }
  // Sore digiring pulang: lewat pintu dulu baru masuk kandang tepi
  // (bezier pos -> pintu -> dalam kandang, tidak menembus pagar kandang).
  const pulang = geser(detik, 30.7, 32.2);
  if (pulang > 0 && detik < 32.71) {
    const r0 = lerp3(pos, PINTU, pulang);
    const r1 = lerp3(PINTU, b.barisPulang, pulang);
    pos = lerp3(r0, r1, pulang);
  }
  // Minggu berikutnya: patroli lagi; panen duduk di pematang.
  if (detik >= 32.71) {
    const w = detik * b.kecepatan + b.fase;
    pos = [b.target[0] + Math.cos(w) * b.radius, 0.2, b.target[2] + Math.sin(w) * b.radius];
  }
  const panen = geser(detik, 40.6, 42.2);
  if (panen > 0) pos = lerp3(pos, b.pematang, panen);
  return pos;
}

function modeKawanan(b: BebekKawanan, detik: number): ModeBebek {
  if (detik < 3.2) return 'jalan';
  if (detik >= 30.7 && detik < 32.71) return 'jalan';
  if (detik >= 42.2) return 'diam';
  if (detik > 21 && Math.sin(detik * 0.4 + b.fase * 2.7) > 0.35) return 'matuk';
  return 'berenang';
}

interface Aktor {
  posisi: Vec3; rotasiY: number; pose: Pose; ekspresi: Ekspresi;
  bawaSapu?: boolean; tampak: boolean; bicara?: boolean;
}
const RIAN_PEMATANG: Vec3 = [-4.55, 0.36, 6.75];
const TETANGGA_PEMATANG: Vec3 = [-5.95, 0.36, 6.95];

function aktor(shot: number, u: number, uLinear: number = u): { rian: Aktor; tetangga: Aktor } {
  const rian: Aktor = { posisi: RIAN_PEMATANG, rotasiY: -2.95, pose: 'berdiri', ekspresi: 'senyum', tampak: true }; // default menatap sawah
  const tetangga: Aktor = { posisi: TETANGGA_PEMATANG, rotasiY: 3.05, pose: 'berdiri', ekspresi: 'senyum', bawaSapu: true, tampak: true }; // default menatap sawah
  switch (shot) {
    case 1:
      rian.posisi = [-8.95, 0.36, 6.35]; // di pematang tepi barat rian.rotasiY = 2.0; // di pematang tepi, menggiring bebek keluar pintu ke sawah (timur laut) rian.pose = 'menggiring'; rian.ekspresi = 'senyum';
      tetangga.tampak = false; break;
    case 2:
      rian.posisi = [-3.55, 0.36, 6.55]; // jongkok di pematang selatan rian.rotasiY = -2.75; // jongkok menghadap rumpun padi di utara rian.pose = 'jongkok'; rian.ekspresi = 'senyum';
      tetangga.tampak = false; break;
    case 3:
      tetangga.posisi = [lerp(-11.5, -7.0, uLinear), 0, 8.1]; tetangga.rotasiY = Math.PI / 2;
      tetangga.pose = 'lari'; tetangga.ekspresi = 'kaget';
      rian.tampak = false; break;
    case 4:
      tetangga.pose = 'menunjuk'; tetangga.ekspresi = 'marah'; tetangga.rotasiY = 2.2; tetangga.bicara = true; // menunjuk bebek di sawah sambil bicara ke Rian
      rian.rotasiY = -1.43; rian.ekspresi = 'serius'; break; // menghadap tetangga
    case 5:
      rian.posisi = [-8.5, 0.36, 5.95]; rian.rotasiY = -2.63; rian.pose = 'membuka'; rian.ekspresi = 'senyum'; // menghadap pintu kandang
      tetangga.ekspresi = 'bingung'; tetangga.rotasiY = -2.2; break; // menatap Rian/kandang di barat laut
    case 6: case 7: case 8:
      rian.tampak = shot === 8; tetangga.tampak = shot === 8;
      if (shot === 8) { rian.ekspresi = 'serius'; rian.rotasiY = -2.95; tetangga.ekspresi = 'bingung'; tetangga.rotasiY = 3.08; tetangga.bawaSapu = false; } // berdua menatap petak rusak
      break;
    case 9:
      rian.posisi = [-3.7, 0.36, 6.5]; rian.rotasiY = -2.8; rian.pose = 'menyemprot'; rian.ekspresi = 'serius'; // menyemprot ke sawah utara
      tetangga.ekspresi = 'bingung'; tetangga.rotasiY = 2.0; break; // menonton Rian menyemprot
    case 10:
      rian.pose = 'menunjuk'; rian.ekspresi = 'senyum'; rian.rotasiY = -2.85; // menunjuk kawanan di sawah
      tetangga.ekspresi = 'bingung'; tetangga.rotasiY = 2.1; break;
    case 11: case 12: case 13:
      rian.tampak = false; tetangga.tampak = false; break;
    case 14:
      rian.posisi = [-7.55, 0.36, 6.4]; rian.rotasiY = -1.9; rian.pose = 'menggiring'; rian.ekspresi = 'senyum'; // menggiring ke kandang barat
      tetangga.ekspresi = 'bingung'; tetangga.rotasiY = -1.8; break;
    case 15:
      rian.ekspresi = 'bangga'; rian.rotasiY = -3.0; tetangga.ekspresi = 'bangga'; tetangga.rotasiY = 3.0; tetangga.bawaSapu = false; break; // berdua menatap padi hijau, membelakangi kamera
    case 16:
      rian.pose = 'menunjuk'; rian.ekspresi = 'bangga'; rian.rotasiY = -2.9; // menunjuk sawah bersih
      tetangga.ekspresi = 'senyum'; tetangga.rotasiY = 3.05; tetangga.bawaSapu = false; break;
    case 17:
      tetangga.ekspresi = u < 0.55 ? 'bingung' : 'bangga'; tetangga.bawaSapu = false; tetangga.rotasiY = Math.PI; // menatap sawah, profil ke kamera samping
      rian.tampak = false; break; // fokus tetangga menatap sawah
    case 18:
      rian.posisi = [-3.3, 0.36, 6.55]; rian.pose = 'jongkok'; rian.rotasiY = -2.85; rian.ekspresi = 'bangga'; // memanen menghadap padi
      tetangga.posisi = [-4.75, 0.36, 6.7]; tetangga.pose = 'berdiri'; // baru meletakkan karung, menatap jejeran karung tetangga.bawaSapu = false;
      tetangga.rotasiY = 1.35; tetangga.ekspresi = 'senyum'; break; // menatap karung penuh di timur
    case 19:
      tetangga.posisi = lerp3([-7.4, 0.36, 6.6], [-6.15, 0.36, 6.8], uLinear);
      tetangga.pose = 'jalan'; tetangga.bawaSapu = false; tetangga.ekspresi = 'senyum'; tetangga.rotasiY = Math.PI / 2; // jalan ke timur searah langkah
      rian.ekspresi = 'senyum'; rian.rotasiY = -1.5; break; // menatap tetangga datang
    case 20:
      tetangga.pose = 'menunjuk'; tetangga.bawaSapu = false; tetangga.ekspresi = 'senyum'; tetangga.rotasiY = 1.65; // menunjukkan tangan kosong ke Rian
      rian.ekspresi = 'tertawa'; rian.rotasiY = -1.45; break; // menghadap tetangga
    case 21:
      rian.pose = 'menunjuk'; rian.ekspresi = 'senyum'; rian.rotasiY = -2.0; // menunjuk 20 bebek masuk dari barat
      tetangga.bawaSapu = false; tetangga.ekspresi = 'bangga'; tetangga.rotasiY = -1.75; break;
    case 22:
      rian.posisi = [-4.25, 0.36, 6.8]; rian.ekspresi = 'senyum'; rian.rotasiY = -1.5; // menghadap tetangga
      tetangga.posisi = [-5.7, 0.36, 6.85]; tetangga.pose = 'menunjuk'; tetangga.bawaSapu = false;
      tetangga.ekspresi = 'senyum'; tetangga.rotasiY = 1.65; tetangga.bicara = true; break; // bicara ke Rian
    default: break;
  }
  return { rian, tetangga };
}

export interface AdeganProps {
  frame: number; fps?: number; cahaya?: boolean;
  /** Model karakter alternatif; default GameMobile (pilihan Matt). */
  komponenKarakter?: React.ComponentType<KarakterProps>;
}

export function Adegan({ frame, fps = 30, cahaya = true, komponenKarakter }: AdeganProps) {
  const KomponenKarakter = komponenKarakter ?? GameMobile;
  const camera = useThree((s) => s.camera);
  const detik = Math.min(frame / fps, DURASI_ADEGAN - 0.001);
  const shot = SHOT_ADEGAN.find((s) => detik >= s.mulai && detik < s.selesai) ?? SHOT_ADEGAN[SHOT_ADEGAN.length - 1];
  const uLinear = clamp01((detik - shot.mulai) / (shot.selesai - shot.mulai));
  const u = ease(uLinear);
  const posKamera = lerp3(shot.posA, shot.posB, shot.n === 3 ? uLinear : u);
  if (shot.n === 3) posKamera[1] += Math.sin(detik * 13) * 0.025;
  const lihat = lerp3(shot.lihatA, shot.lihatB, u);
  camera.position.set(posKamera[0], posKamera[1], posKamera[2]);
  camera.lookAt(lihat[0], lihat[1], lihat[2]);
  const cam = camera as typeof camera & { fov?: number; near?: number; far?: number; updateProjectionMatrix?: () => void };
  if (cam.fov !== undefined && (cam.fov !== 55 || cam.near !== 0.1)) {
    cam.fov = 55; cam.near = 0.1; cam.far = 220; cam.updateProjectionMatrix?.();
  }

  const { rian, tetangga } = aktor(shot.n, u, uLinear);
  const bukaKandang = shot.n === 1 ? lerp(0.45, 1, u) : shot.n === 14 ? lerp(1, 0.55, u) : 1;
  const fasePadi = detik < 32.71 ? 'muda' : detik < 40.85 ? 'hijau' : detik < 43.21 ? 'kuning' : 'muda'; // musim berikutnya padi muda lagi
  const suasana = detik >= 30.96 && detik < 32.71 ? 'sore' : 'siang';
  // Keong: banyak sebelum pivot, menyusut setelah bebek bekerja.
  const skalaKeong = detik < 21 ? 1 : detik < 35.86 ? lerp(1, 0.45, (detik - 21) / 14.86) : 0.3;
  const keongSebar: Vec3[] = [[-2.2, 0.2, 1.8], [0.8, 0.2, 3.4], [-4.2, 0.2, 2.6], [2.2, 0.2, 1.2], [-0.9, 0.2, 4.6], [1.6, 0.2, 4.9]];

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
      <Environment time={detik} fasePadi={fasePadi} suasana={suasana} />
      <BatuJalan posisi={[0, 0, 8.9]} jumlah={9} lebar={16} dalam={1.2} benih={7} />
      <KandangBebek posisi={KANDANG_POS} rotasiY={KANDANG_ROT} skala={KANDANG_SKALA} buka={bukaKandang} />

      {/* Petak rusak cokelat seperempat (shot 8): tanah gundul di sudut petak */}
      {shot.n === 8 && (
        <mesh position={[-5.6, 0.245, 1.4]} rotation={[-Math.PI / 2, 0, 0.12]} receiveShadow>
          <planeGeometry args={[6.4, 5.2]} />
          <meshStandardMaterial color="#7a5c38" roughness={1} />
        </mesh>
      )}

      {KAWANAN.map((b, i) => {
        const pos = posisiKawanan(b, detik);
        const depan = posisiKawanan(b, detik + 0.08);
        const bergerak = Math.hypot(depan[0] - pos[0], depan[2] - pos[2]) > 0.002;
        return (
          <Bebek key={i} posisi={pos} rotasiY={bergerak ? hadap(pos, depan) : b.fase}
            skala={b.skala} frame={frame + i * 7} fps={fps} mode={modeKawanan(b, detik)} warna={b.warna} />
        );
      })}

      {/* Rumpun padi muda skala wajar (0,42 m) untuk shot dekat awal */}
      {/* Keong menyerang batang (shot 6-7): kecil wajar, menempel rendah */}
      {(shot.n === 6 || shot.n === 7) && (
        <group>
          <KeongMas posisi={[0.22, 0.32, 5.38]} rotasiY={2.4} skala={1.7} frame={frame} fps={fps} telur />
          <KeongMas posisi={[-0.05, 0.26, 5.2]} rotasiY={-0.8} skala={1.45} frame={frame} fps={fps} />
          <KeongMas posisi={[0.48, 0.24, 5.6]} rotasiY={1.2} skala={1.5} frame={frame} fps={fps} telur />
          <KeongMas posisi={[-0.28, 0.24, 5.62]} rotasiY={0.4} skala={1.35} frame={frame} fps={fps} />
        </group>
      )}
      {/* Pestisida (shot 9): alat semprot di tangan Rian + keong tetap datang */}
      {shot.n === 9 && (
        <group>
          <AlatSemprotPestisida posisi={[-3.58, 0.82, 6.82]} rotasiY={-2.8} frame={frame} semprot={0.95} />
          <KeongMas posisi={[-2.7, 0.22, 4.9]} rotasiY={2.8} skala={1} frame={frame} fps={fps} telur />
          <KeongMas posisi={[-3.1, 0.22, 4.5]} rotasiY={2.2} skala={0.9} frame={frame} fps={fps} />
        </group>
      )}
      {/* Bebek hero mematuk keong (shot 11): paruh menyentuh keong kecil */}
      {shot.n === 11 && (
        <group>
          <Bebek posisi={[0.95, 0.16, 6.35]} rotasiY={-Math.PI / 2} skala={1.25} frame={frame} fps={fps} mode="matuk" />
          <KeongMas posisi={[0.45, 0.26, 6.3]} rotasiY={0.6}
            skala={Math.max(0.08, 1.6 * (1 - clamp01((u - 0.45) / 0.35)))} frame={frame} fps={fps} />
          <KeongMas posisi={[1.25, 0.24, 5.85]} rotasiY={-1.1} skala={1.4} frame={frame} fps={fps} telur />
          <Bebek posisi={[-0.35, 0.16, 6.55]} rotasiY={2.7} skala={1.05} frame={frame + 9} fps={fps} mode="matuk" />
        </group>
      )}
      {/* Kaki mengaduk lumpur (shot 12) */}
      {shot.n === 12 && (
        <group>
          <Bebek posisi={[1.75, 0.14, 6.1]} rotasiY={-1.9} skala={1.3} frame={frame} fps={fps} mode="jalan" />
          <mesh position={[1.75, 0.235, 6.1]} rotation={[-Math.PI / 2, 0, detik * 1.6]} receiveShadow>
            <circleGeometry args={[0.8, 24]} />
            <meshStandardMaterial color="#6d5133" transparent opacity={0.6} roughness={1} />
          </mesh>
          {[0, 1, 2].map((k) => {
            const fase = (detik * 0.9 + k / 3) % 1;
            return (
              <mesh key={k} position={[1.75, 0.245, 6.1]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.22 + fase * 0.7, 0.27 + fase * 0.7, 28]} />
                <meshStandardMaterial color="#dff3ff" transparent opacity={0.55 * (1 - fase)} roughness={0.4} />
              </mesh>
            );
          })}
        </group>
      )}
      {/* Pupuk alami (shot 13): bebek + gundukan pupuk + rumpun hijau segar */}
      {shot.n === 13 && (
        <group>
          <Bebek posisi={[-1.9, 0.16, 4.55]} rotasiY={2.85} skala={1.15} frame={frame} fps={fps} mode="matuk" />
          {[[-2.15, 4.85], [-1.6, 4.95], [-1.9, 5.2]].map(([x, z], k) => (
            <mesh key={k} position={[x, 0.25, z]} scale={[1, 0.45, 1]} castShadow>
              <sphereGeometry args={[0.09, 10, 7]} />
              <meshStandardMaterial color="#5d4630" roughness={1} />
            </mesh>
          ))}
        </group>
      )}
      {/* Alat semprot tak terpakai (shot 16) */}
      {shot.n === 16 && (
        <AlatSemprotPestisida posisi={[-3.55, 0.36, 6.9]} rotasiY={0.7} frame={frame} semprot={0} />
      )}
      {/* Karung panen berjejer (shot 18, 22) */}
      {(shot.n === 18 || shot.n === 22) && (
        <group>
          {[-3.1, -2.35, -1.6].map((x, i) => (
            <KarungGabah key={i} posisi={[x, 0.36, 7.0]} rotasiY={i * 0.7} isi={1} skala={0.92} />
          ))}
        </group>
      )}
      {/* 20 bebek tetangga: masuk berbaris (21) lalu berkumpul (22), terhitung */}
      {(shot.n === 19 || shot.n === 21 || shot.n === 22) && (
        <group>
          {Array.from({ length: 20 }, (_, i) => {
            const kolom = i % 5;
            const baris = Math.floor(i / 5);
            const masuk: Vec3 = [-8.15 + kolom * 0.55 + u * 1.55, 0.36 - u * 0.16, 6.8 - u * 1.05 + baris * 0.42];
            const kumpul: Vec3 = [-6.9 + kolom * 0.58, 0.2, 5.55 + baris * 0.48];
            const ikut: Vec3 = [-8.9 + kolom * 0.55 + u * 1.25, 0.36, 6.75 + baris * 0.34];
            const pos = shot.n === 19 ? ikut : shot.n === 21 ? masuk : kumpul;
            return (
              <Bebek key={i} posisi={pos} rotasiY={shot.n === 22 ? 2.6 : shot.n === 21 ? 1.95 : Math.PI / 2}
                skala={0.92} frame={frame + i * 5} fps={fps}
                mode={shot.n === 22 ? 'diam' : 'jalan'} warna={i % 6 === 2 ? '#f3e5c8' : 'putih'} />
            );
          })}
        </group>
      )}

      {skalaKeong > 0.05 && detik < 40.85 &&
        keongSebar.map((p, i) => (
          <KeongMas key={i} posisi={p} rotasiY={i * 1.13} skala={skalaKeong}
            frame={frame} fps={fps} telur={i % 2 === 0} />
        ))}

      {/* Rian hijau motif; tetangga BIRU garis (bukan oranye sewarna kulit) */}
      {rian.tampak && (
        <KomponenKarakter posisi={rian.posisi} rotasiY={rian.rotasiY} warnaBaju="#2e7d32" polaBaju="motif"
          topi="rambut" ekspresi={rian.ekspresi} pose={rian.pose} frame={frame} bicara={rian.bicara} />
      )}
      {tetangga.tampak && (
        <KomponenKarakter posisi={tetangga.posisi} rotasiY={tetangga.rotasiY} warnaBaju="#1565c0" polaBaju="garis"
          topi="caping" ekspresi={tetangga.ekspresi} pose={tetangga.pose} frame={frame}
          bawaSapu={tetangga.bawaSapu} bicara={tetangga.bicara} />
      )}
    </group>
  );
}
export default Adegan;
