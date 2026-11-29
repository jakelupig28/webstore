import { NextResponse } from 'next/server';
import {
  findUserByEmail,
  findUserById,
  createUser,
  updateUserProfile,
  createAuditLog,
  getDatabaseStatus
} from '../db/db';
import { hashPassword, verifyPassword, createSessionToken, getUserFromRequest } from '../auth/auth';
import {
  isSupabaseConfigured,
  signUpWithSupabase,
  signInWithSupabase,
  sendPasswordResetWithSupabase,
  syncSupabaseUserProfile,
  getSupabaseAuthStatus
} from '../auth/supabase';

function extractIp(request) {
  return (
    request?.headers?.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request?.headers?.get('x-real-ip') ||
    'unknown'
  );
}

export async function handleRegister(request) {
  try {
    const body = await request.json();
    const { name, email, password, role, birthdate, age, gender, address } = body || {};

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: 'Full name, email, and password are required.' },
        { status: 400 }
      );
    }

    if (String(password).length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    const validRole = role === 'admin' ? 'admin' : 'customer';

    let supabaseAuth = { provider: 'local' };
    if (isSupabaseConfigured()) {
      const sbRes = await signUpWithSupabase({
        email,
        password,
        metadata: {
          full_name: name.trim(),
          role: validRole,
          birthdate: birthdate || '',
          age: age !== undefined && age !== '' ? Number(age) : null,
          gender: gender || '',
          address: address || ''
        }
      });

      if (sbRes.error) {
        return NextResponse.json({ error: sbRes.error }, { status: 400 });
      }
      supabaseAuth = {
        provider: 'supabase',
        supabaseUserId: sbRes.user?.id || null,
        emailConfirmed: Boolean(sbRes.user?.email_confirmed_at)
      };
    }

    const passwordHash = hashPassword(password);
    const user = await createUser({
      name,
      email,
      passwordHash,
      role: validRole,
      birthdate: birthdate || '',
      age: age !== undefined && age !== '' ? Number(age) : null,
      gender: gender || '',
      address: address || ''
    });

    await createAuditLog({
      actorId: user.id,
      actorName: user.name,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'USER_REGISTERED',
      category: 'auth',
      target: user.email,
      details: `New ${user.role} account created via ${supabaseAuth.provider}`,
      ipAddress: extractIp(request)
    });

    const token = createSessionToken(user);
    const response = NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        birthdate: user.birthdate,
        age: user.age,
        gender: user.gender,
        address: user.address
      },
      token,
      auth: supabaseAuth
    });

    response.cookies.set('laro_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7
    });

    return response;
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json(
      { error: 'Failed to register user.' },
      { status: 500 }
    );
  }
}

export async function handleLogin(request) {
  try {
    const body = await request.json();
    const { email, password } = body || {};

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    let user = await findUserByEmail(email);
    let authenticated = false;
    let authProvider = 'local';

    if (isSupabaseConfigured()) {
      const sbRes = await signInWithSupabase({ email, password });
      if (!sbRes.error && sbRes.user) {
        authenticated = true;
        authProvider = 'supabase';
        if (!user) {
          const meta = sbRes.user.user_metadata || {};
          user = await createUser({
            name: meta.full_name || String(email).split('@')[0],
            email,
            passwordHash: hashPassword(password),
            role: meta.role === 'admin' ? 'admin' : 'customer',
            birthdate: meta.birthdate || '',
            age: meta.age ?? null,
            gender: meta.gender || '',
            address: meta.address || ''
          });
        }
      }
    }

    if (!authenticated && user && verifyPassword(password, user.password_hash)) {
      authenticated = true;
    }

    if (!authenticated || !user) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    if (String(user.status || 'active').toLowerCase() === 'suspended') {
      return NextResponse.json(
        {
          error:
            'Your account has been suspended by an administrator. Please check your email or contact LARO SPORTS™ support.'
        },
        { status: 403 }
      );
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      birthdate: user.birthdate || '',
      age: user.age ?? null,
      gender: user.gender || '',
      address: user.address || ''
    };

    await createAuditLog({
      actorId: user.id,
      actorName: user.name,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'USER_LOGIN',
      category: 'auth',
      target: user.email,
      details: `Signed in (${user.role}) via ${authProvider}`,
      ipAddress: extractIp(request)
    });

    const token = createSessionToken(safeUser);
    const response = NextResponse.json({
      user: safeUser,
      token
    });

    response.cookies.set('laro_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7
    });

    return response;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json(
      { error: 'Failed to sign in. Please try again.' },
      { status: 500 }
    );
  }
}

export async function handleMe(request) {
  try {
    const dbStatus = await getDatabaseStatus();
    const authStatus = getSupabaseAuthStatus();
    const sessionUser = getUserFromRequest(request);
    if (!sessionUser) {
      return NextResponse.json({ user: null, dbStatus, authStatus });
    }

    const dbUser = await findUserById(sessionUser.id);
    return NextResponse.json({
      user: dbUser || {
        id: sessionUser.id,
        name: sessionUser.name,
        email: sessionUser.email,
        role: sessionUser.role
      },
      dbStatus,
      authStatus
    });
  } catch {
    return NextResponse.json({ user: null });
  }
}

export async function handleUpdateProfile(request) {
  try {
    const sessionUser = getUserFromRequest(request);
    const body = await request.json();
    const {
      userId,
      name,
      birthdate = '',
      age = null,
      gender = '',
      address = '',
      newPassword = ''
    } = body || {};

    const targetUserId = sessionUser?.id || userId;
    if (!targetUserId) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    if (!name || !String(name).trim()) {
      return NextResponse.json({ error: 'Full name is required.' }, { status: 400 });
    }

    let passwordHash = null;
    if (newPassword && String(newPassword).length > 0) {
      if (String(newPassword).length < 8) {
        return NextResponse.json(
          { error: 'New password must be at least 8 characters long.' },
          { status: 400 }
        );
      }
      passwordHash = hashPassword(newPassword);
    }

    const existing = await findUserById(targetUserId);
    if (!existing) {
      return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    }

    const updated = await updateUserProfile({
      userId: targetUserId,
      name: String(name).trim(),
      birthdate,
      age,
      gender,
      address,
      passwordHash
    });

    if (!updated) {
      return NextResponse.json({ error: 'Failed to update profile.' }, { status: 500 });
    }

    // Sync metadata & optional password change with Supabase Auth
    if (isSupabaseConfigured()) {
      await syncSupabaseUserProfile({
        email: updated.email,
        password: newPassword ? String(newPassword) : null,
        metadata: {
          full_name: updated.name,
          birthdate: updated.birthdate || '',
          age: updated.age ?? null,
          gender: updated.gender || '',
          address: updated.address || ''
        }
      });
    }

    const changedFields = [];
    if (existing.name !== updated.name) changedFields.push(`name ("${existing.name}" → "${updated.name}")`);
    if ((existing.birthdate || '') !== (updated.birthdate || '')) changedFields.push('birthdate');
    if (String(existing.age ?? '') !== String(updated.age ?? '')) changedFields.push('age');
    if ((existing.gender || '') !== (updated.gender || '')) changedFields.push(`gender (${updated.gender})`);
    if ((existing.address || '') !== (updated.address || '')) changedFields.push('address');
    if (passwordHash) changedFields.push('password');

    await createAuditLog({
      actorId: updated.id,
      actorName: updated.name,
      actorEmail: updated.email,
      actorRole: updated.role,
      action: passwordHash ? 'PROFILE_AND_PASSWORD_UPDATED' : 'PROFILE_UPDATED',
      category: 'profile',
      target: updated.email,
      details:
        changedFields.length > 0
          ? `Updated: ${changedFields.join(', ')}`
          : 'Saved profile details',
      ipAddress: extractIp(request)
    });

    const token = createSessionToken(updated);
    const response = NextResponse.json({
      success: true,
      user: updated,
      token
    });

    response.cookies.set('laro_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7
    });

    return response;
  } catch (err) {
    console.error('Update profile error:', err);
    return NextResponse.json({ error: 'Failed to update profile.' }, { status: 500 });
  }
}

export async function handleLogout(request) {
  const sessionUser = getUserFromRequest(request);
  if (sessionUser) {
    await createAuditLog({
      actorId: sessionUser.id,
      actorName: sessionUser.name,
      actorEmail: sessionUser.email,
      actorRole: sessionUser.role,
      action: 'USER_LOGOUT',
      category: 'auth',
      target: sessionUser.email,
      details: 'User signed out',
      ipAddress: extractIp(request)
    });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set('laro_session', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0
  });
  return response;
}

export async function handleForgotPassword(request) {
  try {
    const body = await request.json();
    const { email } = body || {};

    if (!email) {
      return NextResponse.json({ error: 'Email address is required.' }, { status: 400 });
    }

    await createAuditLog({
      actorName: email,
      actorEmail: email,
      actorRole: 'customer',
      action: 'PASSWORD_RESET_REQUESTED',
      category: 'auth',
      target: email,
      details: `Password reset requested via ${isSupabaseConfigured() ? 'Supabase Auth' : 'local'}`,
      ipAddress: extractIp(request)
    });

    if (isSupabaseConfigured()) {
      const origin = request.headers.get('origin') || '';
      const res = await sendPasswordResetWithSupabase(email, origin ? `${origin}/Login` : undefined);
      if (res.error) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      return NextResponse.json({
        success: true,
        provider: 'supabase',
        message: `Password reset email sent to ${email} via Supabase Auth.`
      });
    }

    return NextResponse.json({
      success: true,
      provider: 'local',
      message: `If an account exists for ${email}, password recovery instructions have been queued.`
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    return NextResponse.json({ error: 'Failed to process password reset.' }, { status: 500 });
  }
}
