/**
 * lighting.tsx — Cahaya siang tropis cerah (gaya Asal Mula, versi original).
 *
 * Referensi gaya: pagi menjelang siang di desa Indonesia — langit biru,
 * awan putih (awan + warna langit disediakan environment.tsx lewat prop
 * `sky`, default true), warna jenuh tapi natural, bayangan lembut pendek.
 *
 * Pemakaian di komposisi (di dalam <ThreeCanvas> dari @remotion/three):
 *
 *   <ThreeCanvas
 *     width={RENDER.width}
 *     height={RENDER.height}
 *     shadows
 *     gl={{ toneMapping: TONE_MAPPING.mapping, toneMappingExposure: TONE_MAPPING.exposure }}
 *   >
 *     <Lighting />
 *     <Environment time={frame / RENDER.fps} />
 *     ...
 *   </ThreeCanvas>
 *
 * <Lighting /> juga memasang tone mapping + shadow map sendiri lewat
 * useThree, jadi tetap benar walau prop `shadows`/`gl` di canvas lupa
 * dipasang. Jangan pasang langit dua kali: biarkan environment `sky`
 * (default) ATAU <Lighting sky /> dengan environment sky={false}.
 *
 * CATATAN TONE MAPPING
 * - NeutralToneMapping (Khronos, three >= r162; proyek ini three 0.169):
 *   menjaga saturasi hijau sawah / biru langit jauh lebih baik daripada
 *   ACESFilmic yang cenderung memudarkan warna jenuh. Ini pilihan utama
 *   untuk gaya "jenuh tapi natural".
 * - Exposure 1.08. Rentang aman QC still: 0.95 (kalau hijau/biru terlihat
 *   pucat keputihan) s.d. 1.18 (kalau terasa mendung). Ubah exposure dulu,
 *   bukan intensitas lampu, supaya rasio cahaya/bayangan tidak berubah.
 * - outputColorSpace dibiarkan default three (SRGBColorSpace). Warna
 *   material ditulis sebagai hex sRGB biasa; jangan konversi manual.
 * - Intensitas lampu memakai skala three modern (useLegacyLights mati
 *   sejak r155): directional ~2,4 + hemisphere ~0,75 + ambient ~0,18.
 *   Angka lama ala three < r155 (directional 1, ambient 0,5) akan terlihat
 *   gelap di versi ini.
 */

import React, { useLayoutEffect } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import type { ThreeElements } from '@react-three/fiber';

// Sama seperti environment.tsx: @types/react 19 membaca JSX dari React.JSX,
// sedangkan @react-three/fiber 8 mendaftarkan elemen ke namespace JSX global
// lama. Daftarkan ulang agar modul ini type-check mandiri.
declare global {
  namespace React {
    namespace JSX {
      // eslint-disable-next-line @typescript-eslint/no-empty-object-type
      interface IntrinsicElements extends ThreeElements {}
    }
  }
}

/** Ukuran & mode render final. `gl: 'swangle'` = flag CLI Remotion
 *  `--gl=swangle` (software ANGLE; `--gl=angle` gagal membuat konteks
 *  WebGL di VM ini). Detail perintah: docs/render.md. */
export const RENDER = {
  width: 720,
  height: 1280,
  fps: 30,
  gl: 'swangle',
} as const;

/** Tone mapping yang dipakai <Lighting />; ekspor agar komposisi bisa
 *  memasangnya juga lewat prop `gl` di <ThreeCanvas>. */
export const TONE_MAPPING = {
  mapping: THREE.NeutralToneMapping,
  exposure: 1.08,
} as const;

/**
 * Matahari pagi dari timur-atas. Sumbu set environment: +x = timur,
 * +z = selatan (menghadap kamera aerial), y = atas. Posisi [17, 21, 6]
 * = elevasi ±49°, sedikit di selatan garis timur: bayangan jatuh pendek
 * ke barat-barat laut, terbaca jelas dari kamera aerial selatan tanpa
 * menutupi petak sawah. Target default (0,0,0) = tengah sawah.
 */
export const SUN_POSITION: readonly [number, number, number] = [17, 21, 6];

/** Posisi matahari per varian (target 0,0,0). Sore: barat rendah (-x),
 *  elevasi ±17°, bayangan panjang ke timur. Pagi: timur rendah. */
export const SUN_POSITIONS: Record<VarianCahaya, readonly [number, number, number]> = {
  siang: SUN_POSITION,
  pagi: [24, 10, 7],
  sore: [-23, 7.5, 9],
};

const PRESET: Record<VarianCahaya, {
  sun: string; sunInt: number; hemiLangit: string; hemiTanah: string;
  hemiInt: number; ambient: string; ambientInt: number; exposure: number; sky: string;
}> = {
  siang: {
    sun: '#fff1d6', sunInt: 2.4, hemiLangit: '#bfe0f2', hemiTanah: '#7d9455',
    hemiInt: 0.72, ambient: '#eaf4ff', ambientInt: 0.16, exposure: TONE_MAPPING.exposure, sky: '#79c7ee',
  },
  pagi: {
    sun: '#ffe3b8', sunInt: 2.25, hemiLangit: '#c4dde8', hemiTanah: '#7d8c52',
    hemiInt: 0.62, ambient: '#f2ead8', ambientInt: 0.14, exposure: 1.05, sky: '#a8c8d8',
  },
  sore: {
    sun: '#ffb066', sunInt: 2.5, hemiLangit: '#e8b98a', hemiTanah: '#6b6a4a',
    hemiInt: 0.52, ambient: '#ffd9b0', ambientInt: 0.13, exposure: 1.02, sky: '#e8b98a',
  },
};

export type VarianCahaya = 'siang' | 'pagi' | 'sore';

export interface LightingProps {
  /** Pengali semua intensitas lampu untuk QC still (default 1).
   *  Naik/turunkan 0,9–1,1 saja; di luar itu ubah exposure. */
  intensity?: number;
  /**
   * Waktu hari. Default 'siang' (perilaku lama). 'sore' = matahari rendah
   * dari barat, hangat oranye, bayangan panjang (babak "sorenya digiring
   * pulang", QC temuan 13) — pasangkan dengan <Environment suasana="sore" />.
   * 'pagi' = matahari timur rendah, hangat pucat.
   */
  varian?: VarianCahaya;
  /** Pasang warna latar langit biru dari sini. Default false karena
   *  environment.tsx sudah menyediakan langit + fog (prop `sky`).
   *  Nyalakan hanya bila environment dipasang dengan sky={false}. */
  sky?: boolean;
}

export const Lighting: React.FC<LightingProps> = ({ intensity = 1, sky = false, varian = 'siang' }) => {
  const preset = PRESET[varian];
  const sunPos = SUN_POSITIONS[varian];
  const gl = useThree((s) => s.gl);

  useLayoutEffect(() => {
    gl.toneMapping = TONE_MAPPING.mapping;
    gl.toneMappingExposure = preset.exposure;
    gl.shadowMap.enabled = true;
    // PCFSoft = tepi bayangan lembut. Catatan: shadow-radius diabaikan
    // PCFSoft (hanya berpengaruh di PCF/VSM), jadi kelembutan diatur dari
    // sini + resolusi shadow map, bukan radius.
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
  }, [gl, preset.exposure]);

  return (
    <>
      {sky && <color attach="background" args={[preset.sky]} />}

      {/* Matahari: putih hangat pagi, satu-satunya sumber bayangan. */}
      <directionalLight
        position={[sunPos[0], sunPos[1], sunPos[2]]}
        intensity={preset.sunInt * intensity}
        color={preset.sun}
        castShadow
        // Shadow camera ortografis 30 x 26: menutup sawah 20x16 (set asli
        // 18x14 di origin) plus jalan selatan, tepi halaman rumah barat,
        // dan proyeksi miring cahaya pagi. Lebih lebar dari ini hanya
        // mengorbankan ketajaman bayangan karakter/bebek.
        shadow-camera-left={varian === 'siang' ? -15 : -19}
        shadow-camera-right={varian === 'siang' ? 15 : 19}
        shadow-camera-top={varian === 'siang' ? 13 : 16}
        shadow-camera-bottom={varian === 'siang' ? -13 : -16}
        shadow-camera-near={2}
        shadow-camera-far={70}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        // Bias kecil + normalBias: cegah shadow acne di pematang/atap
        // low-poly tanpa membuat bayangan kaki melayang (peter-panning).
        shadow-bias={-0.0003}
        shadow-normalBias={0.04}
      />

      {/* Langit biru dari atas, pantulan hijau sawah dari bawah:
          sisi teduh tetap berwarna, bukan abu-abu mati. */}
      <hemisphereLight
        args={[preset.hemiLangit, preset.hemiTanah]}
        intensity={preset.hemiInt * intensity}
      />

      {/* Ambient sangat lembut: angkat bayangan terdalam saja.
          Lebih dari ~0,25 membuat gambar datar dan warna pudar. */}
      <ambientLight color={preset.ambient} intensity={preset.ambientInt * intensity} />
    </>
  );
};

export default Lighting;
