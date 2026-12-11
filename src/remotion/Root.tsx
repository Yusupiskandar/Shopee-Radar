import React from "react";
import { Composition } from "remotion";
import { Slideshow } from "./Slideshow";
import { EMPTY_PROPS, FPS, HEIGHT, WIDTH, totalFrames, type VideoProps } from "./types";

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Slideshow"
    component={Slideshow}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
    durationInFrames={totalFrames(EMPTY_PROPS)}
    defaultProps={EMPTY_PROPS}
    calculateMetadata={({ props }: { props: VideoProps }) => ({ durationInFrames: totalFrames(props) })}
  />
);
