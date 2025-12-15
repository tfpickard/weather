import { ScalarField, VectorField, SimulationFields } from './fields';

/**
 * Parameters for the fluid simulation
 */
export interface SimulationParams {
  // Physical parameters
  viscosity: number;
  diffusionTemp: number;
  diffusionHumidity: number;
  diffusionCloud: number;
  buoyancy: number;
  condensationThreshold: number;
  precipitationRate: number;
  radiativeCooling: number;

  // Chaos parameters
  chaosIntensity: number;
  chaosTimescale: number;
  rareEventFrequency: number;

  // Solver parameters
  jacobiIterations: number;
  vorticityConfinement: number;

  // Boundary mode
  boundaryMode: 'toroidal' | 'reflective';
}

/**
 * Default simulation parameters
 */
export const DEFAULT_PARAMS: SimulationParams = {
  viscosity: 0.0001,
  diffusionTemp: 0.00005,
  diffusionHumidity: 0.00008,
  diffusionCloud: 0.00003,
  buoyancy: 0.2,
  condensationThreshold: 0.7,
  precipitationRate: 0.05,
  radiativeCooling: 0.0001,
  chaosIntensity: 1.0,
  chaosTimescale: 1.0,
  rareEventFrequency: 0.01,
  jacobiIterations: 40,
  vorticityConfinement: 0.1,
  boundaryMode: 'toroidal',
};

/**
 * Preset configurations
 */
export const PRESETS: Record<string, Partial<SimulationParams>> = {
  'Zen Pond': {
    viscosity: 0.0005,
    chaosIntensity: 0.3,
    rareEventFrequency: 0.002,
    buoyancy: 0.1,
    vorticityConfinement: 0.05,
  },
  'Restless Atmosphere': {
    viscosity: 0.0001,
    chaosIntensity: 1.0,
    rareEventFrequency: 0.01,
    buoyancy: 0.2,
    vorticityConfinement: 0.1,
  },
  'Apocalypse Box': {
    viscosity: 0.00005,
    chaosIntensity: 2.0,
    rareEventFrequency: 0.05,
    buoyancy: 0.4,
    vorticityConfinement: 0.2,
  },
  'Emergent Patterns': {
    viscosity: 0.0002,
    chaosIntensity: 0.8,
    rareEventFrequency: 0.008,
    buoyancy: 0.25,
    vorticityConfinement: 0.15,
  },
};

/**
 * Stable fluids solver for 2D incompressible flow
 */
export class FluidSolver {
  private width: number;
  private height: number;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  /**
   * Semi-Lagrangian advection
   * Trace particles backward in time and interpolate
   */
  advect(
    target: ScalarField,
    source: ScalarField,
    velocity: VectorField,
    dt: number
  ): void {
    const w = this.width;
    const h = this.height;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // Get velocity at current position
        const [u, v] = velocity.get(x, y);

        // Trace particle backward
        let px = x - u * dt;
        let py = y - v * dt;

        // Sample from source field at traced position
        target.set(x, y, source.sample(px, py));
      }
    }
  }

  /**
   * Advect vector field (velocity self-advection)
   */
  advectVector(
    target: VectorField,
    source: VectorField,
    velocity: VectorField,
    dt: number
  ): void {
    const w = this.width;
    const h = this.height;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const [u, v] = velocity.get(x, y);

        let px = x - u * dt;
        let py = y - v * dt;

        const [su, sv] = source.sample(px, py);
        target.set(x, y, su, sv);
      }
    }
  }

  /**
   * Diffusion using Jacobi iteration
   */
  diffuse(
    target: ScalarField,
    source: ScalarField,
    diffusion: number,
    dt: number,
    iterations: number
  ): void {
    const alpha = dt * diffusion * this.width * this.height;
    const beta = 1 + 4 * alpha;

    // Copy source to target
    target.copy(source);

    // Jacobi iterations
    for (let iter = 0; iter < iterations; iter++) {
      const prev = target.clone();

      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          const sum =
            prev.get(x - 1, y) +
            prev.get(x + 1, y) +
            prev.get(x, y - 1) +
            prev.get(x, y + 1);

          const newVal = (source.get(x, y) + alpha * sum) / beta;
          target.set(x, y, newVal);
        }
      }
    }
  }

  /**
   * Compute divergence of velocity field
   */
  computeDivergence(divergence: ScalarField, velocity: VectorField): void {
    const w = this.width;
    const h = this.height;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const [uR] = velocity.get(x + 1, y);
        const [uL] = velocity.get(x - 1, y);
        const [, vT] = velocity.get(x, y + 1);
        const [, vB] = velocity.get(x, y - 1);

        const div = ((uR - uL) + (vT - vB)) * 0.5;
        divergence.set(x, y, div);
      }
    }
  }

  /**
   * Solve for pressure using Jacobi iteration
   */
  solvePressure(
    pressure: ScalarField,
    divergence: ScalarField,
    iterations: number
  ): void {
    pressure.fill(0);

    for (let iter = 0; iter < iterations; iter++) {
      const prev = pressure.clone();

      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          const sum =
            prev.get(x - 1, y) +
            prev.get(x + 1, y) +
            prev.get(x, y - 1) +
            prev.get(x, y + 1);

          const newVal = (sum - divergence.get(x, y)) * 0.25;
          pressure.set(x, y, newVal);
        }
      }
    }
  }

  /**
   * Subtract pressure gradient from velocity to make it divergence-free
   */
  subtractPressureGradient(velocity: VectorField, pressure: ScalarField): void {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const pR = pressure.get(x + 1, y);
        const pL = pressure.get(x - 1, y);
        const pT = pressure.get(x, y + 1);
        const pB = pressure.get(x, y - 1);

        const [u, v] = velocity.get(x, y);
        const newU = u - (pR - pL) * 0.5;
        const newV = v - (pT - pB) * 0.5;

        velocity.set(x, y, newU, newV);
      }
    }
  }

  /**
   * Project velocity field to be divergence-free
   */
  project(
    velocity: VectorField,
    divergence: ScalarField,
    pressure: ScalarField,
    iterations: number
  ): void {
    this.computeDivergence(divergence, velocity);
    this.solvePressure(pressure, divergence, iterations);
    this.subtractPressureGradient(velocity, pressure);
  }

  /**
   * Add vorticity confinement force
   * This encourages formation of visible vortices
   */
  addVorticityConfinement(
    velocity: VectorField,
    strength: number,
    dt: number
  ): void {
    const w = this.width;
    const h = this.height;

    // Compute vorticity
    const vorticity = new ScalarField(w, h, velocity.u.boundaryMode);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const [uT] = velocity.get(x, y + 1);
        const [uB] = velocity.get(x, y - 1);
        const [, vR] = velocity.get(x + 1, y);
        const [, vL] = velocity.get(x - 1, y);

        const curl = ((vR - vL) - (uT - uB)) * 0.5;
        vorticity.set(x, y, curl);
      }
    }

    // Apply confinement force
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const wT = Math.abs(vorticity.get(x, y + 1));
        const wB = Math.abs(vorticity.get(x, y - 1));
        const wR = Math.abs(vorticity.get(x + 1, y));
        const wL = Math.abs(vorticity.get(x - 1, y));

        const dwdx = (wR - wL) * 0.5;
        const dwdy = (wT - wB) * 0.5;

        const len = Math.sqrt(dwdx * dwdx + dwdy * dwdy) + 0.0001;
        const nx = dwdx / len;
        const ny = dwdy / len;

        const curl = vorticity.get(x, y);

        const [u, v] = velocity.get(x, y);
        velocity.set(
          x,
          y,
          u + ny * curl * strength * dt,
          v - nx * curl * strength * dt
        );
      }
    }
  }

  /**
   * Add buoyancy force (temperature affects vertical flow)
   */
  addBuoyancy(
    velocity: VectorField,
    temperature: ScalarField,
    strength: number,
    dt: number
  ): void {
    const avgTemp = temperature.mean();

    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const temp = temperature.get(x, y);
        const [u, v] = velocity.get(x, y);

        // Warm air rises (positive v), cold air sinks
        const buoyancyForce = (temp - avgTemp) * strength * dt;
        velocity.set(x, y, u, v + buoyancyForce);
      }
    }
  }
}

/**
 * Compute vorticity magnitude for storm detection
 */
export function computeVorticity(velocity: VectorField): number {
  let totalVorticity = 0;
  const w = velocity.u.width;
  const h = velocity.u.height;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [uT] = velocity.get(x, y + 1);
      const [uB] = velocity.get(x, y - 1);
      const [, vR] = velocity.get(x + 1, y);
      const [, vL] = velocity.get(x - 1, y);

      const curl = Math.abs((vR - vL) - (uT - uB)) * 0.5;
      totalVorticity += curl;
    }
  }

  return totalVorticity / (w * h);
}
