import { NextResponse } from 'next/server';
import { findUserByEmail, findUserById, createUser, getDatabaseStatus } from '../db/db';
import { hashPassword, verifyPassword, createSessionToken, getUserFromRequest } from '../auth/auth';
import {
  isSupabaseConfigured,
  signUpWithSupabase,
  signInWithSupabase,
  sendPasswordResetWithSupabase,
  getSupabaseAuthStatus
} from '../auth/supabase';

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

    // Sync registration with Supabase Auth if configured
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

    // 1. Try Supabase Auth first when configured
    if (isSupabaseConfigured()) {
      const sbRes = await signInWithSupabase({ email, password });
      if (!sbRes.error && sbRes.user) {
        authenticated = true;
        // Auto-provision profile in Turso/MySQL if user signed up directly in Supabase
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

    // 2. Fallback to Turso/MySQL hashed password verification (supports seeded admin & local accounts)
    if (!authenticated && user && verifyPassword(password, user.password_hash)) {
      authenticated = true;
    }

    if (!authenticated || !user) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    };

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

export async function handleLogout() {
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
