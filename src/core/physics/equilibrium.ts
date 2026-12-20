export interface ReactionOracleLoad { position: number; forceY: number }
export interface BeamReactions { leftY: number; rightY: number; residualFx: number; residualFy: number; residualMoment: number }

export function simplySupportedBeamReactions(span: number, loads: ReactionOracleLoad[]): BeamReactions {
  if (span <= 0) throw new Error("Span must be positive");
  const total = loads.reduce((sum, load) => sum + load.forceY, 0);
  const moment = loads.reduce((sum, load) => sum + load.forceY * load.position, 0);
  const rightY = -moment / span;
  const leftY = -total - rightY;
  return { leftY, rightY, residualFx: 0, residualFy: total + leftY + rightY, residualMoment: moment + rightY * span };
}

export function slopedBeamReactions(span: number, angle: number, verticalLoads: ReactionOracleLoad[]): BeamReactions {
  const horizontalSpan = span * Math.cos(angle);
  const reactions = simplySupportedBeamReactions(horizontalSpan || span, verticalLoads);
  return { ...reactions, residualMoment: reactions.residualMoment * Math.cos(angle) };
}

export interface CantileverOracle {
  reactionX: number;
  reactionY: number;
  reactionMoment: number;
  residualFx: number;
  residualFy: number;
  residualMoment: number;
}

export function cantileverReactions(length: number, loads: ReactionOracleLoad[]): CantileverOracle {
  if (length <= 0) throw new Error("Length must be positive");
  const forceY = loads.reduce((sum, load) => sum + load.forceY, 0);
  const loadMoment = loads.reduce((sum, load) => sum + load.forceY * load.position, 0);
  return {
    reactionX: 0,
    reactionY: -forceY,
    reactionMoment: -loadMoment,
    residualFx: 0,
    residualFy: forceY - forceY,
    residualMoment: loadMoment + (-loadMoment),
  };
}
