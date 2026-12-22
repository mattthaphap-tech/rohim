import { Composition } from "remotion";
import { Video, DURATION_FRAMES, FPS, W, H } from "./Video";

export const RemotionRoot: React.FC = () => (
  <Composition id="AsalMula" component={Video} durationInFrames={DURATION_FRAMES} fps={FPS} width={W} height={H} />
);
