import { SimulationParams } from '@/simulation/solver';

export interface PresetData {
  seed: number;
  params: Partial<SimulationParams>;
  createdAt: number;
}

/**
 * Storage adapter that gracefully degrades from Vercel KV to localStorage
 */
class StorageAdapter {
  private kvAvailable: boolean = false;

  constructor() {
    // Check if we're in browser and have localStorage
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('_test', '1');
        localStorage.removeItem('_test');
      } catch (e) {
        console.warn('localStorage not available');
      }
    }
  }

  /**
   * Generate short ID for preset
   */
  private generateId(): string {
    return Math.random().toString(36).substring(2, 9);
  }

  /**
   * Save preset (server-side with KV, client-side with localStorage)
   */
  async savePreset(data: PresetData): Promise<string> {
    const id = this.generateId();

    if (typeof window === 'undefined') {
      // Server-side: Try to use Vercel KV if available
      try {
        // In a real deployment, you'd use @vercel/kv here
        // For now, we'll just return the id
        // const kv = await import('@vercel/kv');
        // await kv.set(`preset:${id}`, data);
        console.log('KV not configured, preset not persisted');
      } catch (e) {
        console.error('Failed to save to KV:', e);
      }
    } else {
      // Client-side: Use localStorage
      try {
        const key = `weather-preset:${id}`;
        localStorage.setItem(key, JSON.stringify(data));
      } catch (e) {
        console.error('Failed to save to localStorage:', e);
      }
    }

    return id;
  }

  /**
   * Load preset
   */
  async loadPreset(id: string): Promise<PresetData | null> {
    if (typeof window === 'undefined') {
      // Server-side: Try KV
      try {
        // const kv = await import('@vercel/kv');
        // return await kv.get<PresetData>(`preset:${id}`);
        return null;
      } catch (e) {
        console.error('Failed to load from KV:', e);
        return null;
      }
    } else {
      // Client-side: Use localStorage
      try {
        const key = `weather-preset:${id}`;
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : null;
      } catch (e) {
        console.error('Failed to load from localStorage:', e);
        return null;
      }
    }
  }
}

export const storage = new StorageAdapter();
