import { NextRequest, NextResponse } from 'next/server';
import { storage } from '@/lib/storage';

/**
 * GET /api/preset/:id
 * Load a preset by ID
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const preset = await storage.loadPreset(params.id);

    if (!preset) {
      return NextResponse.json({ error: 'Preset not found' }, { status: 404 });
    }

    return NextResponse.json(preset);
  } catch (error) {
    console.error('Failed to load preset:', error);
    return NextResponse.json({ error: 'Failed to load preset' }, { status: 500 });
  }
}
