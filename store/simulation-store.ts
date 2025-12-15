import { create } from 'zustand';
import { SimulationParams, DEFAULT_PARAMS, PRESETS } from '../simulation/solver';
import { SimulationMetrics } from '../simulation/engine';
import { VisualizationMode } from '../render/webgl-renderer';

/**
 * History entry for diagnostics graphs
 */
interface HistoryEntry {
  time: number;
  kineticEnergy: number;
  meanTemperature: number;
  meanHumidity: number;
  stormIntensity: number;
}

interface SimulationState {
  // Simulation control
  isRunning: boolean;
  speed: number;
  seed: number;

  // Parameters
  params: SimulationParams;

  // Visualization
  visualizationMode: VisualizationMode;
  showParticles: boolean;

  // Metrics
  metrics: SimulationMetrics | null;
  history: HistoryEntry[];
  maxHistoryLength: number;

  // UI state
  showControls: boolean;
  showDiagnostics: boolean;

  // Actions
  toggleRunning: () => void;
  setSpeed: (speed: number) => void;
  setSeed: (seed: number) => void;
  reseed: () => void;
  updateParams: (params: Partial<SimulationParams>) => void;
  loadPreset: (presetName: string) => void;
  setVisualizationMode: (mode: VisualizationMode) => void;
  toggleParticles: () => void;
  updateMetrics: (metrics: SimulationMetrics) => void;
  toggleControls: () => void;
  toggleDiagnostics: () => void;
  reset: () => void;
}

/**
 * Generate random seed
 */
const generateSeed = (): number => {
  return Math.floor(Math.random() * 1000000);
};

/**
 * Zustand store for simulation state
 */
export const useSimulationStore = create<SimulationState>((set, get) => ({
  // Initial state
  isRunning: true,
  speed: 1.0,
  seed: generateSeed(),

  params: { ...DEFAULT_PARAMS },

  visualizationMode: 'composite',
  showParticles: true,

  metrics: null,
  history: [],
  maxHistoryLength: 200,

  showControls: true,
  showDiagnostics: true,

  // Actions
  toggleRunning: () => set((state) => ({ isRunning: !state.isRunning })),

  setSpeed: (speed: number) => set({ speed }),

  setSeed: (seed: number) => set({ seed }),

  reseed: () => set({ seed: generateSeed() }),

  updateParams: (params: Partial<SimulationParams>) =>
    set((state) => ({
      params: { ...state.params, ...params },
    })),

  loadPreset: (presetName: string) => {
    const preset = PRESETS[presetName];
    if (preset) {
      set((state) => ({
        params: { ...state.params, ...preset },
      }));
    }
  },

  setVisualizationMode: (mode: VisualizationMode) =>
    set({ visualizationMode: mode }),

  toggleParticles: () => set((state) => ({ showParticles: !state.showParticles })),

  updateMetrics: (metrics: SimulationMetrics) =>
    set((state) => {
      const newHistory = [
        ...state.history,
        {
          time: metrics.time,
          kineticEnergy: metrics.kineticEnergy,
          meanTemperature: metrics.meanTemperature,
          meanHumidity: metrics.meanHumidity,
          stormIntensity: metrics.stormIntensity,
        },
      ];

      // Keep only recent history
      if (newHistory.length > state.maxHistoryLength) {
        newHistory.shift();
      }

      return {
        metrics,
        history: newHistory,
      };
    }),

  toggleControls: () => set((state) => ({ showControls: !state.showControls })),

  toggleDiagnostics: () =>
    set((state) => ({ showDiagnostics: !state.showDiagnostics })),

  reset: () =>
    set({
      isRunning: false,
      metrics: null,
      history: [],
    }),
}));
