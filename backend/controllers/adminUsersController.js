import { NextResponse } from 'next/server';
import {
  getAllUsers,
  updateUserRole,
  updateUserStatus,
  deleteUserById,
  findUserById,
  createAuditLog,
  getDatabaseStatus
} from '../db/db';
import { getUserFromRequest } from '../auth/auth';
import { suspendSupabaseUserByEmail, deleteSupabaseUserByEmail } from '../auth/supabase';
import {
  sendAccountSuspendedEmail,
  sendAccountReactivatedEmail,
  sendAccountDeletedEmail
} from '../auth/mailer';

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
    const { userId, role, status, reason = '' } = body || {};

    if (!userId) {
      return NextResponse.json({ error: 'userId is required.' }, { status: 400 });
    }

    const targetUser = await findUserById(userId);
    if (!targetUser) {
      return NextResponse.json({ error: 'User account not found.' }, { status: 404 });
    }

    // Handle Suspend / Unsuspend action
    if (status === 'suspended' || status === 'active') {
      if (actor && Number(actor.id) === Number(userId)) {
        return NextResponse.json(
          { error: 'You cannot suspend your own currently signed-in admin account.' },
          { status: 400 }
        );
      }

      await updateUserStatus(userId, status);
      await suspendSupabaseUserByEmail(targetUser.email, status === 'suspended');

      const mailRes =
        status === 'suspended'
          ? await sendAccountSuspendedEmail({
              toEmail: targetUser.email,
              toName: targetUser.name,
              reason
            })
          : await sendAccountReactivatedEmail({
              toEmail: targetUser.email,
              toName: targetUser.name
            });

      await createAuditLog({
        actorId: actor?.id || null,
        actorName: actor?.name || 'Admin',
        actorEmail: actor?.email || '',
        actorRole: actor?.role || 'admin',
        action: status === 'suspended' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
        category: 'users',
        target: targetUser.email,
        details: `${status === 'suspended' ? 'Suspended' : 'Reactivated'} ${targetUser.name}${
          reason ? ` • Reason: ${reason}` : ''
        } • Email: ${mailRes.sent ? 'Delivered via Mailjet' : 'Queued/Not configured'}`
      });

      return NextResponse.json({
        success: true,
        status,
        emailNotification: mailRes
      });
    }

    // Optional Role update
    if (role) {
      await updateUserRole(userId, role);

      await createAuditLog({
        actorId: actor?.id || null,
        actorName: actor?.name || 'Admin',
        actorEmail: actor?.email || '',
        actorRole: actor?.role || 'admin',
        action: 'USER_ROLE_UPDATED',
        category: 'users',
        target: targetUser.email,
        details: `Changed role to "${role}" for ${targetUser.name}`
      });

      return NextResponse.json({ success: true, role });
    }

    return NextResponse.json({ error: 'status or role is required.' }, { status: 400 });
  } catch (err) {
    console.error('Update user error:', err);
    return NextResponse.json({ error: 'Failed to update user account.' }, { status: 500 });
  }
}

export async function deleteUserHandler(request) {
  try {
    const actor = getUserFromRequest(request);
    const body = await request.json();
    const { userId, confirmEmail = '', reason = '' } = body || {};

    if (!userId) {
      return NextResponse.json({ error: 'userId is required.' }, { status: 400 });
    }

    const targetUser = await findUserById(userId);
    if (!targetUser) {
      return NextResponse.json({ error: 'User account not found.' }, { status: 404 });
    }

    if (actor && Number(actor.id) === Number(userId)) {
      return NextResponse.json(
        { error: 'You cannot delete your own currently signed-in admin account.' },
        { status: 400 }
      );
    }

    if (String(confirmEmail).trim().toLowerCase() !== String(targetUser.email).trim().toLowerCase()) {
      return NextResponse.json(
        { error: 'Typed confirmation email does not match the user email address.' },
        { status: 400 }
      );
    }

    await deleteUserById(userId);
    await deleteSupabaseUserByEmail(targetUser.email);

    const mailRes = await sendAccountDeletedEmail({
      toEmail: targetUser.email,
      toName: targetUser.name,
      reason
    });

    await createAuditLog({
      actorId: actor?.id || null,
      actorName: actor?.name || 'Admin',
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'admin',
      action: 'USER_DELETED',
      category: 'users',
      target: targetUser.email,
      details: `Permanently deleted ${targetUser.name} (${targetUser.email})${
        reason ? ` • Reason: ${reason}` : ''
      } • Email: ${mailRes.sent ? 'Delivered via Mailjet' : 'Queued/Not configured'}`
    });

    return NextResponse.json({
      success: true,
      deletedEmail: targetUser.email,
      emailNotification: mailRes
    });
  } catch (err) {
    console.error('Delete user error:', err);
    return NextResponse.json({ error: 'Failed to delete user account.' }, { status: 500 });
  }
}
