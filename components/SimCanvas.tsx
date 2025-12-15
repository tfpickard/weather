'use client';

import { useEffect, useRef, useState } from 'react';
import { useSimulationStore } from '@/store/simulation-store';
import { WeatherSimulation } from '@/simulation/engine';
import { WebGLRenderer } from '@/render/webgl-renderer';
import { ParticleSystem } from '@/render/particles';

const SIM_WIDTH = 256;
const SIM_HEIGHT = 256;
const FIXED_DT = 1 / 60;

export function SimCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<WeatherSimulation | null>(null);
  const rendererRef = useRef<WebGLRenderer | null>(null);
  const particlesRef = useRef<ParticleSystem | null>(null);
  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const accumulatorRef = useRef<number>(0);

  const {
    isRunning,
    speed,
    seed,
    params,
    visualizationMode,
    showParticles,
    updateMetrics,
    reset,
  } = useSimulationStore();

  const [isInitialized, setIsInitialized] = useState(false);

  // Initialize simulation and renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    const particleCanvas = particleCanvasRef.current;
    if (!canvas || !particleCanvas) return;

    try {
      // Create simulation
      const sim = new WeatherSimulation(SIM_WIDTH, SIM_HEIGHT, seed, params);
      simRef.current = sim;

      // Create renderer
      const renderer = new WebGLRenderer(canvas, SIM_WIDTH, SIM_HEIGHT);
      rendererRef.current = renderer;

      // Create particle system
      const particles = new ParticleSystem(particleCanvas, SIM_WIDTH, SIM_HEIGHT);
      particlesRef.current = particles;

      // Initial render
      renderer.updateFields(sim.getFields());
      renderer.render(visualizationMode, 0);

      setIsInitialized(true);
    } catch (error) {
      console.error('Failed to initialize simulation:', error);
    }

    return () => {
      rendererRef.current?.destroy();
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [seed]); // Re-initialize when seed changes

  // Update parameters
  useEffect(() => {
    if (simRef.current) {
      simRef.current.updateParams(params);
    }
  }, [params]);

  // Main simulation loop
  useEffect(() => {
    if (!isInitialized || !simRef.current || !rendererRef.current) return;

    const loop = (currentTime: number) => {
      rafRef.current = requestAnimationFrame(loop);

      if (!simRef.current || !rendererRef.current) return;

      // Delta time in seconds
      const deltaTime = lastTimeRef.current === 0 ? 0 : (currentTime - lastTimeRef.current) / 1000;
      lastTimeRef.current = currentTime;

      if (isRunning && deltaTime > 0) {
        // Accumulator pattern for fixed timestep
        accumulatorRef.current += deltaTime * speed;

        // Limit max steps per frame
        let steps = 0;
        const maxSteps = 5;

        while (accumulatorRef.current >= FIXED_DT && steps < maxSteps) {
          simRef.current.step(FIXED_DT);
          accumulatorRef.current -= FIXED_DT;
          steps++;
        }

        // Update metrics
        const metrics = simRef.current.getMetrics();
        updateMetrics(metrics);

        // Update particle system
        if (particlesRef.current && showParticles) {
          const fields = simRef.current.getFields();
          particlesRef.current.update(fields.cloud, fields.velocity, deltaTime * speed);
        }
      }

      // Render
      const fields = simRef.current.getFields();
      const metrics = simRef.current.getMetrics();

      rendererRef.current.updateFields(fields);
      rendererRef.current.render(visualizationMode, metrics.time);

      // Render particles
      if (particlesRef.current) {
        particlesRef.current.clear();
        if (showParticles) {
          particlesRef.current.render();
        }
      }
    };

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [isInitialized, isRunning, speed, visualizationMode, showParticles, updateMetrics]);

  // Handle canvas resize
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      const particleCanvas = particleCanvasRef.current;
      if (!canvas || !particleCanvas) return;

      const container = canvas.parentElement;
      if (!container) return;

      const width = container.clientWidth;
      const height = container.clientHeight;

      canvas.width = width;
      canvas.height = height;
      particleCanvas.width = width;
      particleCanvas.height = height;

      rendererRef.current?.resize(width, height);
      particlesRef.current?.resize(width, height);
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="relative w-full h-full">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{ imageRendering: 'pixelated' }}
      />
      <canvas
        ref={particleCanvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />
    </div>
  );
}
