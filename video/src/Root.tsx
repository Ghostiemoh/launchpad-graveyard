import { Composition, Folder } from "remotion";
import { Demo, DEMO_SECONDS } from "./Demo";
import { Card24h, CardCert, CardGrad, CardIndex } from "./Cards";
import "./theme";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Demo" component={Demo} durationInFrames={Math.round(DEMO_SECONDS * 30)} fps={30} width={1920} height={1080} />
    <Folder name="Thread-cards">
      <Composition id="Card24h" component={Card24h} durationInFrames={1} fps={30} width={1920} height={1080} />
      <Composition id="CardIndex" component={CardIndex} durationInFrames={1} fps={30} width={1920} height={1080} />
      <Composition id="CardCert" component={CardCert} durationInFrames={1} fps={30} width={1920} height={1080} />
      <Composition id="CardGrad" component={CardGrad} durationInFrames={1} fps={30} width={1920} height={1080} />
    </Folder>
  </>
);
