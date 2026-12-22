/**
 * proof-model.tsx — Komposisi still untuk membandingkan 3 model karakter
 * alternatif di adegan yang sama (hook frame 30, two-shot frame 240).
 * Bukan bagian video final; tidak mengubah voice/timing/adegan.
 */
import React from 'react';
import { AbsoluteFill, Composition, registerRoot, useCurrentFrame } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { Adegan } from './adegan';
import { Lighting } from './lighting';
import { ChibiPetani, ClayPetani, GameMobile, KucingPetani, StickmanAsalMula, StylizedFilm } from './model-karakter';
import type { KarakterProps } from './karakter';

const W = 720;
const H = 1280;

function BuatProof(Komponen: React.ComponentType<KarakterProps>): React.FC {
  const Proof: React.FC = () => {
    const frame = useCurrentFrame();
    return (
      <AbsoluteFill style={{ backgroundColor: '#79c7ee' }}>
        <ThreeCanvas width={W} height={H} dpr={1} shadows
          camera={{ position: [0, 3, 14], fov: 55, near: 0.1, far: 220 }}>
          <Lighting varian="siang" />
          <Adegan frame={frame} fps={30} cahaya={false} komponenKarakter={Komponen} />
        </ThreeCanvas>
      </AbsoluteFill>
    );
  };
  return Proof;
}

const Root: React.FC = () => (
  <>
    <Composition id="ModelA" component={BuatProof(StickmanAsalMula)}
      durationInFrames={1506} fps={30} width={W} height={H} />
    <Composition id="ModelB" component={BuatProof(ChibiPetani)}
      durationInFrames={1506} fps={30} width={W} height={H} />
    <Composition id="ModelC" component={BuatProof(StylizedFilm)}
      durationInFrames={1506} fps={30} width={W} height={H} />
    <Composition id="ModelD" component={BuatProof(GameMobile)}
      durationInFrames={1506} fps={30} width={W} height={H} />
    <Composition id="ModelE" component={BuatProof(ClayPetani)}
      durationInFrames={1506} fps={30} width={W} height={H} />
    <Composition id="ModelF" component={BuatProof(KucingPetani)}
      durationInFrames={1506} fps={30} width={W} height={H} />
  </>
);

registerRoot(Root);
