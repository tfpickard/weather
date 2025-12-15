import { createFields, SimulationFields } from './fields';
import { FluidSolver, SimulationParams, DEFAULT_PARAMS, computeVorticity } from './solver';
import { ChaosDriver } from './chaos';
import { SeededRNG } from './rng';

/**
 * Metrics for diagnostics and regime detection
 */
export interface SimulationMetrics {
  kineticEnergy: number;
  meanTemperature: number;
  meanHumidity: number;
  meanCloud: number;
  stormIntensity: number;
  regime: 'CALM' | 'ORGANIZED' | 'CHAOTIC' | 'STORM';
  time: number;
}

/**
 * Main simulation engine
 * Orchestrates all simulation components and stepping
 */
export class WeatherSimulation {
  private fields: SimulationFields;
  private solver: FluidSolver;
  private chaos: ChaosDriver;
  private rng: SeededRNG;
  private params: SimulationParams;

  private width: number;
  private height: number;
  private seed: number;
  private simulationTime: number;

  // Metrics
  private metrics: SimulationMetrics;

  constructor(width: number, height: number, seed: number, params?: Partial<SimulationParams>) {
    this.width = width;
    this.height = height;
    this.seed = seed;
    this.simulationTime = 0;

    // Merge with defaults
    this.params = { ...DEFAULT_PARAMS, ...params };

    // Initialize components
    this.fields = createFields(width, height, this.params.boundaryMode);
    this.solver = new FluidSolver(width, height);
    this.chaos = new ChaosDriver(seed);
    this.rng = new SeededRNG(seed);

    // Initialize fields with interesting starting state
    this.initializeFields();

    // Initial metrics
    this.metrics = this.computeMetrics();
  }

  /**
   * Initialize fields with small perturbations
   */
  private initializeFields(): void {
    const { temperature, humidity, velocity } = this.fields;

    // Set base temperature with small variations
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const noise = (this.rng.next() - 0.5) * 0.2;
        temperature.set(x, y, 0.5 + noise);

        // Humidity varies more
        const humNoise = (this.rng.next() - 0.5) * 0.4;
        humidity.set(x, y, 0.4 + humNoise);

        // Small initial velocities
        const u = (this.rng.next() - 0.5) * 0.1;
        const v = (this.rng.next() - 0.5) * 0.1;
        velocity.set(x, y, u, v);
      }
    }
  }

  /**
   * Single simulation step
   */
  step(dt: number): void {
    const p = this.params;

    // Step chaos driver
    this.chaos.step(dt * p.chaosTimescale, p.rareEventFrequency);

    // === VELOCITY UPDATE ===

    // Add forces
    this.addForces(dt);

    // Diffuse velocity (viscosity)
    const visc = p.viscosity * this.chaos.getTurbulenceFactor();
    this.solver.diffuse(
      this.fields.velocity.u,
      this.fields.velocityPrev.u,
      visc,
      dt,
      p.jacobiIterations
    );
    this.solver.diffuse(
      this.fields.velocity.v,
      this.fields.velocityPrev.v,
      visc,
      dt,
      p.jacobiIterations
    );

    // Self-advection
    this.fields.velocityPrev.copy(this.fields.velocity);
    this.solver.advectVector(
      this.fields.velocity,
      this.fields.velocityPrev,
      this.fields.velocityPrev,
      dt
    );

    // Project to divergence-free
    this.solver.project(
      this.fields.velocity,
      this.fields.divergence,
      this.fields.pressure,
      p.jacobiIterations
    );

    // Add vorticity confinement
    this.solver.addVorticityConfinement(
      this.fields.velocity,
      p.vorticityConfinement,
      dt
    );

    // === TEMPERATURE UPDATE ===

    // Add heating/cooling from chaos driver
    this.addThermodynamics(dt);

    // Diffuse temperature
    this.fields.temperaturePrev.copy(this.fields.temperature);
    this.solver.diffuse(
      this.fields.temperature,
      this.fields.temperaturePrev,
      p.diffusionTemp,
      dt,
      p.jacobiIterations
    );

    // Advect temperature
    this.fields.temperaturePrev.copy(this.fields.temperature);
    this.solver.advect(
      this.fields.temperature,
      this.fields.temperaturePrev,
      this.fields.velocity,
      dt
    );

    // === HUMIDITY UPDATE ===

    // Diffuse humidity
    this.fields.humidityPrev.copy(this.fields.humidity);
    this.solver.diffuse(
      this.fields.humidity,
      this.fields.humidityPrev,
      p.diffusionHumidity,
      dt,
      p.jacobiIterations
    );

    // Advect humidity
    this.fields.humidityPrev.copy(this.fields.humidity);
    this.solver.advect(
      this.fields.humidity,
      this.fields.humidityPrev,
      this.fields.velocity,
      dt
    );

    // === CLOUD AND PRECIPITATION ===

    this.updateCloudsAndPrecipitation(dt);

    // === RADIATIVE COOLING ===

    this.applyRadiativeCooling(dt);

    // Update time and metrics
    this.simulationTime += dt;
    this.metrics = this.computeMetrics();
  }

  /**
   * Add forces to velocity field
   */
  private addForces(dt: number): void {
    // Save current velocity
    this.fields.velocityPrev.copy(this.fields.velocity);

    // Add buoyancy (temperature-driven convection)
    this.solver.addBuoyancy(
      this.fields.velocity,
      this.fields.temperature,
      this.params.buoyancy,
      dt
    );

    // Add small-scale turbulence from chaos driver
    const noiseStrength = this.params.chaosIntensity * 0.01;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const [nu, nv] = this.chaos.getVelocityNoise(x, y, noiseStrength);
        const [u, v] = this.fields.velocity.get(x, y);
        this.fields.velocity.set(x, y, u + nu * dt, v + nv * dt);
      }
    }
  }

  /**
   * Add heating and cooling from chaos driver
   */
  private addThermodynamics(dt: number): void {
    const heatingIntensity = this.params.chaosIntensity * 0.05;
    const coolingIntensity = this.params.chaosIntensity * 0.03;

    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const heating = this.chaos.getHeatingAt(x, y, heatingIntensity);
        const cooling = this.chaos.getCoolingAt(x, y, coolingIntensity);

        const temp = this.fields.temperature.get(x, y);
        const newTemp = temp + (heating - cooling) * dt;
        this.fields.temperature.set(x, y, Math.max(0, Math.min(1, newTemp)));

        // Add moisture from chaos driver
        const moisture = this.chaos.getMoistureAt(x, y, this.params.chaosIntensity * 0.02);
        const humidity = this.fields.humidity.get(x, y);
        const newHumidity = humidity + moisture * dt;
        this.fields.humidity.set(x, y, Math.max(0, Math.min(1, newHumidity)));
      }
    }
  }

  /**
   * Update cloud formation and precipitation
   */
  private updateCloudsAndPrecipitation(dt: number): void {
    const { humidity, cloud, temperature } = this.fields;
    const { condensationThreshold, precipitationRate, diffusionCloud } = this.params;

    // Condensation: humidity -> cloud when saturated
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const h = humidity.get(x, y);
        const c = cloud.get(x, y);
        const t = temperature.get(x, y);

        // Saturation depends on temperature (warm air holds more moisture)
        const saturationPoint = condensationThreshold + t * 0.2;

        if (h > saturationPoint) {
          // Condense excess humidity into cloud
          const excess = h - saturationPoint;
          const condensation = excess * 0.3 * dt;

          humidity.set(x, y, h - condensation);
          cloud.set(x, y, c + condensation);

          // Latent heat release warms the air
          const heating = condensation * 0.5;
          temperature.set(x, y, Math.min(1, t + heating));
        }

        // Precipitation: clouds -> rain when too dense
        if (c > 0.3) {
          const precipitation = (c - 0.3) * precipitationRate * dt;
          cloud.set(x, y, c - precipitation);

          // Rain cools the air slightly
          const cooling = precipitation * 0.1;
          temperature.set(x, y, Math.max(0, t - cooling));

          // Rain adds back to humidity at lower levels (simplified)
          humidity.set(x, y, Math.min(1, h + precipitation * 0.5));
        }
      }
    }

    // Diffuse and advect clouds
    this.fields.cloudPrev.copy(this.fields.cloud);
    this.solver.diffuse(
      this.fields.cloud,
      this.fields.cloudPrev,
      diffusionCloud,
      dt,
      this.params.jacobiIterations
    );

    this.fields.cloudPrev.copy(this.fields.cloud);
    this.solver.advect(
      this.fields.cloud,
      this.fields.cloudPrev,
      this.fields.velocity,
      dt
    );
  }

  /**
   * Apply radiative cooling (slow energy dissipation)
   */
  private applyRadiativeCooling(dt: number): void {
    const { temperature } = this.fields;
    const { radiativeCooling } = this.params;

    const avgTemp = temperature.mean();

    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const t = temperature.get(x, y);
        // Cool/heat toward average (acts as damping)
        const cooling = (t - avgTemp) * radiativeCooling * dt;
        temperature.set(x, y, t - cooling);
      }
    }
  }

  /**
   * Compute current metrics
   */
  private computeMetrics(): SimulationMetrics {
    const kineticEnergy = this.fields.velocity.kineticEnergy();
    const meanTemperature = this.fields.temperature.mean();
    const meanHumidity = this.fields.humidity.mean();
    const meanCloud = this.fields.cloud.mean();

    // Compute storm intensity from vorticity, cloud, and pressure gradients
    const vorticity = computeVorticity(this.fields.velocity);
    const cloudContrib = meanCloud * 2;
    const energyContrib = Math.sqrt(kineticEnergy);

    const stormIntensity = (vorticity * 10 + cloudContrib + energyContrib) / 3;

    // Get regime from chaos driver, but override for storms
    let regime = this.chaos.getRegime();
    if (stormIntensity > 0.5) {
      regime = 'STORM';
    }

    return {
      kineticEnergy,
      meanTemperature,
      meanHumidity,
      meanCloud,
      stormIntensity,
      regime,
      time: this.simulationTime,
    };
  }

  /**
   * Get current simulation fields
   */
  getFields(): SimulationFields {
    return this.fields;
  }

  /**
   * Get current metrics
   */
  getMetrics(): SimulationMetrics {
    return this.metrics;
  }

  /**
   * Get parameters
   */
  getParams(): SimulationParams {
    return this.params;
  }

  /**
   * Update parameters
   */
  updateParams(params: Partial<SimulationParams>): void {
    this.params = { ...this.params, ...params };
  }

  /**
   * Get simulation seed
   */
  getSeed(): number {
    return this.seed;
  }

  /**
   * Reset simulation with new seed
   */
  reset(newSeed?: number): void {
    if (newSeed !== undefined) {
      this.seed = newSeed;
    }

    this.simulationTime = 0;
    this.rng = new SeededRNG(this.seed);
    this.chaos = new ChaosDriver(this.seed);
    this.fields = createFields(this.width, this.height, this.params.boundaryMode);
    this.initializeFields();
    this.metrics = this.computeMetrics();
  }

  /**
   * Get dimensions
   */
  getDimensions(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }
}
