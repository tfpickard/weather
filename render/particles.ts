import { VectorField, ScalarField } from '../simulation/fields';

/**
 * Single particle for precipitation visualization
 */
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

/**
 * Particle system for visualizing precipitation
 */
export class ParticleSystem {
  private particles: Particle[];
  private maxParticles: number;
  private width: number;
  private height: number;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement, width: number, height: number, maxParticles: number = 500) {
    this.canvas = canvas;
    this.width = width;
    this.height = height;
    this.maxParticles = maxParticles;
    this.particles = [];

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to get 2D context');
    }
    this.ctx = ctx;
  }

  /**
   * Update and emit particles based on cloud density
   */
  update(cloudField: ScalarField, velocityField: VectorField, dt: number): void {
    // Update existing particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];

      // Age particle
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      // Get wind velocity at particle position
      const gridX = Math.floor((p.x / this.canvas.width) * this.width);
      const gridY = Math.floor((p.y / this.canvas.height) * this.height);
      const [u, v] = velocityField.get(gridX, gridY);

      // Update velocity (wind influence + gravity)
      p.vx = u * 20 + (Math.random() - 0.5) * 10;
      p.vy = v * 20 + 50; // Gravity pulls down

      // Update position
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Wrap around or remove
      if (p.y > this.canvas.height) {
        p.y = 0;
      }
      if (p.x < 0) p.x += this.canvas.width;
      if (p.x > this.canvas.width) p.x -= this.canvas.width;
    }

    // Emit new particles from high-cloud areas
    if (this.particles.length < this.maxParticles) {
      const emitCount = Math.min(5, this.maxParticles - this.particles.length);

      for (let i = 0; i < emitCount; i++) {
        // Sample random position
        const gridX = Math.floor(Math.random() * this.width);
        const gridY = Math.floor(Math.random() * this.height);

        const cloudDensity = cloudField.get(gridX, gridY);

        // Emit with probability based on cloud density
        if (cloudDensity > 0.3 && Math.random() < cloudDensity * 0.3) {
          const x = (gridX / this.width) * this.canvas.width;
          const y = (gridY / this.height) * this.canvas.height;

          this.particles.push({
            x,
            y,
            vx: 0,
            vy: 0,
            life: Math.random() * 2 + 1,
            maxLife: 3,
          });
        }
      }
    }
  }

  /**
   * Render particles
   */
  render(alpha: number = 0.6): void {
    const ctx = this.ctx;

    for (const p of this.particles) {
      const lifeRatio = p.life / p.maxLife;
      const opacity = alpha * lifeRatio;

      ctx.strokeStyle = `rgba(200, 220, 255, ${opacity})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
      ctx.stroke();
    }
  }

  /**
   * Clear particle canvas
   */
  clear(): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /**
   * Resize canvas
   */
  resize(width: number, height: number): void {
    this.canvas.width = width;
    this.canvas.height = height;
  }
}
