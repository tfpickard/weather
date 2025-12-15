import { SeededRNG, PerlinNoise } from './rng';

/**
 * Lorenz-inspired chaotic attractor for regime dynamics
 * Uses modified Lorenz equations to generate chaotic but smooth parameter variations
 */
export class ChaosAttractor {
  private x: number;
  private y: number;
  private z: number;
  private sigma: number;
  private rho: number;
  private beta: number;
  private dt: number;

  constructor(seed: number) {
    const rng = new SeededRNG(seed + 1000);
    this.x = rng.range(-1, 1);
    this.y = rng.range(-1, 1);
    this.z = rng.range(0, 2);

    // Classic Lorenz parameters with slight variation
    this.sigma = 10 + rng.range(-1, 1);
    this.rho = 28 + rng.range(-2, 2);
    this.beta = 8 / 3 + rng.range(-0.2, 0.2);
    this.dt = 0.01;
  }

  /**
   * Step the attractor forward
   */
  step(): void {
    const dx = this.sigma * (this.y - this.x);
    const dy = this.x * (this.rho - this.z) - this.y;
    const dz = this.x * this.y - this.beta * this.z;

    this.x += dx * this.dt;
    this.y += dy * this.dt;
    this.z += dz * this.dt;
  }

  /**
   * Get current state normalized to [-1, 1] range
   */
  getState(): { x: number; y: number; z: number } {
    return {
      x: Math.tanh(this.x / 10),
      y: Math.tanh(this.y / 10),
      z: Math.tanh(this.z / 30),
    };
  }

  /**
   * Get a single "chaos" value in [-1, 1]
   */
  getValue(): number {
    return Math.tanh((this.x + this.y) / 15);
  }
}

/**
 * Manages rare events that push the system between regimes
 */
export class RareEventGenerator {
  private rng: SeededRNG;
  private timeSinceLastEvent: number;
  private currentEventIntensity: number;
  private eventDecayRate: number;

  constructor(seed: number) {
    this.rng = new SeededRNG(seed + 2000);
    this.timeSinceLastEvent = 0;
    this.currentEventIntensity = 0;
    this.eventDecayRate = 0.95;
  }

  /**
   * Update event system
   * @param dt Time step
   * @param frequency Events per unit time (e.g., 0.01 = 1% chance per step)
   */
  update(dt: number, frequency: number): void {
    this.timeSinceLastEvent += dt;

    // Decay current event
    this.currentEventIntensity *= this.eventDecayRate;

    // Check for new event
    if (this.rng.next() < frequency * dt) {
      this.triggerEvent();
    }
  }

  private triggerEvent(): void {
    // Random event type
    const eventType = this.rng.int(0, 3);
    this.currentEventIntensity = this.rng.range(0.5, 1.5);
    this.timeSinceLastEvent = 0;

    // Event types will modulate different parameters
    // (implementation in the solver will use getEventModulation)
  }

  /**
   * Get current event intensity
   */
  getIntensity(): number {
    return this.currentEventIntensity;
  }

  /**
   * Get modulation for heating (solar pulse)
   */
  getHeatingModulation(): number {
    return this.currentEventIntensity > 0.3 ? this.currentEventIntensity * 2 : 0;
  }

  /**
   * Get modulation for cooling (cold snap)
   */
  getCoolingModulation(): number {
    return this.currentEventIntensity > 0.5 ? this.currentEventIntensity * -1.5 : 0;
  }

  /**
   * Get modulation for moisture injection
   */
  getMoistureModulation(): number {
    return this.currentEventIntensity > 0.4 ? this.currentEventIntensity * 1.2 : 0;
  }
}

/**
 * Main chaos driver that orchestrates all sources of unpredictability
 */
export class ChaosDriver {
  private attractor: ChaosAttractor;
  private rareEvents: RareEventGenerator;
  private noise: PerlinNoise;
  private time: number;
  private rng: SeededRNG;

  // Low-frequency modulation
  private heatingPhase: number;
  private coolingPhase: number;
  private moisturePhase: number;

  constructor(seed: number) {
    this.attractor = new ChaosAttractor(seed);
    this.rareEvents = new RareEventGenerator(seed);
    this.noise = new PerlinNoise(seed + 3000);
    this.rng = new SeededRNG(seed + 4000);
    this.time = 0;

    this.heatingPhase = this.rng.range(0, Math.PI * 2);
    this.coolingPhase = this.rng.range(0, Math.PI * 2);
    this.moisturePhase = this.rng.range(0, Math.PI * 2);
  }

  /**
   * Step the chaos driver forward
   */
  step(dt: number, rareEventFrequency: number): void {
    this.time += dt;

    // Update all chaos sources
    this.attractor.step();
    this.rareEvents.update(dt, rareEventFrequency);

    // Slowly drift phase offsets based on attractor
    const state = this.attractor.getState();
    this.heatingPhase += state.x * 0.001;
    this.coolingPhase += state.y * 0.001;
    this.moisturePhase += state.z * 0.001;
  }

  /**
   * Get spatial heating pattern at position (x, y)
   */
  getHeatingAt(x: number, y: number, intensity: number): number {
    const noiseScale = 0.05;
    const temporalScale = 0.1;

    // Combine low-frequency temporal oscillation with spatial noise
    const temporal = Math.sin(this.time * temporalScale + this.heatingPhase);
    const spatial = this.noise.fbm(x * noiseScale, y * noiseScale, 3, 0.5);

    // Add rare event contribution
    const eventMod = this.rareEvents.getHeatingModulation();

    return intensity * (temporal * 0.5 + spatial * 0.3 + eventMod * 0.2);
  }

  /**
   * Get spatial cooling pattern at position (x, y)
   */
  getCoolingAt(x: number, y: number, intensity: number): number {
    const noiseScale = 0.04;
    const temporalScale = 0.08;

    const temporal = Math.sin(this.time * temporalScale + this.coolingPhase);
    const spatial = this.noise.fbm(x * noiseScale + 100, y * noiseScale + 100, 3, 0.5);

    const eventMod = this.rareEvents.getCoolingModulation();

    return intensity * (temporal * 0.4 + spatial * 0.4 + eventMod * 0.2);
  }

  /**
   * Get spatial moisture injection pattern at position (x, y)
   */
  getMoistureAt(x: number, y: number, intensity: number): number {
    const noiseScale = 0.06;
    const temporalScale = 0.12;

    const temporal = Math.sin(this.time * temporalScale + this.moisturePhase);
    const spatial = this.noise.fbm(x * noiseScale + 200, y * noiseScale + 200, 3, 0.5);

    const eventMod = this.rareEvents.getMoistureModulation();

    return intensity * Math.max(0, temporal * 0.3 + spatial * 0.5 + eventMod * 0.2);
  }

  /**
   * Get global "turbulence" factor that modulates diffusion/viscosity
   */
  getTurbulenceFactor(): number {
    const chaosValue = this.attractor.getValue();
    const eventIntensity = this.rareEvents.getIntensity();

    // Turbulence is high when chaos attractor is in certain regions
    // or when a rare event is occurring
    return 0.5 + chaosValue * 0.3 + eventIntensity * 0.2;
  }

  /**
   * Get current regime based on attractor state
   */
  getRegime(): 'CALM' | 'ORGANIZED' | 'CHAOTIC' | 'STORM' {
    const state = this.attractor.getState();
    const eventIntensity = this.rareEvents.getIntensity();

    // Classify based on position in phase space
    if (eventIntensity > 0.7) {
      return 'STORM';
    } else if (Math.abs(state.x) < 0.3 && Math.abs(state.y) < 0.3) {
      return 'CALM';
    } else if (Math.abs(state.z) > 0.6) {
      return 'CHAOTIC';
    } else {
      return 'ORGANIZED';
    }
  }

  /**
   * Get small-scale velocity perturbation
   */
  getVelocityNoise(x: number, y: number, intensity: number): [number, number] {
    const scale = 0.1;
    const u = this.noise.noise(x * scale, y * scale + this.time * 0.1) * intensity;
    const v = this.noise.noise(x * scale + 100, y * scale + 100 + this.time * 0.1) * intensity;
    return [u, v];
  }

  /**
   * Get current simulation time
   */
  getTime(): number {
    return this.time;
  }
}
