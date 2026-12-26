import type { BedrockSpellSpec } from '../domain/types.js';
import { normalizeVector, type Vec3 } from './worldTables.js';

export interface ParticleVariables {
  readonly custom_color: number;
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly r2: number;
  readonly g2: number;
  readonly b2: number;
  readonly radius: number;
  readonly spin: number;
  readonly arms: number;
  readonly range: number;
  readonly dir_x: number;
  readonly dir_y: number;
  readonly dir_z: number;
  readonly height: number;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function buildParticleVariables(spec: BedrockSpellSpec, direction: Vec3): ParticleVariables {
  const dir = normalizeVector(direction);
  return {
    custom_color: 1,
    r: clamp(spec.primaryRgb.r, 0, 1),
    g: clamp(spec.primaryRgb.g, 0, 1),
    b: clamp(spec.primaryRgb.b, 0, 1),
    r2: clamp(spec.secondaryRgb.r, 0, 1),
    g2: clamp(spec.secondaryRgb.g, 0, 1),
    b2: clamp(spec.secondaryRgb.b, 0, 1),
    radius: clamp(spec.radius, 1.0, 10.0),
    spin: clamp(spec.particleSpinDeg, -180, 180),
    arms: Math.round(clamp(spec.particleArms, 3, 9)),
    range: clamp(spec.range, 3.0, 26.0),
    dir_x: dir.x,
    dir_y: dir.y,
    dir_z: dir.z,
    height: clamp(spec.particleHeight, 1.0, 6.0),
  };
}
