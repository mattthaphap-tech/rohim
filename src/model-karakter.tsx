/**
 * model-karakter.tsx — TIGA model karakter alternatif untuk dipilih Matt
 * (tahap pilih model, belum dipasang ke video).
 *
 * A. StickmanAsalMula — kepala bulat besar PUTIH seperti referensi Asal
 *    Mula, badan ramping, pakaian terbaca, permukaan mulus.
 * B. ChibiPetani — proporsi 2 kepala, pipi tembam, mata sangat besar,
 *    badan mungil berisi, ekspresi paling terbaca dari jauh.
 * C. StylizedFilm — manusia proporsional halus ala film animasi: kepala
 *    normal, bahu lebar, fitur wajah lembut, pakaian berdetail.
 *
 * Ketiganya: tinggi total terkunci 1,70 m (skala adegan tidak berubah),
 * origin di tanah, wajah +Z, API props sama dengan Karakter
 * (karakter.tsx) supaya bisa ditukar langsung di adegan.tsx.
 * Pose: berdiri/jalan/lari/menunjuk/membawa/jongkok. Ekspresi kontinu
 * sederhana + kedip + mulut bicara.
 */
import React from 'react';
import {
  CapsuleGeometry, Color, DoubleSide, LatheGeometry, SphereGeometry,
  SplineCurve, Vector2, Vector3,
} from 'three';
import type { ThreeElements } from '@react-three/fiber';
import type { Ekspresi, KarakterProps, Pose } from './karakter';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements extends ThreeElements {}
  }
}

type Vec3 = [number, number, number];
const FPS = 30;
const KREM = '#f3e6c8';
const RAMBUT = '#2a1c12';

function gelapkan(hex: string, f = 0.78): string {
  return `#${new Color(hex).multiplyScalar(f).getHexString()}`;
}
function terangkan(hex: string, k = 0.25): string {
  return `#${new Color(hex).lerp(new Color('#ffffff'), k).getHexString()}`;
}

function latheHalus(titik: [number, number][], segmen = 48): LatheGeometry {
  const urut = titik[0][1] > titik[titik.length - 1][1] ? [...titik].reverse() : titik;
  const kurva = new SplineCurve(urut.map(([r, y]) => new Vector2(r, y)));
  let yTerakhir = -Infinity;
  const bersih = kurva.getPoints(48).map((p: Vector2) => {
    yTerakhir = Math.max(yTerakhir + 0.0004, p.y);
    return new Vector2(Math.max(p.x, 0.0015), yTerakhir);
  });
  const geo = new LatheGeometry(bersih, segmen);
  geo.computeVertexNormals();
  return geo;
}

const GEO_BOLA = new SphereGeometry(1, 40, 28);
const GEO_KAPSUL = new CapsuleGeometry(0.5, 1, 8, 20);

function Bola({ posisi, skala, warna, kasar = 0.62, rotasi, tembus = 1 }: {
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

function Kapsul({ dari, ke, r, warna, kasar = 0.62, pipih = 1 }: {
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
/* Ekspresi sederhana                                                  */
/* ------------------------------------------------------------------ */

interface WajahParam {
  mataBuka: number; alisY: number; alisMiring: number;
  mulutLebar: number; mulutLengkung: number; mulutBuka: number; pipi: number;
}
const EKSPRESI: Record<Ekspresi, WajahParam> = {
  senyum:  { mataBuka: 0.95, alisY: 0.004, alisMiring: -0.08, mulutLebar: 1, mulutLengkung: 0.8, mulutBuka: 0.12, pipi: 0.5 },
  kaget:   { mataBuka: 1.3, alisY: 0.03, alisMiring: -0.2, mulutLebar: 0.55, mulutLengkung: 0, mulutBuka: 0.95, pipi: 0 },
  marah:   { mataBuka: 0.55, alisY: -0.018, alisMiring: 0.65, mulutLebar: 0.85, mulutLengkung: -0.85, mulutBuka: 0.25, pipi: 0.1 },
  tertawa: { mataBuka: 0.18, alisY: 0.018, alisMiring: -0.16, mulutLebar: 1.2, mulutLengkung: 0.95, mulutBuka: 1, pipi: 0.9 },
  bingung: { mataBuka: 0.88, alisY: 0.01, alisMiring: 0.14, mulutLebar: 0.8, mulutLengkung: -0.25, mulutBuka: 0.24, pipi: 0.05 },
  bangga:  { mataBuka: 0.42, alisY: 0.022, alisMiring: -0.18, mulutLebar: 1.1, mulutLengkung: 0.9, mulutBuka: 0.4, pipi: 0.7 },
  serius:  { mataBuka: 0.82, alisY: -0.01, alisMiring: 0.3, mulutLebar: 0.8, mulutLengkung: -0.15, mulutBuka: 0.04, pipi: 0 },
};

function paramWajah(p: KarakterProps): WajahParam {
  const param = { ...EKSPRESI[p.ekspresi ?? 'senyum'] };
  const frame = p.frame ?? 0;
  if (p.kedip !== false) {
    const fase = ((frame / FPS + (p.topi === 'caping' ? 1.7 : 0)) % 3.4 + 3.4) % 3.4;
    if (fase < 0.13) param.mataBuka *= 1 - Math.sin((fase / 0.13) * Math.PI) * 0.96;
  }
  if (p.bicara) {
    const t = frame / FPS;
    param.mulutBuka = Math.min(1, Math.max(param.mulutBuka,
      0.36 + 0.3 * Math.abs(Math.sin(t * 7.3)) + 0.14 * Math.sin(t * 13.7)));
  }
  return param;
}

/* ------------------------------------------------------------------ */
/* Pose bersama (sudut radian)                                         */
/* ------------------------------------------------------------------ */

interface Sudut { x: number; z: number; tekuk: number }
interface PoseHasil {
  badanY: number; badanRotX: number; kepalaRotX: number; kepalaRotZ: number;
  lenganKiri: Sudut; lenganKanan: Sudut; kakiKiri: Sudut; kakiKanan: Sudut;
  genggamKiri: number; genggamKanan: number;
}

function hitungPose(pose: Pose, ekspresi: Ekspresi, frame: number): PoseHasil {
  const t = frame / FPS;
  const napas = Math.sin(t * 1.9);
  const h: PoseHasil = {
    badanY: napas * 0.006, badanRotX: 0.015,
    kepalaRotX: Math.sin(t * 1.3) * 0.02, kepalaRotZ: Math.sin(t * 0.8) * 0.02,
    lenganKiri: { x: napas * 0.05, z: 0.22, tekuk: -0.3 },
    lenganKanan: { x: -napas * 0.05, z: -0.22, tekuk: -0.3 },
    kakiKiri: { x: 0.02, z: 0.05, tekuk: 0.04 },
    kakiKanan: { x: -0.02, z: -0.05, tekuk: 0.04 },
    genggamKiri: 0.2, genggamKanan: 0.2,
  };
  if (pose === 'jalan' || pose === 'lari') {
    const lari = pose === 'lari';
    const p = t * Math.PI * 2 * (lari ? 2.6 : 1.65);
    h.badanY = Math.abs(Math.sin(p)) * (lari ? 0.05 : 0.024);
    h.badanRotX = lari ? 0.2 : 0.07;
    h.kepalaRotX = lari ? -0.1 : -0.03;
    h.kakiKiri = { x: Math.sin(p) * (lari ? 0.95 : 0.58), z: 0.04, tekuk: Math.max(0, Math.sin(p - 0.7)) * (lari ? 1.25 : 0.7) + 0.06 };
    h.kakiKanan = { x: Math.sin(p + Math.PI) * (lari ? 0.95 : 0.58), z: -0.04, tekuk: Math.max(0, Math.sin(p + Math.PI - 0.7)) * (lari ? 1.25 : 0.7) + 0.06 };
    h.lenganKiri = { x: Math.sin(p + Math.PI) * (lari ? 0.8 : 0.45), z: 0.18, tekuk: lari ? -1.15 : -0.55 };
    h.lenganKanan = { x: Math.sin(p) * (lari ? 0.8 : 0.45), z: -0.18, tekuk: lari ? -1.15 : -0.55 };
    h.genggamKiri = h.genggamKanan = 0.6;
  } else if (pose === 'menunjuk') {
    const denyut = Math.sin(t * 3.2);
    h.badanY = Math.abs(denyut) * 0.012;
    h.badanRotX = 0.06;
    h.lenganKanan = { x: -1.5 + denyut * 0.05, z: -0.1, tekuk: -0.08 };
    h.lenganKiri = { x: 0.3, z: 0.6, tekuk: -1.15 };
    h.kakiKanan = { x: -0.2, z: -0.09, tekuk: 0.08 };
    h.kakiKiri = { x: 0.14, z: 0.09, tekuk: 0.12 };
    h.genggamKanan = 0.8; h.genggamKiri = 0.7;
  } else if (pose === 'membawa') {
    h.badanRotX = 0.09;
    h.lenganKiri = { x: -0.72, z: 0.3, tekuk: -0.85 };
    h.lenganKanan = { x: -0.72, z: -0.3, tekuk: -0.85 };
    h.genggamKiri = h.genggamKanan = 0.9;
  } else if (pose === 'jongkok') {
    h.badanY = -0.4 + Math.sin(t * 1.6) * 0.008;
    h.badanRotX = 0.3; h.kepalaRotX = -0.18;
    h.lenganKiri = { x: -0.85, z: 0.34, tekuk: -0.3 };
    h.lenganKanan = { x: -0.95, z: -0.3, tekuk: -0.22 };
    h.kakiKiri = { x: -1.78, z: 0.17, tekuk: 1.98 };
    h.kakiKanan = { x: -1.78, z: -0.17, tekuk: 1.98 };
    h.genggamKiri = h.genggamKanan = 0.35;
  }
  if (ekspresi === 'bingung') h.kepalaRotZ += 0.14;
  if (ekspresi === 'bangga') h.kepalaRotX -= 0.09;
  if (ekspresi === 'marah' || ekspresi === 'serius') h.kepalaRotX += 0.08;
  if (ekspresi === 'kaget') h.kepalaRotX -= 0.05;
  return h;
}

/** Sapu tegak di samping / dipanggul saat lari (sama logikanya dgn karakter.tsx). */
function aturSapu(p: PoseHasil, pose: Pose, frame: number): Vec3 {
  if (pose === 'jalan' || pose === 'lari') {
    p.lenganKanan = { x: -0.55, z: -0.42, tekuk: -1.5 };
    p.genggamKanan = 1;
    return [2.35, 0, -0.25];
  }
  if (pose === 'menunjuk') {
    const denyut = Math.sin((frame / FPS) * 3.2);
    p.lenganKanan = { x: -0.12, z: -0.34, tekuk: -0.35 };
    p.lenganKiri = { x: -1.5 + denyut * 0.05, z: 0.1, tekuk: -0.08 };
    p.genggamKanan = 1; p.genggamKiri = 0.8;
    return [0.05, 0, 0.14];
  }
  p.lenganKanan = { x: -0.1, z: -0.32, tekuk: -0.4 };
  p.genggamKanan = 1;
  return [0.06, 0, 0.1];
}

function Sapu({ skala = 1 }: { skala?: number }) {
  const untaian = Array.from({ length: 13 }, (_, i) => i - 6);
  const warnaIjuk = ['#c2a25e', '#a8894e', '#d3b57c', '#96793f'];
  return (
    <group scale={[skala, skala, skala]}>
      <Kapsul dari={[0, -0.32, 0]} ke={[0, 0.52, 0]} r={0.016} warna="#8a5f33" kasar={0.88} />
      {untaian.map((i) => {
        const sebar = i / 6;
        return (
          <Kapsul key={i}
            dari={[sebar * 0.035, -0.3, (Math.abs(i) % 3 - 1) * 0.012]}
            ke={[sebar * 0.225, -0.6 + Math.abs(sebar) * 0.045, (Math.abs(i) % 3 - 1) * 0.014]}
            r={0.016} warna={warnaIjuk[Math.abs(i) % 4]} kasar={0.97} pipih={0.55} />
        );
      })}
      {[-0.29, -0.335].map((y, i) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.35 - i * 0.15, 0.6, 1]}>
          <torusGeometry args={[0.032, 0.01, 10, 32]} />
          <meshStandardMaterial color={i ? '#6e4f28' : '#86622f'} roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function Caping({ r = 0.36, y = 0, miring = -0.2 }: { r?: number; y?: number; miring?: number }) {
  const geo = React.useMemo(() => latheHalus([
    [r, 0], [r * 0.95, r * 0.05], [r * 0.8, r * 0.13], [r * 0.6, r * 0.21],
    [r * 0.38, r * 0.3], [r * 0.16, r * 0.37], [0.016, r * 0.42],
  ], 56), [r]);
  return (
    <group position={[0, y, -r * 0.16]} rotation={[miring, 0, 0.04]}>
      <mesh geometry={geo} scale={[1, 1, 0.97]} castShadow>
        <meshStandardMaterial color="#c9a45e" roughness={0.92} side={DoubleSide} />
      </mesh>
      {[0.42, 0.62, 0.82].map((k, i) => (
        <mesh key={k} position={[0, r * (0.42 - k * 0.36), 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.97, 1]}>
          <torusGeometry args={[r * k, 0.005, 8, 56]} />
          <meshStandardMaterial color={i % 2 ? '#a37f42' : '#dec07e'} roughness={0.95} />
        </mesh>
      ))}
      <mesh position={[0, 0.002, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.97, 1]} castShadow>
        <torusGeometry args={[r * 0.99, 0.012, 10, 60]} />
        <meshStandardMaterial color="#8f6c34" roughness={0.92} />
      </mesh>
      <Bola posisi={[0, r * 0.44, 0]} skala={[0.034, 0.027, 0.034]} warna="#8f6c34" kasar={0.9} />
    </group>
  );
}

/** Wajah generik di permukaan kepala; skala wajah diatur pemanggil. */
function Wajah({ param, mataX, mataY, mataZ, mataR, mulutY, mulutZ, mulutR,
  alisTebal = 0.012, hidung = true, warnaKulit, pipiX, pipiY, pipiZ, pipiR }: {
  param: WajahParam; mataX: number; mataY: number; mataZ: number; mataR: number;
  mulutY: number; mulutZ: number; mulutR: number; alisTebal?: number;
  hidung?: boolean; warnaKulit: string;
  pipiX?: number; pipiY?: number; pipiZ?: number; pipiR?: number;
}) {
  const buka = Math.max(0.06, param.mataBuka);
  const lebar = mulutR * param.mulutLebar;
  const tinggiBuka = mulutR * 0.12 + param.mulutBuka * mulutR * 0.75;
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s}>
          <group position={[s * mataX, mataY, mataZ]} rotation={[0, s * 0.22, 0]}>
            <group scale={[1, buka, 1]}>
              <Bola posisi={[0, 0, 0]} skala={[mataR * 0.82, mataR, mataR * 0.55]}
                warna="#fdf8ee" kasar={0.25} />
              <Bola posisi={[0, mataR * 0.04, mataR * 0.36]}
                skala={[mataR * 0.48, mataR * 0.56, mataR * 0.26]} warna="#4a2a14" kasar={0.2} />
              <Bola posisi={[0, mataR * 0.04, mataR * 0.55]}
                skala={[mataR * 0.25, mataR * 0.3, mataR * 0.15]} warna="#140c06" kasar={0.15} />
              <mesh geometry={GEO_BOLA}
                position={[mataR * 0.18, mataR * 0.26, mataR * 0.68]}
                scale={[mataR * 0.12, mataR * 0.12, mataR * 0.06]}>
                <meshStandardMaterial color="#ffffff" roughness={0.1}
                  emissive="#ffffff" emissiveIntensity={0.5} />
              </mesh>
            </group>
            <mesh position={[0, mataR * 0.12 + buka * mataR * 0.72, mataR * 0.48]}
              scale={[1, 0.55 * buka + 0.25, 1]}>
              <torusGeometry args={[mataR * 0.8, mataR * 0.11, 10, 32, Math.PI]} />
              <meshStandardMaterial color={RAMBUT} roughness={0.6} />
            </mesh>
          </group>
          {/* Alis */}
          <Kapsul
            dari={[s * mataX - s * mataR * 0.85, mataY + mataR * 1.55 + param.alisY - param.alisMiring * mataR * 0.8, mataZ + mataR * 0.28]}
            ke={[s * mataX + s * mataR * 0.95, mataY + mataR * 1.72 + param.alisY + param.alisMiring * mataR * 0.35, mataZ - mataR * 0.05]}
            r={alisTebal} warna={RAMBUT} kasar={0.7} pipih={0.55} />
          {/* Rona pipi */}
          {pipiX !== undefined && param.pipi > 0.03 && (
            <Bola posisi={[s * pipiX, pipiY ?? mataY - mataR * 1.6, pipiZ ?? mataZ]}
              skala={[pipiR ?? mataR * 0.7, (pipiR ?? mataR * 0.7) * 0.62, 0.012]}
              warna="#cf7a58" kasar={0.85} tembus={param.pipi * 0.32} />
          )}
        </group>
      ))}
      {hidung && (
        <Bola posisi={[0, (mataY + mulutY) / 2 - mataR * 0.25, mataZ + mataR * 0.32]}
          skala={[mataR * 0.42, mataR * 0.55, mataR * 0.45]}
          warna={gelapkan(warnaKulit, 0.95)} kasar={0.6} />
      )}
      {/* Mulut */}
      <group position={[0, mulutY, mulutZ]} rotation={[0.12, 0, 0]}>
        {param.mulutBuka > 0.14 ? (
          <group>
            <Bola posisi={[0, -tinggiBuka * 0.3, 0.004]} skala={[lebar * 0.95, tinggiBuka, 0.018]}
              warna="#66291f" kasar={0.5} />
            {param.mulutBuka > 0.35 && (
              <Bola posisi={[0, tinggiBuka * 0.42, 0.014]} skala={[lebar * 0.78, mulutR * 0.2, 0.008]}
                warna="#f7efdc" kasar={0.35} />
            )}
            {param.mulutBuka > 0.55 && (
              <Bola posisi={[0, -tinggiBuka * 0.68, 0.012]} skala={[lebar * 0.6, mulutR * 0.22, 0.011]}
                warna="#c06a5e" kasar={0.5} />
            )}
            <mesh position={[0, -tinggiBuka * 0.3, 0.012]} scale={[lebar, tinggiBuka + mulutR * 0.1, 0.7]}>
              <torusGeometry args={[1, 0.09, 12, 40]} />
              <meshStandardMaterial color="#9c5546" roughness={0.55} />
            </mesh>
          </group>
        ) : (
          <mesh
            position={[0, param.mulutLengkung >= 0 ? mulutR * 0.32 : -mulutR * 0.36, 0.008]}
            rotation={[0, 0, param.mulutLengkung >= 0 ? Math.PI : 0]}
            scale={[1, 0.32 + Math.abs(param.mulutLengkung) * 0.55, 1]}>
            <torusGeometry args={[lebar, mulutR * 0.15, 12, 36, Math.PI]} />
            <meshStandardMaterial color="#9c5546" roughness={0.55} />
          </mesh>
        )}
      </group>
    </group>
  );
}

/** Tangan membulat sederhana dengan jari. */
function Tangan({ sisi, genggam, warna, r = 0.05, menunjuk = false }: {
  sisi: 1 | -1; genggam: number; warna: string; r?: number; menunjuk?: boolean;
}) {
  const tekuk = 0.25 + genggam * 1.6;
  return (
    <group>
      <Bola posisi={[0, -r * 1.1, 0]} skala={[r, r * 1.35, r * 0.56]} warna={warna} kasar={0.62} />
      {[-0.72, -0.24, 0.24, 0.7].map((kx, i) => {
        const panjang = r * [1.5, 1.76, 1.64, 1.28][i];
        const sudut = menunjuk && i === 1 ? 0.05 : tekuk;
        return (
          <Kapsul key={kx}
            dari={[kx * r, -r * 2.1, r * 0.12]}
            ke={[kx * r * 1.25, -r * 2.1 - Math.cos(sudut) * panjang, r * 0.16 + Math.sin(sudut) * panjang * 0.85]}
            r={r * 0.27} warna={warna} kasar={0.62} />
        );
      })}
      <Kapsul dari={[-sisi * r * 0.9, -r * 1.1, r * 0.24]}
        ke={[-sisi * r * (1.5 - genggam * 0.9), -r * 2.3 + genggam * r * 0.4, r * 0.6 + genggam * r * 0.4]}
        r={r * 0.3} warna={warna} kasar={0.62} />
    </group>
  );
}

/* ================================================================== */
/* MODEL A — Stickman kepala besar putih ala Asal Mula                 */
/* ================================================================== */

const GEO_TORSO_A = latheHalus([
  [0.03, 0.72], [0.115, 0.73], [0.145, 0.78], [0.152, 0.88],
  [0.142, 0.98], [0.148, 1.06], [0.138, 1.13], [0.1, 1.18], [0.045, 1.2],
], 48);
const GEO_PINGGUL_A = latheHalus([
  [0.04, 0.62], [0.1, 0.64], [0.132, 0.7], [0.138, 0.78], [0.12, 0.85],
], 44);

export function StickmanAsalMula(props: KarakterProps) {
  const {
    posisi = [0, 0, 0], rotasiY = 0, skala = 1, warnaBaju = '#2e7d32',
    polaBaju = 'motif', topi = 'rambut', ekspresi = 'senyum', pose = 'berdiri',
    frame = 0, bawaSapu = false, warnaCelana = '#37474f',
  } = props;
  const p = hitungPose(pose, ekspresi, frame);
  const sapuRotasi = bawaSapu ? aturSapu(p, pose, frame) : ([0.06, 0, 0.1] as Vec3);
  const param = paramWajah(props);
  const skalaVec: Vec3 = typeof skala === 'number' ? [skala, skala, skala] : skala;
  const PUTIH = '#f7f3ea';
  const kain = warnaBaju;
  const celana = gelapkan(warnaCelana, 0.8);
  const bahuY = 1.12; const bahuX = 0.155;
  const lenganAtas = 0.27; const lenganBawah = 0.25;
  const pinggulY = 0.78; const pinggulX = 0.075;
  const paha = 0.38; const betis = 0.36;

  const LenganA = ({ sisi, sudut, genggam, menunjuk, children }: {
    sisi: 1 | -1; sudut: Sudut; genggam: number; menunjuk?: boolean;
    children?: React.ReactNode;
  }) => (
    <group position={[sisi * bahuX, bahuY, 0]} rotation={[sudut.x, 0, sudut.z]}>
      <Bola posisi={[0, 0, 0]} skala={[0.062, 0.062, 0.062]} warna={kain} kasar={0.9} />
      {/* Lengan baju pendek lalu lengan putih ramping */}
      <Kapsul dari={[0, 0.01, 0]} ke={[0, -0.13, 0]} r={0.052} warna={kain} kasar={0.9} />
      <Kapsul dari={[0, -0.1, 0]} ke={[0, -lenganAtas, 0]} r={0.033} warna={PUTIH} kasar={0.55} />
      <group position={[0, -lenganAtas, 0]} rotation={[sudut.tekuk, 0, 0]}>
        <Bola posisi={[0, 0, 0]} skala={[0.034, 0.034, 0.034]} warna={PUTIH} kasar={0.55} />
        <Kapsul dari={[0, 0, 0]} ke={[0, -lenganBawah, 0]} r={0.03} warna={PUTIH} kasar={0.55} />
        <group position={[0, -lenganBawah, 0]}>
          <Tangan sisi={sisi} genggam={genggam} warna={PUTIH} r={0.042} menunjuk={menunjuk} />
          {children}
        </group>
      </group>
    </group>
  );

  const KakiA = ({ sisi, sudut }: { sisi: 1 | -1; sudut: Sudut }) => (
    <group position={[sisi * pinggulX, pinggulY, 0]} rotation={[sudut.x, 0, sudut.z]}>
      <Kapsul dari={[0, 0.02, 0]} ke={[0, -paha, 0]} r={0.052} warna={celana} kasar={0.94} />
      <group position={[0, -paha, 0]} rotation={[sudut.tekuk, 0, 0]}>
        <Bola posisi={[0, 0, 0]} skala={[0.045, 0.045, 0.045]} warna={celana} kasar={0.94} />
        <Kapsul dari={[0, 0, 0]} ke={[0, -0.14, 0]} r={0.047} warna={celana} kasar={0.94} />
        <Kapsul dari={[0, -0.12, 0]} ke={[0, -betis, 0]} r={0.03} warna={PUTIH} kasar={0.55} />
        {/* Sepatu/sandal */}
        <group position={[0, -betis, 0.02]}>
          <Bola posisi={[0, -0.015, 0.045]} skala={[0.05, 0.032, 0.115]}
            warna={topi === 'caping' ? '#46545c' : '#5d4037'} kasar={0.85} />
          <Bola posisi={[0, 0.012, 0.0]} skala={[0.046, 0.036, 0.07]}
            warna={topi === 'caping' ? PUTIH : '#795548'} kasar={0.8} />
        </group>
      </group>
    </group>
  );

  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skalaVec}>
      <group position={[0, p.badanY, 0]} rotation={[p.badanRotX, 0, 0]}>
        <KakiA sisi={1} sudut={p.kakiKiri} />
        <KakiA sisi={-1} sudut={p.kakiKanan} />
        {/* Pinggul + torso kemeja ramping */}
        <mesh geometry={GEO_PINGGUL_A} scale={[1, 1, 0.74]} castShadow>
          <meshStandardMaterial color={celana} roughness={0.94} />
        </mesh>
        <mesh geometry={GEO_TORSO_A} scale={[1, 1, 0.72]} castShadow>
          <meshStandardMaterial color={kain} roughness={0.9} />
        </mesh>
        {polaBaju === 'garis' && [0.85, 0.94, 1.03, 1.12].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.72, 1]}>
            <torusGeometry args={[0.148, 0.01, 10, 48]} />
            <meshStandardMaterial color={KREM} roughness={0.92} transparent opacity={0.9} />
          </mesh>
        ))}
        {polaBaju === 'motif' && [0.88, 0.99, 1.09].map((y, i) =>
          [-0.65, 0, 0.65].map((a) => {
            const aa = a + (i % 2 ? 0.3 : 0);
            return (
              <Bola key={`${y}-${a}`}
                posisi={[Math.sin(aa) * 0.15, y, Math.cos(aa) * 0.15 * 0.72]}
                skala={[0.016, 0.027, 0.008]} warna={KREM} kasar={0.92}
                rotasi={[0, aa, 0]} tembus={0.8} />
            );
          }))}
        {/* Kerah + kancing */}
        <mesh position={[0, 1.185, 0]} rotation={[Math.PI / 2 - 0.2, 0, 0]} scale={[1, 0.78, 1]}>
          <torusGeometry args={[0.056, 0.013, 10, 36]} />
          <meshStandardMaterial color={terangkan(kain, 0.3)} roughness={0.9} />
        </mesh>
        {[1.08, 0.99, 0.9].map((y) => (
          <Bola key={y} posisi={[0, y, 0.108]} skala={[0.013, 0.013, 0.008]} warna={KREM} kasar={0.5} />
        ))}
        {/* Leher putih ramping */}
        <Kapsul dari={[0, 1.14, 0]} ke={[0, 1.3, 0]} r={0.042} warna={PUTIH} kasar={0.55} />

        <LenganA sisi={1} sudut={p.lenganKiri} genggam={p.genggamKiri}
          menunjuk={pose === 'menunjuk' && bawaSapu} />
        <LenganA sisi={-1} sudut={p.lenganKanan} genggam={p.genggamKanan}
          menunjuk={pose === 'menunjuk' && !bawaSapu}>
          {bawaSapu && (
            <group position={[0, -0.05, 0.015]} rotation={sapuRotasi}>
              <Sapu />
            </group>
          )}
        </LenganA>

        {/* Kepala bulat besar PUTIH: pusat 1,40, radius 0,30 → puncak 1,70 */}
        <group position={[0, 1.4, 0]} rotation={[p.kepalaRotX, 0, p.kepalaRotZ]}>
          <Bola posisi={[0, 0, 0]} skala={[0.3, 0.3, 0.285]} warna={PUTIH} kasar={0.5} />
          {/* Telinga putih kecil */}
          {[-1, 1].map((s) => (
            <Bola key={s} posisi={[s * 0.295, -0.02, 0]} skala={[0.028, 0.045, 0.04]}
              warna={PUTIH} kasar={0.55} />
          ))}
          <Wajah param={param} mataX={0.105} mataY={0.045} mataZ={0.258} mataR={0.052}
            mulutY={-0.135} mulutZ={0.252} mulutR={0.058} alisTebal={0.013}
            hidung={false} warnaKulit={PUTIH}
            pipiX={0.185} pipiY={-0.075} pipiZ={0.222} pipiR={0.042} />
          {topi === 'caping' ? (
            <Caping r={0.42} y={0.19} miring={-0.18} />
          ) : (
            <group>
              {/* Rambut: cangkang atas belakang + jambul, wajah putih tetap dominan */}
              <Bola posisi={[0, 0.14, -0.09]} skala={[0.29, 0.21, 0.26]} warna={RAMBUT} kasar={0.55} />
              <Bola posisi={[-0.13, 0.235, 0.1]} skala={[0.14, 0.085, 0.11]} warna={RAMBUT}
                kasar={0.55} rotasi={[0.3, 0.3, 0.25]} />
              <Bola posisi={[0.1, 0.255, 0.09]} skala={[0.13, 0.08, 0.105]} warna="#332216"
                kasar={0.55} rotasi={[0.3, -0.3, -0.12]} />
              <Kapsul dari={[0.03, 0.3, 0.05]} ke={[0.12, 0.36, 0.09]} r={0.032}
                warna={RAMBUT} kasar={0.55} pipih={0.7} />
            </group>
          )}
        </group>
      </group>
    </group>
  );
}

/* ================================================================== */
/* MODEL B — Chibi petani 2 kepala                                     */
/* ================================================================== */

const GEO_TORSO_B = latheHalus([
  [0.03, 0.5], [0.15, 0.51], [0.2, 0.56], [0.215, 0.66],
  [0.2, 0.76], [0.205, 0.83], [0.18, 0.89], [0.12, 0.93], [0.05, 0.945],
], 52);
const GEO_PINGGUL_B = latheHalus([
  [0.04, 0.4], [0.13, 0.42], [0.175, 0.48], [0.185, 0.56], [0.16, 0.63],
], 48);

export function ChibiPetani(props: KarakterProps) {
  const {
    posisi = [0, 0, 0], rotasiY = 0, skala = 1, warnaBaju = '#2e7d32',
    polaBaju = 'motif', topi = 'rambut', ekspresi = 'senyum', pose = 'berdiri',
    frame = 0, bawaSapu = false, warnaCelana = '#6d4c41',
  } = props;
  const p = hitungPose(pose, ekspresi, frame);
  // Jongkok chibi: badan turun lebih sedikit (kaki pendek).
  if (pose === 'jongkok') p.badanY *= 0.55;
  const sapuRotasi = bawaSapu ? aturSapu(p, pose, frame) : ([0.06, 0, 0.1] as Vec3);
  const param = paramWajah(props);
  const skalaVec: Vec3 = typeof skala === 'number' ? [skala, skala, skala] : skala;
  const kulit = topi === 'caping' ? '#c98d5f' : '#d69c6b';
  const kain = warnaBaju;
  const celana = gelapkan(warnaCelana, 0.85);
  const bahuY = 0.85; const bahuX = 0.205;
  const lenganAtas = 0.19; const lenganBawah = 0.17;
  const pinggulY = 0.52; const pinggulX = 0.1;
  const paha = 0.26; const betis = 0.22;

  const LenganB = ({ sisi, sudut, genggam, menunjuk, children }: {
    sisi: 1 | -1; sudut: Sudut; genggam: number; menunjuk?: boolean;
    children?: React.ReactNode;
  }) => (
    <group position={[sisi * bahuX, bahuY, 0]} rotation={[sudut.x, 0, sudut.z]}>
      <Bola posisi={[0, 0, 0]} skala={[0.075, 0.075, 0.075]} warna={kain} kasar={0.9} />
      <Kapsul dari={[0, 0.01, 0]} ke={[0, -0.1, 0]} r={0.062} warna={kain} kasar={0.9} />
      <Kapsul dari={[0, -0.07, 0]} ke={[0, -lenganAtas, 0]} r={0.045} warna={kulit} kasar={0.62} />
      <group position={[0, -lenganAtas, 0]} rotation={[sudut.tekuk, 0, 0]}>
        <Bola posisi={[0, 0, 0]} skala={[0.046, 0.046, 0.046]} warna={kulit} kasar={0.62} />
        <Kapsul dari={[0, 0, 0]} ke={[0, -lenganBawah, 0]} r={0.042} warna={kulit} kasar={0.62} />
        <group position={[0, -lenganBawah, 0]}>
          <Tangan sisi={sisi} genggam={genggam} warna={kulit} r={0.052} menunjuk={menunjuk} />
          {children}
        </group>
      </group>
    </group>
  );

  const KakiB = ({ sisi, sudut }: { sisi: 1 | -1; sudut: Sudut }) => (
    <group position={[sisi * pinggulX, pinggulY, 0]} rotation={[sudut.x, 0, sudut.z]}>
      <Kapsul dari={[0, 0.02, 0]} ke={[0, -paha, 0]} r={0.07} warna={celana} kasar={0.94} />
      <group position={[0, -paha, 0]} rotation={[sudut.tekuk, 0, 0]}>
        <Bola posisi={[0, 0, 0]} skala={[0.06, 0.06, 0.06]} warna={celana} kasar={0.94} />
        <Kapsul dari={[0, 0, 0]} ke={[0, -betis, 0]} r={0.052} warna={celana} kasar={0.94} />
        <group position={[0, -betis, 0.015]}>
          {/* Sepatu besar membulat khas chibi */}
          <Bola posisi={[0, -0.02, 0.05]} skala={[0.068, 0.045, 0.135]}
            warna={topi === 'caping' ? '#46545c' : '#5d4037'} kasar={0.85} />
          <Bola posisi={[0, 0.015, -0.01]} skala={[0.062, 0.05, 0.085]}
            warna={topi === 'caping' ? kulit : '#795548'} kasar={0.8} />
        </group>
      </group>
    </group>
  );

  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skalaVec}>
      <group position={[0, p.badanY, 0]} rotation={[p.badanRotX, 0, 0]}>
        <KakiB sisi={1} sudut={p.kakiKiri} />
        <KakiB sisi={-1} sudut={p.kakiKanan} />
        <mesh geometry={GEO_PINGGUL_B} scale={[1, 1, 0.76]} castShadow>
          <meshStandardMaterial color={celana} roughness={0.94} />
        </mesh>
        {/* Badan mungil berisi: kemeja + overall dada */}
        <mesh geometry={GEO_TORSO_B} scale={[1, 1, 0.78]} castShadow>
          <meshStandardMaterial color={kain} roughness={0.9} />
        </mesh>
        {polaBaju === 'garis' && [0.6, 0.68, 0.76, 0.84].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.78, 1]}>
            <torusGeometry args={[0.21, 0.011, 10, 48]} />
            <meshStandardMaterial color={KREM} roughness={0.92} transparent opacity={0.9} />
          </mesh>
        ))}
        {/* Panel overall + tali + kancing kuningan */}
        <Bola posisi={[0, 0.66, 0.125]} skala={[0.115, 0.14, 0.045]} warna={celana} kasar={0.94} />
        {[-1, 1].map((s) => (
          <Kapsul key={s} dari={[s * 0.085, 0.76, 0.135]} ke={[s * 0.1, 0.9, 0.1]}
            r={0.024} warna={celana} kasar={0.94} pipih={0.55} />
        ))}
        {[-1, 1].map((s) => (
          <Bola key={s} posisi={[s * 0.085, 0.755, 0.165]} skala={[0.018, 0.018, 0.01]}
            warna="#c9a45e" kasar={0.45} />
        ))}
        <Bola posisi={[0, 0.62, 0.168]} skala={[0.055, 0.045, 0.012]}
          warna={gelapkan(celana, 0.82)} kasar={0.94} />

        <LenganB sisi={1} sudut={p.lenganKiri} genggam={p.genggamKiri}
          menunjuk={pose === 'menunjuk' && bawaSapu} />
        <LenganB sisi={-1} sudut={p.lenganKanan} genggam={p.genggamKanan}
          menunjuk={pose === 'menunjuk' && !bawaSapu}>
          {bawaSapu && (
            <group position={[0, -0.05, 0.015]} rotation={sapuRotasi}>
              <Sapu skala={0.92} />
            </group>
          )}
        </LenganB>

        {/* Kepala raksasa chibi: pusat 1,27, radius x 0,40 y 0,43 → puncak 1,70 */}
        <group position={[0, 1.27, 0]} rotation={[p.kepalaRotX, 0, p.kepalaRotZ]}>
          <Bola posisi={[0, 0, 0]} skala={[0.4, 0.43, 0.37]} warna={kulit} kasar={0.6} />
          {/* Pipi tembam menyatu */}
          {[-1, 1].map((s) => (
            <Bola key={s} posisi={[s * 0.24, -0.17, 0.17]} skala={[0.15, 0.12, 0.12]}
              warna={kulit} kasar={0.62} />
          ))}
          {/* Dagu kecil membulat */}
          <Bola posisi={[0, -0.36, 0.13]} skala={[0.13, 0.09, 0.11]} warna={kulit} kasar={0.62} />
          {/* Telinga besar */}
          {[-1, 1].map((s) => (
            <group key={s}>
              <Bola posisi={[s * 0.4, -0.05, 0]} skala={[0.045, 0.085, 0.07]}
                warna={gelapkan(kulit, 0.96)} kasar={0.62} />
              <Bola posisi={[s * 0.43, -0.04, 0.01]} skala={[0.02, 0.05, 0.04]}
                warna={gelapkan(kulit, 0.84)} kasar={0.7} />
            </group>
          ))}
          <Wajah param={param} mataX={0.145} mataY={0.02} mataZ={0.335} mataR={0.082}
            mulutY={-0.21} mulutZ={0.325} mulutR={0.075} alisTebal={0.017}
            warnaKulit={kulit}
            pipiX={0.27} pipiY={-0.13} pipiZ={0.27} pipiR={0.065} />
          {topi === 'caping' ? (
            <group>
              {/* Rambut samping di bawah caping besar */}
              {[-1, 1].map((s) => (
                <Bola key={s} posisi={[s * 0.36, 0.16, 0.02]} skala={[0.07, 0.16, 0.13]}
                  warna={RAMBUT} kasar={0.55} />
              ))}
              <Caping r={0.55} y={0.3} miring={-0.16} />
            </group>
          ) : (
            <group>
              {/* Rambut lebat membulat + poni gelombang */}
              <Bola posisi={[0, 0.22, -0.1]} skala={[0.41, 0.3, 0.37]} warna={RAMBUT} kasar={0.55} />
              {[-0.24, -0.08, 0.09, 0.25].map((x, i) => (
                <Bola key={x} posisi={[x, 0.3 - Math.abs(i - 1.5) * 0.035, 0.26]}
                  skala={[0.115, 0.1, 0.09]} warna={i % 2 ? '#332216' : RAMBUT} kasar={0.55} />
              ))}
              {[-1, 1].map((s) => (
                <Bola key={s} posisi={[s * 0.37, 0.08, 0.03]} skala={[0.075, 0.19, 0.14]}
                  warna={RAMBUT} kasar={0.55} />
              ))}
              <Kapsul dari={[0.02, 0.44, 0.04]} ke={[0.14, 0.52, 0.08]} r={0.04}
                warna={RAMBUT} kasar={0.55} pipih={0.7} />
            </group>
          )}
        </group>
      </group>
    </group>
  );
}

/* ================================================================== */
/* MODEL C — Manusia stylized proporsional ala film animasi            */
/* ================================================================== */

const GEO_KEPALA_C = latheHalus([
  [0.02, -0.17], [0.075, -0.16], [0.115, -0.13], [0.14, -0.085],
  [0.152, -0.03], [0.155, 0.03], [0.148, 0.09], [0.13, 0.135],
  [0.1, 0.165], [0.055, 0.183], [0.02, 0.19],
], 56);
const GEO_TORSO_C = latheHalus([
  [0.03, 0.8], [0.13, 0.81], [0.165, 0.85], [0.172, 0.93],
  [0.16, 1.03], [0.168, 1.12], [0.185, 1.2], [0.175, 1.27],
  [0.135, 1.32], [0.08, 1.35], [0.045, 1.36],
], 56);
const GEO_PINGGUL_C = latheHalus([
  [0.04, 0.7], [0.11, 0.72], [0.15, 0.78], [0.16, 0.86], [0.14, 0.93],
], 48);

export function StylizedFilm(props: KarakterProps) {
  const {
    posisi = [0, 0, 0], rotasiY = 0, skala = 1, warnaBaju = '#2e7d32',
    polaBaju = 'motif', topi = 'rambut', ekspresi = 'senyum', pose = 'berdiri',
    frame = 0, bawaSapu = false, warnaCelana = '#4e342e',
  } = props;
  const p = hitungPose(pose, ekspresi, frame);
  const sapuRotasi = bawaSapu ? aturSapu(p, pose, frame) : ([0.06, 0, 0.1] as Vec3);
  const param = paramWajah(props);
  const skalaVec: Vec3 = typeof skala === 'number' ? [skala, skala, skala] : skala;
  const kulit = topi === 'caping' ? '#b57e52' : '#c78d5c';
  const kain = warnaBaju;
  const celana = gelapkan(warnaCelana, 0.82);
  const bahuY = 1.24; const bahuX = 0.195;
  const lenganAtas = 0.29; const lenganBawah = 0.27;
  const pinggulY = 0.88; const pinggulX = 0.09;
  const paha = 0.43; const betis = 0.41;

  const LenganC = ({ sisi, sudut, genggam, menunjuk, children }: {
    sisi: 1 | -1; sudut: Sudut; genggam: number; menunjuk?: boolean;
    children?: React.ReactNode;
  }) => (
    <group position={[sisi * bahuX, bahuY, 0]} rotation={[sudut.x, 0, sudut.z]}>
      {/* Bahu berisi + lengan baju 3/4 bermanset */}
      <Bola posisi={[0, 0.01, 0]} skala={[0.075, 0.08, 0.075]} warna={kain} kasar={0.9} />
      <Kapsul dari={[0, 0.02, 0]} ke={[0, -0.17, 0]} r={0.06} warna={kain} kasar={0.9} />
      <mesh position={[0, -0.175, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.057, 0.014, 10, 36]} />
        <meshStandardMaterial color={terangkan(kain, 0.28)} roughness={0.9} />
      </mesh>
      <Kapsul dari={[0, -0.14, 0]} ke={[0, -lenganAtas, 0]} r={0.045} warna={kulit} kasar={0.62} />
      <group position={[0, -lenganAtas, 0]} rotation={[sudut.tekuk, 0, 0]}>
        <Bola posisi={[0, 0, 0]} skala={[0.045, 0.045, 0.045]} warna={kulit} kasar={0.62} />
        <Kapsul dari={[0, 0, 0]} ke={[0, -lenganBawah, 0]} r={0.04} warna={kulit} kasar={0.62} />
        <group position={[0, -lenganBawah, 0]}>
          <Tangan sisi={sisi} genggam={genggam} warna={kulit} r={0.046} menunjuk={menunjuk} />
          {children}
        </group>
      </group>
    </group>
  );

  const KakiC = ({ sisi, sudut }: { sisi: 1 | -1; sudut: Sudut }) => (
    <group position={[sisi * pinggulX, pinggulY, 0]} rotation={[sudut.x, 0, sudut.z]}>
      <Kapsul dari={[0, 0.03, 0]} ke={[0, -paha, 0]} r={0.072} warna={celana} kasar={0.94} />
      <group position={[0, -paha, 0]} rotation={[sudut.tekuk, 0, 0]}>
        <Bola posisi={[0, 0, 0]} skala={[0.058, 0.058, 0.058]} warna={celana} kasar={0.94} />
        <Kapsul dari={[0, 0, 0]} ke={[0, -0.17, 0]} r={0.06} warna={celana} kasar={0.94} />
        <mesh position={[0, -0.175, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.058, 0.012, 10, 36]} />
          <meshStandardMaterial color={terangkan(celana, 0.22)} roughness={0.94} />
        </mesh>
        <Kapsul dari={[0, -0.15, 0]} ke={[0, -betis, 0]} r={0.04} warna={kulit} kasar={0.62} />
        <group position={[0, -betis, 0.015]}>
          <Bola posisi={[0, -0.018, 0.05]} skala={[0.055, 0.036, 0.125]}
            warna={topi === 'caping' ? '#46545c' : '#4e342e'} kasar={0.85} />
          <Bola posisi={[0, 0.014, -0.005]} skala={[0.052, 0.042, 0.08]}
            warna={topi === 'caping' ? kulit : '#6d4c41'} kasar={0.8} />
          {topi !== 'caping' && [0.06, 0.025].map((z) => (
            <Kapsul key={z} dari={[-0.032, 0.04, z]} ke={[0.032, 0.045, z + 0.02]}
              r={0.005} warna={KREM} kasar={0.9} />
          ))}
        </group>
      </group>
    </group>
  );

  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skalaVec}>
      <group position={[0, p.badanY, 0]} rotation={[p.badanRotX, 0, 0]}>
        <KakiC sisi={1} sudut={p.kakiKiri} />
        <KakiC sisi={-1} sudut={p.kakiKanan} />
        <mesh geometry={GEO_PINGGUL_C} scale={[1, 1, 0.74]} castShadow>
          <meshStandardMaterial color={celana} roughness={0.94} />
        </mesh>
        {/* Ikat pinggang + gesper */}
        <mesh position={[0, 0.905, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.74, 1]}>
          <torusGeometry args={[0.158, 0.017, 10, 48]} />
          <meshStandardMaterial color={gelapkan(celana, 0.7)} roughness={0.94} />
        </mesh>
        <Bola posisi={[0, 0.905, 0.12]} skala={[0.026, 0.018, 0.01]} warna="#c9a45e" kasar={0.45} />
        {/* Torso kemeja: dada bidang, pinggang ramping */}
        <mesh geometry={GEO_TORSO_C} scale={[1, 1, 0.72]} castShadow>
          <meshStandardMaterial color={kain} roughness={0.9} />
        </mesh>
        {polaBaju === 'garis' && [0.94, 1.03, 1.12, 1.21].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.72, 1]}>
            <torusGeometry args={[0.172, 0.01, 10, 52]} />
            <meshStandardMaterial color={KREM} roughness={0.92} transparent opacity={0.88} />
          </mesh>
        ))}
        {polaBaju === 'motif' && [0.97, 1.08, 1.19].map((y, i) =>
          [-0.7, -0.35, 0.35, 0.7].map((a) => {
            const aa = a + (i % 2 ? 0.17 : 0);
            return (
              <Bola key={`${y}-${a}`}
                posisi={[Math.sin(aa) * 0.17, y, Math.cos(aa) * 0.17 * 0.72]}
                skala={[0.015, 0.026, 0.008]} warna={KREM} kasar={0.92}
                rotasi={[0, aa, 0]} tembus={0.75} />
            );
          }))}
        {/* Kerah V + plaket + kancing + saku */}
        <mesh position={[0, 1.325, 0]} rotation={[Math.PI / 2 - 0.22, 0, 0]} scale={[1, 0.8, 1]}>
          <torusGeometry args={[0.062, 0.014, 10, 40]} />
          <meshStandardMaterial color={terangkan(kain, 0.28)} roughness={0.9} />
        </mesh>
        <Bola posisi={[0, 1.3, 0.062]} skala={[0.032, 0.045, 0.024]} warna={kulit} kasar={0.62} />
        {[-1, 1].map((s) => (
          <Kapsul key={s} dari={[s * 0.052, 1.33, 0.06]} ke={[0, 1.23, 0.115]}
            r={0.012} warna={terangkan(kain, 0.28)} kasar={0.9} pipih={0.6} />
        ))}
        <Kapsul dari={[0, 1.22, 0.122]} ke={[0, 0.93, 0.128]} r={0.019}
          warna={gelapkan(kain, 0.72)} kasar={0.9} pipih={0.45} />
        {[1.14, 1.05, 0.96].map((y) => (
          <Bola key={y} posisi={[0, y, 0.135]} skala={[0.014, 0.014, 0.008]} warna={KREM} kasar={0.5} />
        ))}
        <Bola posisi={[0.092, 1.13, 0.1]} skala={[0.042, 0.048, 0.011]}
          warna={gelapkan(kain, 0.72)} kasar={0.9} rotasi={[0, 0.55, 0]} />
        {/* Leher */}
        <Kapsul dari={[0, 1.28, 0.005]} ke={[0, 1.42, 0.005]} r={0.05} warna={gelapkan(kulit, 0.94)} kasar={0.62} />

        <LenganC sisi={1} sudut={p.lenganKiri} genggam={p.genggamKiri}
          menunjuk={pose === 'menunjuk' && bawaSapu} />
        <LenganC sisi={-1} sudut={p.lenganKanan} genggam={p.genggamKanan}
          menunjuk={pose === 'menunjuk' && !bawaSapu}>
          {bawaSapu && (
            <group position={[0, -0.05, 0.015]} rotation={sapuRotasi}>
              <Sapu />
            </group>
          )}
        </LenganC>

        {/* Kepala proporsional: pusat 1,51, tinggi 0,36 → puncak 1,70 */}
        <group position={[0, 1.51, 0]} rotation={[p.kepalaRotX, 0, p.kepalaRotZ]}>
          <mesh geometry={GEO_KEPALA_C} scale={[1, 1, 0.9]} castShadow>
            <meshStandardMaterial color={kulit} roughness={0.6} />
          </mesh>
          {/* Rahang + dagu lembut */}
          <Bola posisi={[0, -0.145, 0.055]} skala={[0.062, 0.045, 0.055]} warna={kulit} kasar={0.62} />
          {[-1, 1].map((s) => (
            <group key={s}>
              <Bola posisi={[s * 0.15, -0.01, -0.005]} skala={[0.022, 0.042, 0.034]}
                warna={gelapkan(kulit, 0.96)} kasar={0.62} />
              <Bola posisi={[s * 0.163, -0.008, 0]} skala={[0.01, 0.024, 0.02]}
                warna={gelapkan(kulit, 0.84)} kasar={0.7} />
            </group>
          ))}
          <Wajah param={param} mataX={0.058} mataY={0.025} mataZ={0.128} mataR={0.033}
            mulutY={-0.105} mulutZ={0.12} mulutR={0.042} alisTebal={0.0095}
            warnaKulit={kulit}
            pipiX={0.095} pipiY={-0.055} pipiZ={0.105} pipiR={0.028} />
          {topi === 'caping' ? (
            <group>
              <Bola posisi={[0, 0.1, -0.05]} skala={[0.155, 0.11, 0.14]} warna={RAMBUT} kasar={0.55} />
              <Caping r={0.34} y={0.13} miring={-0.2} />
            </group>
          ) : (
            <group>
              {/* Rambut disisir menyamping ala film animasi */}
              <Bola posisi={[0, 0.11, -0.045]} skala={[0.16, 0.115, 0.145]} warna={RAMBUT} kasar={0.55} />
              <Bola posisi={[-0.07, 0.155, 0.07]} skala={[0.1, 0.055, 0.08]} warna={RAMBUT}
                kasar={0.55} rotasi={[0.25, 0.35, 0.3]} />
              <Bola posisi={[0.06, 0.17, 0.065]} skala={[0.095, 0.05, 0.075]} warna="#332216"
                kasar={0.55} rotasi={[0.25, -0.3, -0.18]} />
              {[-1, 1].map((s) => (
                <Bola key={s} posisi={[s * 0.145, 0.045, 0.03]} skala={[0.028, 0.06, 0.045]}
                  warna={RAMBUT} kasar={0.55} rotasi={[0, s * 0.3, s * 0.06]} />
              ))}
            </group>
          )}
        </group>
      </group>
    </group>
  );
}

/* ================================================================== */
/* MODEL D/E/F — arah baru setelah A/B/C ditolak Matt                  */
/* D. GameMobile  : kartun game mobile, kepala kotak membulat          */
/* E. ClayPetani  : claymation/plastisin matte organik                */
/* F. KucingPetani: maskot kucing antropomorfik berpakaian petani      */
/* ================================================================== */

function KotakBulat({ posisi, ukuran, radius, warna, kasar = 0.55, rotasi }: {
  posisi: Vec3; ukuran: Vec3; radius: number; warna: string; kasar?: number; rotasi?: Vec3;
}) {
  const geo = React.useMemo(
    () => new RoundedBoxGeometry(ukuran[0], ukuran[1], ukuran[2], 5, radius),
    [ukuran, radius]);
  return (
    <mesh geometry={geo} position={posisi} rotation={rotasi} castShadow>
      <meshStandardMaterial color={warna} roughness={kasar} />
    </mesh>
  );
}

interface RangkaParam {
  bahuY: number; bahuX: number; lenganAtas: number; lenganBawah: number;
  rLengan: number; pinggulY: number; pinggulX: number; paha: number;
  betis: number; rKaki: number; kasar: number; sepatu: number;
}

/** Lengan+kaki bersama untuk D/E/F; torso & kepala digambar tiap model. */
function Anggota({ p, param, kain, celana, kulit, topi, pose, bawaSapu, sapuRotasi, sapuSkala = 1 }: {
  p: PoseHasil; param: RangkaParam; kain: string; celana: string; kulit: string;
  topi: string; pose: Pose; bawaSapu: boolean; sapuRotasi: Vec3; sapuSkala?: number;
}) {
  const Lengan = ({ sisi, sudut, genggam, menunjuk, children }: {
    sisi: 1 | -1; sudut: Sudut; genggam: number; menunjuk?: boolean;
    children?: React.ReactNode;
  }) => (
    <group position={[sisi * param.bahuX, param.bahuY, 0]} rotation={[sudut.x, 0, sudut.z]}>
      <Bola posisi={[0, 0, 0]} skala={[param.rLengan * 1.25, param.rLengan * 1.25, param.rLengan * 1.25]}
        warna={kain} kasar={param.kasar} />
      <Kapsul dari={[0, 0.01, 0]} ke={[0, -param.lenganAtas * 0.55, 0]}
        r={param.rLengan * 1.12} warna={kain} kasar={param.kasar} />
      <Kapsul dari={[0, -param.lenganAtas * 0.4, 0]} ke={[0, -param.lenganAtas, 0]}
        r={param.rLengan * 0.82} warna={kulit} kasar={param.kasar} />
      <group position={[0, -param.lenganAtas, 0]} rotation={[sudut.tekuk, 0, 0]}>
        <Bola posisi={[0, 0, 0]} skala={[param.rLengan * 0.85, param.rLengan * 0.85, param.rLengan * 0.85]}
          warna={kulit} kasar={param.kasar} />
        <Kapsul dari={[0, 0, 0]} ke={[0, -param.lenganBawah, 0]}
          r={param.rLengan * 0.78} warna={kulit} kasar={param.kasar} />
        <group position={[0, -param.lenganBawah, 0]}>
          <Tangan sisi={sisi} genggam={genggam} warna={kulit}
            r={param.rLengan * 0.95} menunjuk={menunjuk} />
          {children}
        </group>
      </group>
    </group>
  );
  const Kaki = ({ sisi, sudut }: { sisi: 1 | -1; sudut: Sudut }) => (
    <group position={[sisi * param.pinggulX, param.pinggulY, 0]} rotation={[sudut.x, 0, sudut.z]}>
      <Kapsul dari={[0, 0.02, 0]} ke={[0, -param.paha, 0]} r={param.rKaki}
        warna={celana} kasar={param.kasar} />
      <group position={[0, -param.paha, 0]} rotation={[sudut.tekuk, 0, 0]}>
        <Bola posisi={[0, 0, 0]} skala={[param.rKaki * 0.9, param.rKaki * 0.9, param.rKaki * 0.9]}
          warna={celana} kasar={param.kasar} />
        <Kapsul dari={[0, 0, 0]} ke={[0, -param.betis, 0]} r={param.rKaki * 0.82}
          warna={celana} kasar={param.kasar} />
        <group position={[0, -param.betis, 0.015]}>
          <Bola posisi={[0, -0.02, 0.05]}
            skala={[0.06 * param.sepatu, 0.04 * param.sepatu, 0.13 * param.sepatu]}
            warna={topi === 'caping' ? '#37474f' : '#4e342e'} kasar={param.kasar} />
          <Bola posisi={[0, 0.015, -0.01]}
            skala={[0.055 * param.sepatu, 0.045 * param.sepatu, 0.08 * param.sepatu]}
            warna={topi === 'caping' ? kulit : '#795548'} kasar={param.kasar} />
        </group>
      </group>
    </group>
  );
  return (
    <>
      <Kaki sisi={1} sudut={p.kakiKiri} />
      <Kaki sisi={-1} sudut={p.kakiKanan} />
      <Lengan sisi={1} sudut={p.lenganKiri} genggam={p.genggamKiri}
        menunjuk={pose === 'menunjuk' && bawaSapu} />
      <Lengan sisi={-1} sudut={p.lenganKanan} genggam={p.genggamKanan}
        menunjuk={pose === 'menunjuk' && !bawaSapu}>
        {bawaSapu && (
          <group position={[0, -0.05, 0.015]} rotation={sapuRotasi}>
            <Sapu skala={sapuSkala} />
          </group>
        )}
      </Lengan>
    </>
  );
}

function polaBajuRender(pola: string, kain: string, yList: number[], r: number, pipih: number) {
  if (pola === 'garis') return yList.map((y) => (
    <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, pipih, 1]}>
      <torusGeometry args={[r, 0.011, 10, 48]} />
      <meshStandardMaterial color={KREM} roughness={0.9} transparent opacity={0.9} />
    </mesh>
  ));
  return yList.map((y, i) => [-0.65, 0, 0.65].map((a) => {
    const aa = a + (i % 2 ? 0.3 : 0);
    return (
      <Bola key={`${y}-${a}`} posisi={[Math.sin(aa) * r, y, Math.cos(aa) * r * pipih]}
        skala={[0.017, 0.028, 0.009]} warna={KREM} kasar={0.9} rotasi={[0, aa, 0]} tembus={0.8} />
    );
  }));
}

/* ---------------- D. Game mobile ---------------- */
export function GameMobile(props: KarakterProps) {
  const { posisi = [0,0,0], rotasiY = 0, skala = 1, warnaBaju = '#2e7d32',
    polaBaju = 'motif', topi = 'rambut', ekspresi = 'senyum', pose = 'berdiri',
    frame = 0, bawaSapu = false, warnaCelana = '#37474f' } = props;
  const p = hitungPose(pose, ekspresi, frame);
  if (pose === 'jongkok') p.badanY *= 0.7;
  const sapuRotasi = bawaSapu ? aturSapu(p, pose, frame) : ([0.06,0,0.1] as Vec3);
  const param = paramWajah(props);
  const skalaVec: Vec3 = typeof skala === 'number' ? [skala,skala,skala] : skala;
  const kulit = topi === 'caping' ? '#e0a878' : '#eab086';
  const kain = terangkan(warnaBaju, 0.12);
  const celana = gelapkan(warnaCelana, 0.9);
  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skalaVec}>
      <group position={[0, p.badanY, 0]} rotation={[p.badanRotX, 0, 0]}>
        <Anggota p={p} kain={kain} celana={celana} kulit={kulit} topi={topi}
          pose={pose} bawaSapu={bawaSapu} sapuRotasi={sapuRotasi}
          param={{ bahuY: 0.98, bahuX: 0.24, lenganAtas: 0.24, lenganBawah: 0.22,
            rLengan: 0.058, pinggulY: 0.58, pinggulX: 0.11, paha: 0.28, betis: 0.26,
            rKaki: 0.075, kasar: 0.45, sepatu: 1.25 }} />
        {/* Torso gemuk kotak membulat ala game mobile */}
        <KotakBulat posisi={[0, 0.8, 0]} ukuran={[0.46, 0.52, 0.34]} radius={0.13}
          warna={kain} kasar={0.5} />
        <KotakBulat posisi={[0, 0.56, 0]} ukuran={[0.42, 0.2, 0.32]} radius={0.09}
          warna={celana} kasar={0.6} />
        {polaBajuRender(polaBaju, kain, [0.68, 0.8, 0.92], 0.235, 0.74)}
        <KotakBulat posisi={[0, 0.8, 0.175]} ukuran={[0.16, 0.3, 0.02]} radius={0.008}
          warna={terangkan(kain, 0.3)} kasar={0.5} />
        {[0.9, 0.8, 0.7].map((y) => (
          <Bola key={y} posisi={[0, y, 0.19]} skala={[0.016,0.016,0.01]} warna={KREM} kasar={0.4} />
        ))}
        {/* Kepala kotak membulat: pusat 1,38 tinggi 0,64 → puncak 1,70 */}
        <group position={[0, 1.38, 0]} rotation={[p.kepalaRotX, 0, p.kepalaRotZ]}>
          <KotakBulat posisi={[0,0,0]} ukuran={[0.56, 0.64, 0.5]} radius={0.16}
            warna={kulit} kasar={0.45} />
          {[-1,1].map((s) => (
            <Bola key={s} posisi={[s*0.275, -0.05, 0.01]} skala={[0.022,0.055,0.045]}
              warna={gelapkan(kulit,0.97)} kasar={0.5} />
          ))}
          <Wajah param={param} mataX={0.13} mataY={0.05} mataZ={0.245} mataR={0.068}
            mulutY={-0.16} mulutZ={0.245} mulutR={0.07} alisTebal={0.018}
            warnaKulit={kulit} pipiX={0.2} pipiY={-0.09} pipiZ={0.24} pipiR={0.05} />
          {topi === 'caping' ? <Caping r={0.46} y={0.26} miring={-0.16} /> : (
            <group>
              {/* Rambut jambul terpisah, bukan blok helm: mahkota tipis
                  mengikuti kepala + jambul-jambul miring beda arah */}
              <KotakBulat posisi={[0, 0.27, -0.07]} ukuran={[0.56, 0.2, 0.48]} radius={0.1}
                warna={RAMBUT} kasar={0.55} />
              {[[-0.19,0.3,0.1,0.22,0.35],[-0.05,0.34,0.14,0.24,0.12],
                [0.1,0.33,0.13,0.22,-0.15],[0.21,0.28,0.08,0.18,-0.4]].map(([x,y,z,w,rz],i) => (
                <KotakBulat key={i} posisi={[x,y,z]} ukuran={[w,0.13,0.2]} radius={0.055}
                  warna={i%2?'#332216':RAMBUT} kasar={0.55} rotasi={[0.35,0,rz]} />
              ))}
              {/* Tanpa cambang: terbaca kotak hitam di tampang samping */}
            </group>
          )}
        </group>
      </group>
    </group>
  );
}

/* ---------------- E. Claymation / plastisin ---------------- */
const GEO_TORSO_E = latheHalus([
  [0.03,0.42],[0.17,0.44],[0.235,0.52],[0.255,0.64],[0.23,0.78],
  [0.2,0.9],[0.15,0.99],[0.07,1.03],
], 40);
export function ClayPetani(props: KarakterProps) {
  const { posisi = [0,0,0], rotasiY = 0, skala = 1, warnaBaju = '#2e7d32',
    polaBaju = 'motif', topi = 'rambut', ekspresi = 'senyum', pose = 'berdiri',
    frame = 0, bawaSapu = false, warnaCelana = '#6d4c41' } = props;
  const p = hitungPose(pose, ekspresi, frame);
  if (pose === 'jongkok') p.badanY *= 0.65;
  const sapuRotasi = bawaSapu ? aturSapu(p, pose, frame) : ([0.06,0,0.1] as Vec3);
  const param = paramWajah(props);
  const skalaVec: Vec3 = typeof skala === 'number' ? [skala,skala,skala] : skala;
  const kulit = topi === 'caping' ? '#d99a68' : '#e2a876';
  const kain = warnaBaju;
  const celana = gelapkan(warnaCelana, 0.88);
  const MATTE = 0.98;
  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skalaVec}>
      <group position={[0, p.badanY, 0]} rotation={[p.badanRotX, 0, 0.01]}>
        <Anggota p={p} kain={kain} celana={celana} kulit={kulit} topi={topi}
          pose={pose} bawaSapu={bawaSapu} sapuRotasi={sapuRotasi} sapuSkala={0.95}
          param={{ bahuY: 0.92, bahuX: 0.22, lenganAtas: 0.24, lenganBawah: 0.22,
            rLengan: 0.055, pinggulY: 0.5, pinggulX: 0.11, paha: 0.25, betis: 0.21,
            rKaki: 0.072, kasar: MATTE, sepatu: 1.1 }} />
        {/* Badan buah pir plastisin, sedikit asimetris */}
        <mesh geometry={GEO_TORSO_E} scale={[1,1,0.82]} rotation={[0,0,0.015]} castShadow>
          <meshStandardMaterial color={kain} roughness={MATTE} />
        </mesh>
        <Bola posisi={[0.05,0.58,0.1]} skala={[0.19,0.17,0.13]} warna={kain} kasar={MATTE} />
        {polaBajuRender(polaBaju, kain, [0.62,0.74,0.86], 0.245, 0.82)}
        {/* Bekas sidik jari halus: cincin konsentris tipis di perut */}
        {[0.045,0.075,0.105].map((r) => (
          <mesh key={r} position={[-0.1,0.66,0.185]} scale={[1,0.8,1]}>
            <torusGeometry args={[r,0.004,8,40]} />
            <meshStandardMaterial color={gelapkan(kain,0.86)} roughness={1} transparent opacity={0.55} />
          </mesh>
        ))}
        {/* Kepala tetes air plastisin: pusat 1,34, puncak ~1,70 */}
        <group position={[0,1.34,0]} rotation={[p.kepalaRotX,0,p.kepalaRotZ+0.015]}>
          <Bola posisi={[0,0.02,0]} skala={[0.27,0.32,0.25]} warna={kulit} kasar={MATTE} />
          <Bola posisi={[0.02,-0.2,0.08]} skala={[0.17,0.14,0.15]} warna={kulit} kasar={MATTE} />
          {[-1,1].map((s) => (
            <Bola key={s} posisi={[s*0.27,-0.03,0]} skala={[0.035,0.065,0.055]}
              warna={gelapkan(kulit,0.95)} kasar={MATTE} />
          ))}
          {/* Mata manik plastisin menonjol */}
          {[-1,1].map((s) => (
            <group key={s} position={[s*0.105,0.06,0.225]}>
              <Bola posisi={[0,0,0]} skala={[0.052,0.058*Math.max(0.08,param.mataBuka),0.04]}
                warna="#fdf6e8" kasar={0.7} />
              <Bola posisi={[0,0.005,0.032]} skala={[0.024,0.028*Math.max(0.08,param.mataBuka),0.016]}
                warna="#1c120a" kasar={0.5} />
            </group>
          ))}
          {[-1,1].map((s) => (
            <Kapsul key={s}
              dari={[s*0.05,0.17+param.alisY-param.alisMiring*0.04,0.235]}
              ke={[s*0.17,0.185+param.alisY+param.alisMiring*0.02,0.2]}
              r={0.016} warna={RAMBUT} kasar={MATTE} pipih={0.6} />
          ))}
          <Bola posisi={[0.01,-0.05,0.26]} skala={[0.045,0.06,0.05]}
            warna={gelapkan(kulit,0.93)} kasar={MATTE} />
          {/* Mulut plastisin */}
          <mesh position={[0,-0.17,0.225]}
            rotation={[0,0,param.mulutLengkung>=0?Math.PI:0]}
            scale={[1,0.4+Math.abs(param.mulutLengkung)*0.5+param.mulutBuka*0.35,1]}>
            <torusGeometry args={[0.065*param.mulutLebar,0.014,10,36,Math.PI]} />
            <meshStandardMaterial color="#8a4638" roughness={MATTE} />
          </mesh>
          {param.pipi>0.03 && [-1,1].map((s) => (
            <Bola key={s} posisi={[s*0.18,-0.1,0.2]} skala={[0.055,0.04,0.02]}
              warna="#cf7a58" kasar={MATTE} tembus={param.pipi*0.35} />
          ))}
          {topi === 'caping' ? <Caping r={0.44} y={0.24} miring={-0.15} /> : (
            <group>
              {/* Rambut gumpalan plastisin */}
              {[[-0.16,0.24,-0.05,0.13],[-0.05,0.31,0.02,0.14],[0.08,0.3,0.0,0.135],
                [0.18,0.22,-0.04,0.12],[0,0.26,-0.14,0.15],[-0.1,0.2,0.16,0.1],
                [0.12,0.22,0.15,0.095]].map(([x,y,z,r],i) => (
                <Bola key={i} posisi={[x,y,z]} skala={[r,r*0.82,r]} 
                  warna={i%2?'#332216':RAMBUT} kasar={MATTE} />
              ))}
            </group>
          )}
        </group>
      </group>
    </group>
  );
}

/* ---------------- F. Maskot kucing petani ---------------- */
const GEO_TORSO_F = latheHalus([
  [0.03,0.52],[0.14,0.53],[0.19,0.58],[0.205,0.7],[0.19,0.82],
  [0.195,0.92],[0.17,1.0],[0.11,1.05],[0.05,1.06],
], 48);
export function KucingPetani(props: KarakterProps) {
  const { posisi = [0,0,0], rotasiY = 0, skala = 1, warnaBaju = '#2e7d32',
    polaBaju = 'motif', topi = 'rambut', ekspresi = 'senyum', pose = 'berdiri',
    frame = 0, bawaSapu = false, warnaCelana = '#4e342e' } = props;
  const p = hitungPose(pose, ekspresi, frame);
  if (pose === 'jongkok') p.badanY *= 0.7;
  const sapuRotasi = bawaSapu ? aturSapu(p, pose, frame) : ([0.06,0,0.1] as Vec3);
  const param = paramWajah(props);
  const skalaVec: Vec3 = typeof skala === 'number' ? [skala,skala,skala] : skala;
  const bulu = topi === 'caping' ? '#9aa3ab' : '#e8913a';
  const buluGelap = topi === 'caping' ? '#6e777f' : '#c46a1e';
  const kremBulu = '#f7ead2';
  const kain = warnaBaju;
  const celana = gelapkan(warnaCelana, 0.85);
  const t = frame / FPS;
  return (
    <group position={posisi} rotation={[0, rotasiY, 0]} scale={skalaVec}>
      <group position={[0, p.badanY, 0]} rotation={[p.badanRotX, 0, 0]}>
        <Anggota p={p} kain={kain} celana={celana} kulit={bulu} topi={topi}
          pose={pose} bawaSapu={bawaSapu} sapuRotasi={sapuRotasi}
          param={{ bahuY: 0.96, bahuX: 0.2, lenganAtas: 0.25, lenganBawah: 0.23,
            rLengan: 0.052, pinggulY: 0.58, pinggulX: 0.1, paha: 0.29, betis: 0.25,
            rKaki: 0.068, kasar: 0.85, sepatu: 1.05 }} />
        {/* Ekor melengkung bergaris, berayun */}
        {[0,1,2,3,4,5].map((i) => {
          const a = i / 5;
          return (
            <Bola key={i}
              posisi={[0.16 + Math.sin(a*2.2 + Math.sin(t*2.1)*0.25)*0.16,
                0.62 + a*0.42, -0.16 - Math.cos(a*1.4)*0.1]}
              skala={[0.045-a*0.012,0.05-a*0.012,0.045-a*0.012]}
              warna={i%2?buluGelap:bulu} kasar={0.9} />
          );
        })}
        <mesh geometry={GEO_TORSO_F} scale={[1,1,0.78]} castShadow>
          <meshStandardMaterial color={kain} roughness={0.9} />
        </mesh>
        {polaBajuRender(polaBaju, kain, [0.66,0.78,0.9], 0.2, 0.78)}
        {/* Dada krem + kerah */}
        <Bola posisi={[0,0.88,0.115]} skala={[0.09,0.13,0.05]} warna={kremBulu} kasar={0.9} />
        <mesh position={[0,1.03,0]} rotation={[Math.PI/2-0.2,0,0]} scale={[1,0.8,1]}>
          <torusGeometry args={[0.07,0.016,10,36]} />
          <meshStandardMaterial color={terangkan(kain,0.3)} roughness={0.9} />
        </mesh>
        {/* Kepala kucing: pusat 1,32, telinga sampai ~1,70 */}
        <group position={[0,1.32,0]} rotation={[p.kepalaRotX,0,p.kepalaRotZ]}>
          <Bola posisi={[0,0,0]} skala={[0.3,0.27,0.26]} warna={bulu} kasar={0.85} />
          {/* Pipi + moncong krem */}
          {[-1,1].map((s) => (
            <Bola key={s} posisi={[s*0.16,-0.12,0.13]} skala={[0.13,0.1,0.1]}
              warna={bulu} kasar={0.85} />
          ))}
          <Bola posisi={[0,-0.13,0.19]} skala={[0.14,0.095,0.1]} warna={kremBulu} kasar={0.88} />
          {/* Garis tabby dahi */}
          {[-0.09,0,0.09].map((x) => (
            <Kapsul key={x} dari={[x,0.24,0.14]} ke={[x*1.15,0.13,0.22]}
              r={0.014} warna={buluGelap} kasar={0.9} pipih={0.5} />
          ))}
          {/* Telinga segitiga membulat */}
          {[-1,1].map((s) => (
            <group key={s} position={[s*0.19,0.24,-0.02]} rotation={[0,0,s*-0.28]}>
              <mesh scale={[1,1,0.55]} castShadow>
                <coneGeometry args={[0.105,0.26,24]} />
                <meshStandardMaterial color={bulu} roughness={0.85} />
              </mesh>
              <mesh position={[0,-0.02,0.035]} scale={[1,1,0.4]}>
                <coneGeometry args={[0.06,0.16,20]} />
                <meshStandardMaterial color="#e8a0a8" roughness={0.8} />
              </mesh>
            </group>
          ))}
          {/* Mata kucing besar */}
          {[-1,1].map((s) => (
            <group key={s} position={[s*0.12,0.05,0.225]} rotation={[0,s*0.2,0]}>
              <group scale={[1,Math.max(0.08,param.mataBuka),1]}>
                <Bola posisi={[0,0,0]} skala={[0.055,0.07,0.035]} warna="#fdf8ee" kasar={0.3} />
                <Bola posisi={[0,0,0.024]} skala={[0.04,0.055,0.02]}
                  warna={topi==='caping'?'#3f7d5a':'#7a4a12'} kasar={0.25} />
                <Bola posisi={[0,0,0.04]} skala={[0.012,0.042,0.01]} warna="#140c06" kasar={0.2} />
                <mesh geometry={GEO_BOLA} position={[0.018,0.025,0.048]}
                  scale={[0.011,0.011,0.006]}>
                  <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.5} />
                </mesh>
              </group>
              <Kapsul dari={[-s*0.05,0.11+param.alisY-param.alisMiring*0.05,0.01]}
                ke={[s*0.06,0.13+param.alisY+param.alisMiring*0.02,-0.01]}
                r={0.013} warna={buluGelap} kasar={0.9} pipih={0.55} />
            </group>
          ))}
          {/* Hidung + mulut kucing */}
          <Bola posisi={[0,-0.07,0.285]} skala={[0.032,0.02,0.018]} warna="#d96a78" kasar={0.6} />
          {[-1,1].map((s) => (
            <mesh key={s} position={[s*0.035,-0.115-param.mulutBuka*0.02,0.27]}
              rotation={[0,s*0.25,Math.PI + s*0.35]} scale={[1,0.55+param.mulutBuka*0.4,1]}>
              <torusGeometry args={[0.038*param.mulutLebar,0.007,8,28,Math.PI]} />
              <meshStandardMaterial color="#8a4638" roughness={0.7} />
            </mesh>
          ))}
          {/* Kumis */}
          {[-1,1].map((s) => [0,1,2].map((i) => (
            <Kapsul key={`${s}-${i}`}
              dari={[s*0.07,-0.08-i*0.025,0.26]}
              ke={[s*0.3,-0.05-i*0.045,0.2]}
              r={0.0035} warna="#ffffff" kasar={0.6} />
          )))}
          {topi === 'caping' && <Caping r={0.42} y={0.2} miring={-0.18} />}
        </group>
      </group>
    </group>
  );
}
