import { NextResponse } from 'next/server';
import { getAuditLogs } from '../db/db';

export async function getAuditLogsHandler(request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category') || 'all';
    const search = searchParams.get('search') || '';
    const limit = Number(searchParams.get('limit') || 250);

    const logs = await getAuditLogs({ limit, category, search });
    return NextResponse.json({ logs });
  } catch (err) {
    console.error('Get audit logs error:', err);
    return NextResponse.json({ error: 'Failed to load audit logs.' }, { status: 500 });
  }
}
