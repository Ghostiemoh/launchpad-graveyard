import { Composition } from "remotion";
import { Demo, DEMO_SECONDS } from "./Demo";
import "./theme";

export const RemotionRoot: React.FC = () => (
  <Composition id="Demo" component={Demo} durationInFrames={Math.round(DEMO_SECONDS * 30)} fps={30} width={1920} height={1080} />
);
