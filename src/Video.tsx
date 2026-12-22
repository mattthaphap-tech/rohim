import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Adegan } from "./adegan";
import { Lighting } from "./lighting";
import { Caption } from "./caption";
import timing from "../voice/timing-matt.json";

export const FPS = 30;
export const W = 720;
export const H = 1280;
// Voice Matt 49,9 dtk (narasi selesai 49,63) + ekor 0,57 dtk.
export const DURASI = 50.2;
export const DURATION_FRAMES = Math.ceil(DURASI * FPS); // 1506

/**
 * Peta waktu adegan: timeline animasi lama 74 dtk (terkunci ke voice
 * Gemini v2) dipadatkan piecewise ke voice Matt. Setiap batas shot lama
 * (yang sejajar awal kalimat lama) dipetakan ke awal kalimat yang sama
 * pada voice baru (batas hening silencedetect, lihat
 * voice/timing-matt.json), interpolasi linear di antaranya. Hook tetap
 * mulai detik 0, semua ambang internal adegan.tsx tetap konsisten
 * karena yang digeser hanya frame yang masuk ke Adegan.
 * Pasangan: [detik voice Matt, detik adegan lama].
 */
const PETA_WAKTU: Array<[number, number]> = [
  [0, 0], // hook: bebek menyerbu keluar
  [2.01, 4.8], // aerial menyebar (tengah kalimat hook)
  [4.331, 9.3], // "Tetangganya lari membawa sapu."
  [6.313, 12.5], // "Rian, kamu gila?"
  [9.545, 15.5], // "Rian tersenyum, membuka pagar..."
  [12.027, 17.9], // "Padahal, sawahnya diserang keong mas."
  [14.344, 21], // "Tiap malam, keong memakan..."
  [16.403, 24.3], // "Seminggu, seperempat petak rusak."
  [18.727, 27.5], // "Pestisida dicoba..."
  [21.016, 30], // "Ternyata, bebek muda itu sengaja dilepas."
  [23.736, 33], // "Bebek doyan keong mas kecil..."
  [27.086, 36.2], // "Kakinya mengaduk lumpur..."
  [29.386, 40.1], // "Kotorannya jadi pupuk alami."
  [30.962, 42.9], // "Sorenya, bebek digiring pulang."
  [32.708, 45.8], // "Beberapa minggu kemudian..."
  [35.858, 48.5], // "Keong masnya jauh berkurang..."
  [39.156, 52.5], // "Tetangganya menatap lama."
  [40.849, 54], // "Saat panen, karung gabahnya penuh."
  [43.211, 57.6], // "Musim berikutnya..."
  [45.065, 60.9], // "Bukan membawa sapu."
  [46.236, 63.1], // "Ia membawa dua puluh bebek muda."
  [48.099, 67.6], // "Rian, boleh bebekku ikut masuk?"
  [50.2, 74], // ekor penutup
];

function detikAdegan(detik: number): number {
  if (detik <= 0) return 0;
  for (let i = 1; i < PETA_WAKTU.length; i++) {
    const [x1, y1] = PETA_WAKTU[i];
    if (detik <= x1) {
      const [x0, y0] = PETA_WAKTU[i - 1];
      return y0 + ((detik - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return 74;
}

export const Video: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const detik = frame / fps;
  const frameAdegan = Math.round(detikAdegan(detik) * fps);
  const soreDetik = detikAdegan(detik);
  const sore = soreDetik >= 42.9 && soreDetik < 48.5;
  return (
    <AbsoluteFill style={{ backgroundColor: sore ? "#e8c39a" : "#79c7ee" }}>
      <ThreeCanvas width={W} height={H} dpr={1} shadows camera={{ position: [0, 3, 14], fov: 55, near: 0.1, far: 220 }}>
        <Lighting varian={sore ? "sore" : "siang"} />
        <Adegan frame={frameAdegan} fps={fps} cahaya={false} />
      </ThreeCanvas>
      <Caption frame={frame} fps={fps} fontSize={38} timing={timing as never} />
      <Audio src={staticFile("voice-matt.mp3")} />
    </AbsoluteFill>
  );
};
