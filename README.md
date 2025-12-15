# Weather Chaos Simulator

A fully-featured closed-environment weather simulation that runs entirely in the browser. Built with Next.js and deployed on Vercel, this simulation exhibits emergent chaotic behavior with regime switching between calm, organized patterns, chaotic turbulence, and violent storms.

🌪️ **Runs indefinitely with endless emergent patterns**

## Features

- **Emergent Chaos**: Watch as the system naturally transitions between calm weather, organized patterns, chaotic turbulence, and storms without any user input
- **Deterministic from Seed**: Same seed = same weather evolution (on the same hardware)
- **Runs Forever**: No repeating loops - the simulation uses chaotic attractors and rare events to create endless variety
- **Real-time Visualization**: Multiple view modes (composite weather, temperature, humidity, wind, clouds, pressure)
- **Interactive Controls**: Adjust physical and chaos parameters in real-time
- **Performance Optimized**: WebGL2 rendering with fixed-timestep simulation for smooth 60 FPS
- **Fully Client-Side**: No server required - perfect for Vercel deployment

## Physics Model

### Core Equations

The simulation implements a plausible-but-performant 2D weather model:

1. **Incompressible Navier-Stokes** (Stable Fluids method)
   - Semi-Lagrangian advection for stability
   - Jacobi iteration for pressure projection
   - Vorticity confinement to encourage visible vortices

2. **Advection-Diffusion** for scalar fields
   - Temperature field with heating/cooling
   - Humidity field with moisture sources
   - Cloud water with condensation/evaporation

3. **Coupling Terms**
   - **Buoyancy**: Temperature differences drive vertical flow (warm air rises)
   - **Condensation**: Humidity → clouds when saturation threshold exceeded
   - **Precipitation**: Dense clouds → rain, which cools the air
   - **Latent Heat**: Condensation releases heat (positive feedback)

4. **Energy Sources/Sinks**
   - Radiative cooling (energy dissipation)
   - Chaos-driven heating/cooling patterns
   - Rare events (solar pulses, cold snaps, moisture injection)

### Regime Switching Mechanism

The simulation achieves indefinite non-repeating behavior through:

- **Lorenz Attractor**: A chaotic dynamical system that modulates heating, cooling, and moisture patterns
- **Low-Frequency Noise**: Perlin noise fields that evolve slowly in time
- **Rare Events**: Stochastic pulses that push the system between regimes
- **Coupled Oscillations**: Temperature and humidity feedback loops create natural cycles

The combination creates a system that:
- Sometimes settles into calm, laminar flow
- Develops organized convection cells and fronts
- Transitions abruptly into chaotic turbulence
- Generates violent storms with high vorticity
- Returns to calm without external forcing

## Technology Stack

- **Next.js 14+** with App Router
- **TypeScript** (strict mode)
- **WebGL2** for rendering
- **Zustand** for state management
- **Tailwind CSS** + shadcn-style components
- **Recharts** for diagnostics graphs
- **Vercel** deployment (zero configuration)

## Getting Started

### Prerequisites

- Node.js 18.17+
- pnpm (recommended) or npm

### Local Development

```bash
# Install dependencies
pnpm install

# Run development server
pnpm dev

# Open http://localhost:3000
```

The app will hot-reload as you edit files.

### Building for Production

```bash
# Build the app
pnpm build

# Run production build locally
pnpm start
```

## Deployment to Vercel

### One-Click Deploy

The easiest way to deploy is to push to GitHub and import to Vercel:

1. Push this repository to GitHub
2. Go to [Vercel](https://vercel.com) and click "New Project"
3. Import your repository
4. Vercel auto-detects Next.js - just click "Deploy"
5. Done! Your simulation is live.

### Vercel Configuration

No special configuration needed! The app:
- Runs entirely client-side (no long-running processes)
- Uses API routes only for optional preset storage
- Works without Vercel KV (gracefully degrades to localStorage)
- Builds with standard `next build`

### Optional: Vercel KV Setup

To enable server-side preset sharing:

1. Enable Vercel KV in your project dashboard
2. Install the KV package: `pnpm add @vercel/kv`
3. Uncomment KV code in `lib/storage.ts`
4. Redeploy

Without KV, presets are stored locally in the browser.

## Architecture

```
weather/
├── simulation/          # Core physics engine
│   ├── engine.ts       # Main simulation orchestrator
│   ├── fields.ts       # Scalar/vector field data structures
│   ├── solver.ts       # Fluid dynamics solver
│   ├── chaos.ts        # Chaos driver (Lorenz attractor, events)
│   └── rng.ts          # Seeded random number generator
├── render/             # Visualization
│   ├── webgl-renderer.ts  # WebGL2 rendering pipeline
│   ├── particles.ts    # Precipitation particle system
│   └── shaders/        # GLSL shaders
├── components/         # React UI components
│   ├── SimCanvas.tsx   # Main simulation canvas
│   ├── ControlPanel.tsx
│   └── DiagnosticsPanel.tsx
├── store/              # Zustand state management
│   └── simulation-store.ts
├── app/                # Next.js app
│   ├── page.tsx        # Main page (dynamic imports)
│   ├── layout.tsx
│   └── api/            # API routes for presets
└── lib/                # Utilities
    └── storage.ts      # Storage adapter (KV/localStorage)
```

## Usage

### Controls

- **Play/Pause**: Start or stop the simulation
- **Speed**: Adjust simulation speed (0.25x to 4x)
- **Reseed**: Generate a new random seed and reset

### Presets

- **Zen Pond**: Mostly calm with gentle flows
- **Restless Atmosphere**: Balanced chaos and calm
- **Apocalypse Box**: Frequent violent storms
- **Emergent Patterns**: Stable convection cells that periodically break down

### Visualization Modes

- **Composite**: Layered weather view (default, most realistic)
- **Temperature**: Blue (cold) to red (hot)
- **Humidity**: Brown (dry) to teal (humid)
- **Wind**: Color-coded by direction, brightness by speed
- **Cloud**: Cloud density only
- **Pressure**: Velocity magnitude

### Parameters

**Physical:**
- Viscosity: Resistance to flow
- Buoyancy: How strongly temperature drives convection
- Vorticity Confinement: Encourages visible vortices
- Diffusion rates: How quickly fields spread
- Condensation threshold: When clouds form
- Precipitation rate: How fast clouds rain out
- Radiative cooling: Energy dissipation rate

**Chaos:**
- Chaos Intensity: Overall strength of chaos forcing
- Chaos Timescale: How fast chaos evolves
- Rare Event Frequency: How often regime-changing events occur

## Determinism

The simulation is deterministic given:
- A seed value
- Fixed parameters
- Fixed timestep (1/60 second)

**Caveats:**
- WebGL precision varies slightly between GPUs
- For byte-perfect reproducibility, use the same device
- Different parameter values produce different evolutions

## Performance

**Typical performance:**
- 60 FPS on most laptops (256×256 grid)
- ~5-10ms per simulation step
- ~2-3ms per render

**Tuning tips:**
- Lower grid resolution (edit `SIM_WIDTH/HEIGHT` in `SimCanvas.tsx`)
- Reduce Jacobi iterations (faster but less accurate pressure solve)
- Disable particle system if needed
- Reduce history length in diagnostics

**Troubleshooting:**
- If WebGL2 is not available, you'll see an error
- Check browser console for details
- Try a different browser (Chrome/Edge recommended)

## Boundary Conditions

The simulation uses **toroidal (wraparound) boundaries** by default. This creates a seamless, infinite-feeling world where weather patterns can circulate continuously.

You can change to **reflective boundaries** by modifying the `boundaryMode` parameter in the simulation settings.

## Headless Mode (Testing)

The simulation can run without rendering:

```typescript
import { WeatherSimulation } from './simulation/engine';

const sim = new WeatherSimulation(256, 256, 12345);

for (let i = 0; i < 100; i++) {
  sim.step(1/60);
}

const metrics = sim.getMetrics();
console.log(metrics);
```

This is useful for:
- Unit testing determinism
- Parameter sweeps
- Benchmarking

## How Regime Switching Works

The key to endless, non-repeating behavior is the **chaos driver** system:

1. **Lorenz Attractor**: Generates chaotic but smooth parameter variations
   - Modulates heating/cooling patterns spatially and temporally
   - Creates natural oscillations with unpredictable phase shifts
   - Never repeats exactly (chaotic system)

2. **Low-Frequency Noise**: Perlin noise with slowly evolving phases
   - Provides spatial structure to forcing patterns
   - Changes character over long timescales
   - Prevents uniform, boring states

3. **Rare Events**: Stochastic "kicks" to the system
   - Solar pulses (sudden heating)
   - Cold snaps (sudden cooling)
   - Moisture injection (sudden humidity increase)
   - Push system between attractors

4. **Physical Feedback**: The weather itself influences future weather
   - Condensation releases heat → more convection → more clouds
   - Precipitation cools air → suppresses convection → clears skies
   - Vortices stretch temperature gradients → new fronts

Together, these create a system that explores its entire phase space indefinitely, with:
- **Calm periods** when chaos forcing is weak and dissipation dominates
- **Organized patterns** when instabilities saturate into stable structures
- **Chaotic turbulence** when multiple unstable modes compete
- **Storms** when rare events or feedback loops create extreme conditions

## Performance Notes

The simulation is optimized for real-time performance:

- **Fixed Timestep**: Ensures consistent physics regardless of frame rate
- **Accumulator Pattern**: Catches up when frames are slow, prevents spiral of death
- **Semi-Lagrangian Advection**: Allows large timesteps without instability
- **Jacobi Iteration**: Simple, parallelizable (could be moved to GPU)
- **WebGL Textures**: Efficient GPU memory layout for field data

Future optimizations could include:
- WebGPU compute shaders for simulation (10-100x faster)
- Adaptive grid refinement
- Multi-resolution timestepping

## License

MIT

## Credits

Inspired by:
- Jos Stam's "Stable Fluids" (SIGGRAPH 1999)
- Edward Lorenz's chaotic weather models
- The endless beauty of fluid dynamics

---

**Enjoy the chaos!** 🌪️⛈️🌈
