import { NextResponse } from 'next/server';

// Retired public intake endpoint. The existing private receipt and records are unaffected.
export const dynamic = 'force-dynamic';
function retired() {
  return NextResponse.json({ error: 'New quote requests are not available until checkout is ready.' }, { status: 410, headers: { 'Cache-Control': 'no-store' } });
}
export const POST = retired;
export const GET = retired;
