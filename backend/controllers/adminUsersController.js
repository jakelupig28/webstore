import { NextResponse } from 'next/server';
import { getAllUsers, updateUserRole, findUserById, createAuditLog, getDatabaseStatus } from '../db/db';
import { getUserFromRequest } from '../auth/auth';

export async function getUsersHandler() {
  try {
    const users = await getAllUsers();
    const dbStatus = await getDatabaseStatus();
    return NextResponse.json({ users, dbStatus });
  } catch (err) {
    console.error('Get users error:', err);
    return NextResponse.json({ error: 'Failed to fetch users.' }, { status: 500 });
  }
}

export async function updateUserRoleHandler(request) {
  try {
    const actor = getUserFromRequest(request);
    const body = await request.json();
    const { userId, role } = body || {};
    if (!userId || !role) {
      return NextResponse.json({ error: 'userId and role are required.' }, { status: 400 });
    }
    const targetUser = await findUserById(userId);
    await updateUserRole(userId, role);

    await createAuditLog({
      actorId: actor?.id || null,
      actorName: actor?.name || 'Admin',
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'admin',
      action: 'USER_ROLE_UPDATED',
      category: 'users',
      target: targetUser?.email || `User #${userId}`,
      details: `Changed role to "${role}" for ${targetUser?.name || `User #${userId}`}`
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Update user role error:', err);
    return NextResponse.json({ error: 'Failed to update user role.' }, { status: 500 });
  }
}
