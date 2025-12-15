'use client';

import { useSimulationStore } from '@/store/simulation-store';
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { ChevronDown, ChevronUp } from 'lucide-react';

export function DiagnosticsPanel() {
  const { metrics, history, showDiagnostics, toggleDiagnostics } = useSimulationStore();

  const regimeColors = {
    CALM: 'text-blue-400',
    ORGANIZED: 'text-green-400',
    CHAOTIC: 'text-yellow-400',
    STORM: 'text-red-400',
  };

  const regimeColor = metrics ? regimeColors[metrics.regime] : '';

  return (
    <div
      className={`absolute right-0 bottom-0 left-0 bg-card/95 backdrop-blur-sm border-t border-border transition-all duration-300 ${
        showDiagnostics ? 'h-64' : 'h-12'
      }`}
    >
      {/* Toggle button */}
      <button
        onClick={toggleDiagnostics}
        className="w-full h-12 flex items-center justify-between px-6 hover:bg-accent"
      >
        <div className="flex items-center gap-4">
          <h3 className="font-semibold">Diagnostics</h3>
          {metrics && (
            <>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Regime:</span>
                <span className={`font-bold ${regimeColor}`}>{metrics.regime}</span>
              </div>
              <div className="text-sm text-muted-foreground">
                Time: {metrics.time.toFixed(1)}s
              </div>
            </>
          )}
        </div>
        {showDiagnostics ? <ChevronDown size={20} /> : <ChevronUp size={20} />}
      </button>

      {showDiagnostics && metrics && (
        <div className="p-6 pt-0 grid grid-cols-2 gap-6">
          {/* Metrics */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-muted-foreground mb-3">Current Values</h4>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <span className="text-muted-foreground">Kinetic Energy:</span>
              <span className="font-mono">{metrics.kineticEnergy.toFixed(4)}</span>

              <span className="text-muted-foreground">Mean Temp:</span>
              <span className="font-mono">{metrics.meanTemperature.toFixed(4)}</span>

              <span className="text-muted-foreground">Mean Humidity:</span>
              <span className="font-mono">{metrics.meanHumidity.toFixed(4)}</span>

              <span className="text-muted-foreground">Mean Cloud:</span>
              <span className="font-mono">{metrics.meanCloud.toFixed(4)}</span>

              <span className="text-muted-foreground">Storm Intensity:</span>
              <span className="font-mono">{metrics.stormIntensity.toFixed(4)}</span>
            </div>
          </div>

          {/* Graphs */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-muted-foreground mb-1">History</h4>
            {history.length > 10 ? (
              <ResponsiveContainer width="100%" height={150}>
                <LineChart data={history}>
                  <XAxis dataKey="time" hide />
                  <YAxis hide domain={[0, 'auto']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '0.5rem',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="kineticEnergy"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    dot={false}
                    name="Kinetic Energy"
                  />
                  <Line
                    type="monotone"
                    dataKey="meanTemperature"
                    stroke="#ef4444"
                    strokeWidth={2}
                    dot={false}
                    name="Temperature"
                  />
                  <Line
                    type="monotone"
                    dataKey="meanHumidity"
                    stroke="#10b981"
                    strokeWidth={2}
                    dot={false}
                    name="Humidity"
                  />
                  <Line
                    type="monotone"
                    dataKey="stormIntensity"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    dot={false}
                    name="Storm Intensity"
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[150px] flex items-center justify-center text-sm text-muted-foreground">
                Collecting data...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
