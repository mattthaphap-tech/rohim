import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Adegan, DURASI_ADEGAN } from "./adegan";
import { Lighting } from "./lighting";
import { Caption } from "./caption";
import timing from "../voice/timing-gemini-v2.json";

export const FPS = 30;
export const W = 720;
export const H = 1280;
export const DURASI = DURASI_ADEGAN;
export const DURATION_FRAMES = Math.ceil(DURASI * FPS);

export const Video: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const detik = frame / fps;
  const sore = detik >= 42.9 && detik < 48.5;
  return (
    <AbsoluteFill style={{ backgroundColor: sore ? "#e8c39a" : "#79c7ee" }}>
      <ThreeCanvas width={W} height={H} dpr={1} shadows camera={{ position: [0, 3, 14], fov: 55, near: 0.1, far: 220 }}>
        <Lighting varian={sore ? "sore" : "siang"} />
        <Adegan frame={frame} fps={fps} cahaya={false} />
      </ThreeCanvas>
      <Caption frame={frame} fps={fps} fontSize={38} timing={timing as never} />
      <Audio src={staticFile("voice-gemini-v2.mp3")} />
    </AbsoluteFill>
  );
};
