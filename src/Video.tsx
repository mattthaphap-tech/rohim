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
// Timeline adegan SEJAJAR detik voice (tanpa warp): shot membuktikan
// kalimat yang sedang dibacakan.
export const DURASI = 50.2;
export const DURATION_FRAMES = Math.ceil(DURASI * FPS); // 1506

export const Video: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const detik = frame / fps;
  const sore = detik >= 30.96 && detik < 32.71;
  const malam = detik >= 14.34 && detik < 16.4;
  return (
    <AbsoluteFill style={{ backgroundColor: malam ? "#16283f" : sore ? "#e8c39a" : "#79c7ee" }}>
      <ThreeCanvas width={W} height={H} dpr={1} shadows camera={{ position: [0, 3, 14], fov: 55, near: 0.1, far: 220 }}>
        <Lighting varian={sore || malam ? "sore" : "siang"} />
        <Adegan frame={frame} fps={fps} cahaya={false} />
      </ThreeCanvas>
      {malam && (
        <AbsoluteFill style={{ backgroundColor: "rgba(10,24,52,0.42)", pointerEvents: "none" }} />
      )}
      <Caption frame={frame} fps={fps} fontSize={38} timing={timing as never} />
      <Audio src={staticFile("voice-matt.mp3")} />
    </AbsoluteFill>
  );
};
