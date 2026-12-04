export interface IntroMotionState {
  // Camera position (world coordinates)
  camX: number;
  camY: number;
  camZ: number;
  // Camera lookAt target
  lookX: number;
  lookY: number;
  lookZ: number;
  // Chess King heroic rise & crown focus (Stage 1 -> Stage 2)
  kingY: number;
  kingScale: number;
  kingRotY: number;
  kingGlow: number;
  // Board-surface KINETIC composition glow & handoff to CSS logo
  boardKineticOpacity: number;
  boardNeonIntensity: number;
  // Stage 4 travelling cyan point light synced with diagonal star-droplet
  dropletLightX: number;
  dropletLightZ: number;
  dropletLightIntensity: number;
}

export function createInitialIntroMotionState(): IntroMotionState {
  return {
    // Low dramatic bottom-left camera framing board, KINETIC inlay, and King
    camX: -4.4,
    camY: 2.35,
    camZ: 6.1,
    lookX: -0.25,
    lookY: 0.72,
    lookZ: 0.2,
    // Chess King seated solidly on foreground-left tile at t=0, ready to rise at t=1s
    kingY: 0.0,
    kingScale: 0.96,
    kingRotY: 0.25,
    kingGlow: 0.65,
    // Board-surface KINETIC engraving clearly visible in Stage 1 (0-1s)
    boardKineticOpacity: 0.95,
    boardNeonIntensity: 0.9,
    // Stage 4 star-droplet light starts off until 3.0s
    dropletLightX: -5.5,
    dropletLightZ: -4.2,
    dropletLightIntensity: 0,
  };
}
