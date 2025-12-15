/**
 * 2D scalar field with toroidal or reflective boundary conditions
 */
export class ScalarField {
  public data: Float32Array;
  public width: number;
  public height: number;
  public boundaryMode: 'toroidal' | 'reflective';

  constructor(width: number, height: number, boundaryMode: 'toroidal' | 'reflective' = 'toroidal') {
    this.width = width;
    this.height = height;
    this.boundaryMode = boundaryMode;
    this.data = new Float32Array(width * height);
  }

  /**
   * Get value at (x, y) with boundary handling
   */
  get(x: number, y: number): number {
    const [wx, wy] = this.wrapCoords(x, y);
    return this.data[wy * this.width + wx];
  }

  /**
   * Set value at (x, y)
   */
  set(x: number, y: number, value: number): void {
    const [wx, wy] = this.wrapCoords(x, y);
    this.data[wy * this.width + wx] = value;
  }

  /**
   * Bilinear interpolation at fractional coordinates
   */
  sample(x: number, y: number): number {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = x0 + 1;
    const y1 = y0 + 1;

    const fx = x - x0;
    const fy = y - y0;

    const v00 = this.get(x0, y0);
    const v10 = this.get(x1, y0);
    const v01 = this.get(x0, y1);
    const v11 = this.get(x1, y1);

    const v0 = v00 * (1 - fx) + v10 * fx;
    const v1 = v01 * (1 - fx) + v11 * fx;

    return v0 * (1 - fy) + v1 * fy;
  }

  /**
   * Wrap coordinates according to boundary mode
   */
  private wrapCoords(x: number, y: number): [number, number] {
    if (this.boundaryMode === 'toroidal') {
      x = ((x % this.width) + this.width) % this.width;
      y = ((y % this.height) + this.height) % this.height;
    } else {
      // Reflective
      x = Math.max(0, Math.min(this.width - 1, x));
      y = Math.max(0, Math.min(this.height - 1, y));
    }
    return [Math.floor(x), Math.floor(y)];
  }

  /**
   * Fill entire field with a value
   */
  fill(value: number): void {
    this.data.fill(value);
  }

  /**
   * Add noise to the field
   */
  addNoise(amplitude: number, rng: () => number): void {
    for (let i = 0; i < this.data.length; i++) {
      this.data[i] += (rng() - 0.5) * amplitude;
    }
  }

  /**
   * Copy data from another field
   */
  copy(other: ScalarField): void {
    this.data.set(other.data);
  }

  /**
   * Clone this field
   */
  clone(): ScalarField {
    const clone = new ScalarField(this.width, this.height, this.boundaryMode);
    clone.data.set(this.data);
    return clone;
  }

  /**
   * Compute average value
   */
  mean(): number {
    let sum = 0;
    for (let i = 0; i < this.data.length; i++) {
      sum += this.data[i];
    }
    return sum / this.data.length;
  }

  /**
   * Compute max value
   */
  max(): number {
    let max = -Infinity;
    for (let i = 0; i < this.data.length; i++) {
      max = Math.max(max, this.data[i]);
    }
    return max;
  }

  /**
   * Compute min value
   */
  min(): number {
    let min = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      min = Math.min(min, this.data[i]);
    }
    return min;
  }
}

/**
 * 2D vector field (stores u and v components)
 */
export class VectorField {
  public u: ScalarField; // x-component
  public v: ScalarField; // y-component

  constructor(width: number, height: number, boundaryMode: 'toroidal' | 'reflective' = 'toroidal') {
    this.u = new ScalarField(width, height, boundaryMode);
    this.v = new ScalarField(width, height, boundaryMode);
  }

  /**
   * Get vector at (x, y)
   */
  get(x: number, y: number): [number, number] {
    return [this.u.get(x, y), this.v.get(x, y)];
  }

  /**
   * Set vector at (x, y)
   */
  set(x: number, y: number, u: number, v: number): void {
    this.u.set(x, y, u);
    this.v.set(x, y, v);
  }

  /**
   * Sample vector at fractional coordinates
   */
  sample(x: number, y: number): [number, number] {
    return [this.u.sample(x, y), this.v.sample(x, y)];
  }

  /**
   * Fill with constant vector
   */
  fill(u: number, v: number): void {
    this.u.fill(u);
    this.v.fill(v);
  }

  /**
   * Copy from another vector field
   */
  copy(other: VectorField): void {
    this.u.copy(other.u);
    this.v.copy(other.v);
  }

  /**
   * Clone this field
   */
  clone(): VectorField {
    const clone = new VectorField(this.u.width, this.u.height, this.u.boundaryMode);
    clone.u.data.set(this.u.data);
    clone.v.data.set(this.v.data);
    return clone;
  }

  /**
   * Compute kinetic energy (0.5 * |v|^2)
   */
  kineticEnergy(): number {
    let sum = 0;
    for (let i = 0; i < this.u.data.length; i++) {
      const u = this.u.data[i];
      const v = this.v.data[i];
      sum += u * u + v * v;
    }
    return 0.5 * sum / this.u.data.length;
  }
}

/**
 * Container for all simulation fields
 */
export interface SimulationFields {
  velocity: VectorField;
  velocityPrev: VectorField;
  temperature: ScalarField;
  temperaturePrev: ScalarField;
  humidity: ScalarField;
  humidityPrev: ScalarField;
  cloud: ScalarField;
  cloudPrev: ScalarField;
  pressure: ScalarField;
  divergence: ScalarField;
}

/**
 * Initialize simulation fields with default values
 */
export function createFields(
  width: number,
  height: number,
  boundaryMode: 'toroidal' | 'reflective'
): SimulationFields {
  return {
    velocity: new VectorField(width, height, boundaryMode),
    velocityPrev: new VectorField(width, height, boundaryMode),
    temperature: new ScalarField(width, height, boundaryMode),
    temperaturePrev: new ScalarField(width, height, boundaryMode),
    humidity: new ScalarField(width, height, boundaryMode),
    humidityPrev: new ScalarField(width, height, boundaryMode),
    cloud: new ScalarField(width, height, boundaryMode),
    cloudPrev: new ScalarField(width, height, boundaryMode),
    pressure: new ScalarField(width, height, boundaryMode),
    divergence: new ScalarField(width, height, boundaryMode),
  };
}
