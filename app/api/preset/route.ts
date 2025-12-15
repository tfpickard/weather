import { NextRequest, NextResponse } from 'next/server';
import { storage, PresetData } from '@/lib/storage';

/**
 * POST /api/preset
 * Save a new preset
 */
export async function POST(req: NextRequest) {
  try {
    const data: PresetData = await req.json();

    // Validate data
    if (!data.seed || !data.params) {
      return NextResponse.json({ error: 'Invalid preset data' }, { status: 400 });
    }

    // Save preset
    const id = await storage.savePreset({
      ...data,
      createdAt: Date.now(),
    });

    return NextResponse.json({ id });
  } catch (error) {
    console.error('Failed to save preset:', error);
    return NextResponse.json({ error: 'Failed to save preset' }, { status: 500 });
  }
}
