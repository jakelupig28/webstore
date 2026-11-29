import { createClient } from '@supabase/supabase-js';

let supabaseServerClient = null;

function cleanSupabaseUrl(rawUrl) {
  return String(rawUrl || '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

export function isSupabaseConfigured() {
  const url = cleanSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  return Boolean(
    url &&
    anonKey &&
    !url.includes('your-project-ref') &&
    !anonKey.includes('your_supabase')
  );
}

export function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;
  if (!supabaseServerClient) {
    supabaseServerClient = createClient(
      cleanSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );
  }
  return supabaseServerClient;
}

export function getSupabaseAdminClient() {
  const url = cleanSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !serviceKey || url.includes('your-project-ref') || serviceKey.includes('your_supabase')) {
    return null;
  }
  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
}

export async function signUpWithSupabase({ email, password, metadata = {} }) {
  const supabase = getSupabaseClient();
  if (!supabase) return { skipped: true };

  const { data, error } = await supabase.auth.signUp({
    email: String(email || '').trim().toLowerCase(),
    password,
    options: {
      data: metadata
    }
  });

  if (error) {
    return { error: error.message };
  }

  return { user: data.user, session: data.session };
}

export async function signInWithSupabase({ email, password }) {
  const supabase = getSupabaseClient();
  if (!supabase) return { skipped: true };

  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(email || '').trim().toLowerCase(),
    password
  });

  if (error) {
    return { error: error.message };
  }

  return { user: data.user, session: data.session };
}

export async function sendPasswordResetWithSupabase(email, redirectTo) {
  const supabase = getSupabaseClient();
  if (!supabase) return { skipped: true };

  const { error } = await supabase.auth.resetPasswordForEmail(
    String(email || '').trim().toLowerCase(),
    redirectTo ? { redirectTo } : undefined
  );

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}

export function getSupabaseAuthStatus() {
  return {
    configured: isSupabaseConfigured(),
    provider: isSupabaseConfigured() ? 'Supabase Auth' : 'Local Session Auth'
  };
}

export async function syncSupabaseUserProfile({ email, password = null, metadata = {} }) {
  const admin = getSupabaseAdminClient();
  if (!admin || !email) return { skipped: true };

  try {
    const { data, error } = await admin.auth.admin.listUsers({ perPage: 200 });
    if (error || !data?.users) return { skipped: true };
    const matched = data.users.find(
      (u) => String(u.email || '').toLowerCase() === String(email).trim().toLowerCase()
    );
    if (!matched) return { skipped: true };

    const updatePayload = {
      user_metadata: {
        ...(matched.user_metadata || {}),
        ...metadata
      }
    };
    if (password) {
      updatePayload.password = password;
    }

    const { error: updateErr } = await admin.auth.admin.updateUserById(matched.id, updatePayload);
    if (updateErr) return { error: updateErr.message };
    return { synced: true };
  } catch (err) {
    return { error: err?.message || 'Supabase profile sync skipped' };
  }
}

export async function suspendSupabaseUserByEmail(email, suspended = true) {
  const admin = getSupabaseAdminClient();
  if (!admin || !email) return { skipped: true };

  try {
    const { data, error } = await admin.auth.admin.listUsers({ perPage: 200 });
    if (error || !data?.users) return { skipped: true };
    const matched = data.users.find(
      (u) => String(u.email || '').toLowerCase() === String(email).trim().toLowerCase()
    );
    if (!matched) return { skipped: true };

    const { error: banErr } = await admin.auth.admin.updateUserById(matched.id, {
      ban_duration: suspended ? '876000h' : 'none'
    });
    if (banErr) return { error: banErr.message };
    return { synced: true };
  } catch (err) {
    return { error: err?.message || 'Supabase suspend skipped' };
  }
}

export async function deleteSupabaseUserByEmail(email) {
  const admin = getSupabaseAdminClient();
  if (!admin || !email) return { skipped: true };

  try {
    const { data, error } = await admin.auth.admin.listUsers({ perPage: 200 });
    if (error || !data?.users) return { skipped: true };
    const matched = data.users.find(
      (u) => String(u.email || '').toLowerCase() === String(email).trim().toLowerCase()
    );
    if (!matched) return { skipped: true };

    const { error: delErr } = await admin.auth.admin.deleteUser(matched.id);
    if (delErr) return { error: delErr.message };
    return { deleted: true };
  } catch (err) {
    return { error: err?.message || 'Supabase delete skipped' };
  }
}

export async function createSupabaseUserByAdmin({ email, password, metadata = {} }) {
  const admin = getSupabaseAdminClient();
  if (admin) {
    try {
      const { data, error } = await admin.auth.admin.createUser({
        email: String(email || '').trim().toLowerCase(),
        password,
        email_confirm: true,
        user_metadata: metadata
      });
      if (error) return { error: error.message };
      return { user: data.user, provider: 'supabase_admin' };
    } catch (err) {
      return { error: err?.message || 'Supabase admin create failed' };
    }
  }
  return await signUpWithSupabase({ email, password, metadata });
}
