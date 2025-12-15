'use client';

import { useSimulationStore } from '@/store/simulation-store';
import { Button } from './ui/button';
import { Slider } from './ui/slider';
import { PRESETS } from '@/simulation/solver';
import { Play, Pause, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import { VisualizationMode } from '@/render/webgl-renderer';

export function ControlPanel() {
  const {
    isRunning,
    speed,
    seed,
    params,
    visualizationMode,
    showParticles,
    showControls,
    toggleRunning,
    setSpeed,
    reseed,
    updateParams,
    loadPreset,
    setVisualizationMode,
    toggleParticles,
    toggleControls,
  } = useSimulationStore();

  const vizModes: VisualizationMode[] = [
    'composite',
    'temperature',
    'humidity',
    'wind',
    'cloud',
    'pressure',
  ];

  return (
    <div
      className={`absolute left-0 top-0 bottom-0 w-80 bg-card/95 backdrop-blur-sm border-r border-border transition-transform duration-300 ${
        showControls ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      {/* Toggle button */}
      <button
        onClick={toggleControls}
        className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-full bg-card/95 p-2 rounded-r-md border border-l-0 border-border hover:bg-accent"
      >
        {showControls ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}
      </button>

      <div className="h-full overflow-y-auto p-6 space-y-6">
        <div>
          <h2 className="text-2xl font-bold mb-1">Weather Chaos</h2>
          <p className="text-sm text-muted-foreground">Closed-World Simulation</p>
        </div>

        {/* Playback controls */}
        <div className="space-y-3">
          <h3 className="font-semibold text-sm uppercase text-muted-foreground">Controls</h3>
          <div className="flex gap-2">
            <Button onClick={toggleRunning} size="sm" className="flex-1">
              {isRunning ? <Pause size={16} className="mr-2" /> : <Play size={16} className="mr-2" />}
              {isRunning ? 'Pause' : 'Play'}
            </Button>
            <Button onClick={reseed} size="sm" variant="outline">
              <RotateCcw size={16} />
            </Button>
          </div>

          <Slider
            label="Speed"
            value={speed}
            onChange={setSpeed}
            min={0.25}
            max={4}
            step={0.25}
          />

          <div className="text-xs text-muted-foreground">
            Seed: <span className="font-mono">{seed}</span>
          </div>
        </div>

        {/* Presets */}
        <div className="space-y-3">
          <h3 className="font-semibold text-sm uppercase text-muted-foreground">Presets</h3>
          <div className="grid grid-cols-2 gap-2">
            {Object.keys(PRESETS).map((presetName) => (
              <Button
                key={presetName}
                onClick={() => loadPreset(presetName)}
                size="sm"
                variant="outline"
                className="text-xs"
              >
                {presetName}
              </Button>
            ))}
          </div>
        </div>

        {/* Visualization */}
        <div className="space-y-3">
          <h3 className="font-semibold text-sm uppercase text-muted-foreground">Visualization</h3>

          <div className="space-y-2">
            <label className="text-sm">Mode</label>
            <select
              value={visualizationMode}
              onChange={(e) => setVisualizationMode(e.target.value as VisualizationMode)}
              className="w-full bg-background border border-input rounded-md px-3 py-2 text-sm"
            >
              {vizModes.map((mode) => (
                <option key={mode} value={mode}>
                  {mode.charAt(0).toUpperCase() + mode.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={showParticles}
              onChange={toggleParticles}
              className="w-4 h-4 rounded accent-primary"
            />
            Show Precipitation
          </label>
        </div>

        {/* Physical Parameters */}
        <div className="space-y-3">
          <h3 className="font-semibold text-sm uppercase text-muted-foreground">
            Physical Parameters
          </h3>

          <Slider
            label="Viscosity"
            value={params.viscosity}
            onChange={(v) => updateParams({ viscosity: v })}
            min={0.00001}
            max={0.001}
            step={0.00001}
          />

          <Slider
            label="Buoyancy"
            value={params.buoyancy}
            onChange={(v) => updateParams({ buoyancy: v })}
            min={0}
            max={1}
            step={0.01}
          />

          <Slider
            label="Vorticity Confinement"
            value={params.vorticityConfinement}
            onChange={(v) => updateParams({ vorticityConfinement: v })}
            min={0}
            max={0.5}
            step={0.01}
          />

          <Slider
            label="Temp Diffusion"
            value={params.diffusionTemp}
            onChange={(v) => updateParams({ diffusionTemp: v })}
            min={0.00001}
            max={0.0005}
            step={0.00001}
          />

          <Slider
            label="Humidity Diffusion"
            value={params.diffusionHumidity}
            onChange={(v) => updateParams({ diffusionHumidity: v })}
            min={0.00001}
            max={0.0005}
            step={0.00001}
          />

          <Slider
            label="Condensation Threshold"
            value={params.condensationThreshold}
            onChange={(v) => updateParams({ condensationThreshold: v })}
            min={0.3}
            max={0.9}
            step={0.01}
          />

          <Slider
            label="Precipitation Rate"
            value={params.precipitationRate}
            onChange={(v) => updateParams({ precipitationRate: v })}
            min={0.01}
            max={0.2}
            step={0.01}
          />

          <Slider
            label="Radiative Cooling"
            value={params.radiativeCooling}
            onChange={(v) => updateParams({ radiativeCooling: v })}
            min={0.00001}
            max={0.001}
            step={0.00001}
          />
        </div>

        {/* Chaos Parameters */}
        <div className="space-y-3">
          <h3 className="font-semibold text-sm uppercase text-muted-foreground">
            Chaos Parameters
          </h3>

          <Slider
            label="Chaos Intensity"
            value={params.chaosIntensity}
            onChange={(v) => updateParams({ chaosIntensity: v })}
            min={0}
            max={3}
            step={0.1}
          />

          <Slider
            label="Chaos Timescale"
            value={params.chaosTimescale}
            onChange={(v) => updateParams({ chaosTimescale: v })}
            min={0.1}
            max={3}
            step={0.1}
          />

          <Slider
            label="Rare Event Frequency"
            value={params.rareEventFrequency}
            onChange={(v) => updateParams({ rareEventFrequency: v })}
            min={0.001}
            max={0.1}
            step={0.001}
          />
        </div>
      </div>
    </div>
  );
}
