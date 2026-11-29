'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { VideoBackground } from '../../components/VideoBackground';
import { Loader } from '../../components/Loader';
import { PasswordInput } from '../../components/PasswordInput';

export default function ResetPasswordPage() {
  const router = useRouter();

  const [checkingLink, setCheckingLink] = useState(true);
  const [recoveryAuth, setRecoveryAuth] = useState({
    accessToken: '',
    refreshToken: '',
    tokenHash: '',
    token: ''
  });
  const [linkError, setLinkError] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;

    async function parseRecoveryParams() {
      if (typeof window === 'undefined') return;
      try {
        const searchParams = new URLSearchParams(window.location.search || '');
        const hashRaw = (window.location.hash || '').replace(/^#/, '');
        const hashParams = new URLSearchParams(hashRaw);

        // Check for Supabase error parameters (e.g. expired or already-used link)
        const errCode = hashParams.get('error') || searchParams.get('error');
        const errDesc =
          hashParams.get('error_description') || searchParams.get('error_description');
        if (errCode || errDesc) {
          if (active) {
            setLinkError(
              decodeURIComponent(errDesc || 'This password reset link is invalid or has expired.')
                .replace(/\+/g, ' ')
            );
            setCheckingLink(false);
          }
          return;
        }

        const hashAccess = hashParams.get('access_token') || '';
        const hashRefresh = hashParams.get('refresh_token') || '';
        const queryTokenHash = searchParams.get('token_hash') || '';
        const queryToken = searchParams.get('token') || '';
        const pkceCode = searchParams.get('code') || '';

        // 1. Supabase Implicit Recovery Link (#access_token=...&type=recovery)
        if (hashAccess) {
          if (active) {
            setRecoveryAuth({
              accessToken: hashAccess,
              refreshToken: hashRefresh,
              tokenHash: '',
              token: ''
            });
            setCheckingLink(false);
          }
          return;
        }

        // 2. Supabase OTP Recovery Link (?token_hash=...&type=recovery)
        if (queryTokenHash) {
          if (active) {
            setRecoveryAuth({
              accessToken: '',
              refreshToken: '',
              tokenHash: queryTokenHash,
              token: ''
            });
            setCheckingLink(false);
          }
          return;
        }

        // 3. Supabase PKCE Recovery Link (?code=...)
        if (pkceCode) {
          const sbUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '')
            .trim()
            .replace(/\/rest\/v1\/?$/i, '')
            .replace(/\/+$/, '');
          const sbAnon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
          if (sbUrl && sbAnon) {
            const supabase = createClient(sbUrl, sbAnon);
            const { data, error: exErr } = await supabase.auth.exchangeCodeForSession(pkceCode);
            if (!exErr && data?.session?.access_token) {
              if (active) {
                setRecoveryAuth({
                  accessToken: data.session.access_token,
                  refreshToken: data.session.refresh_token || '',
                  tokenHash: '',
                  token: ''
                });
                setCheckingLink(false);
              }
              return;
            }
          }
          if (active) {
            setLinkError(
              'Unable to verify this recovery link. Please request a fresh password reset email.'
            );
            setCheckingLink(false);
          }
          return;
        }

        // 4. Signed Single-Use Reset Token (?token=...)
        if (queryToken) {
          if (active) {
            setRecoveryAuth({
              accessToken: '',
              refreshToken: '',
              tokenHash: '',
              token: queryToken
            });
            setCheckingLink(false);
          }
          return;
        }

        // No valid recovery parameter present
        if (active) {
          setLinkError(
            'No password reset token found. Please click the reset link from your email or request a new one below.'
          );
          setCheckingLink(false);
        }
      } catch {
        if (active) {
          setLinkError('Could not validate reset link. Please request a new password reset email.');
          setCheckingLink(false);
        }
      }
    }

    parseRecoveryParams();
    return () => {
      active = false;
    };
  }, []);

  const passwordsMatch = Boolean(confirmPassword) && newPassword === confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newPassword,
          confirmPassword,
          accessToken: recoveryAuth.accessToken,
          refreshToken: recoveryAuth.refreshToken,
          tokenHash: recoveryAuth.tokenHash,
          token: recoveryAuth.token
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to update password. Please request a new reset link.');
        return;
      }

      setSuccessMsg(
        data.message || 'Password updated successfully! Redirecting you to Sign In...'
      );
      setTimeout(() => {
        router.push('/Login');
      }, 2200);
    } catch {
      setError('Network error while resetting password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const labelStyle = {
    display: 'block',
    fontFamily: "'Poppins', sans-serif",
    fontSize: '10px',
    fontWeight: 700,
    letterSpacing: '1.4px',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.72)',
    marginBottom: '6px',
    lineHeight: 1.2
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        minHeight: '100vh',
        overflow: 'hidden',
        background: '#000000',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '76px 20px 80px',
        boxSizing: 'border-box'
      }}
    >
      <Loader />

      {/* Ambient Video Background */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 0,
          overflow: 'hidden',
          pointerEvents: 'none'
        }}
      >
        <VideoBackground
          src="/brand/video brand2.mp4"
          poster="/brand/background stash.jpg"
          style={{ opacity: 0.48 }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(circle at center, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0.88) 100%)'
          }}
        />
      </div>

      {/* Centered Monochrome Reset Password Card */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          width: '100%',
          maxWidth: '430px',
          background: 'rgba(10, 10, 12, 0.88)',
          backdropFilter: 'blur(22px)',
          WebkitBackdropFilter: 'blur(22px)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          borderRadius: '12px',
          padding: '26px 28px',
          color: '#ffffff',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.85)',
          boxSizing: 'border-box'
        }}
      >
        <div
          style={{
            textAlign: 'center',
            paddingBottom: '14px',
            marginBottom: '18px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.12)'
          }}
        >
          <span
            style={{
              fontFamily: "'Poppins', sans-serif",
              fontSize: '10px',
              fontWeight: 600,
              letterSpacing: '2.2px',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.52)',
              display: 'block',
              marginBottom: '5px'
            }}
          >
            ACCOUNT RECOVERY
          </span>
          <h2
            style={{
              fontFamily: "'Poppins', sans-serif",
              fontSize: '21px',
              fontWeight: 800,
              letterSpacing: '2px',
              textTransform: 'uppercase',
              margin: 0,
              color: '#ffffff'
            }}
          >
            SET NEW PASSWORD
          </h2>
        </div>

        {checkingLink ? (
          <div style={{ padding: '24px 0', textAlign: 'center', fontSize: '12.5px', color: 'rgba(255,255,255,0.68)' }}>
            Verifying your recovery link...
          </div>
        ) : linkError ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                background: 'rgba(239, 68, 68, 0.16)',
                border: '1px solid rgba(239, 68, 68, 0.45)',
                color: '#fca5a5',
                padding: '12px 14px',
                borderRadius: '6px',
                fontSize: '12px',
                lineHeight: 1.5,
                textAlign: 'center'
              }}
            >
              {linkError}
            </div>
            <Link
              href="/Login?forgot=1"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '40px',
                background: '#ffffff',
                color: '#000000',
                borderRadius: '6px',
                fontSize: '11.5px',
                fontWeight: 800,
                letterSpacing: '1.5px',
                textTransform: 'uppercase',
                textDecoration: 'none'
              }}
            >
              REQUEST NEW RESET LINK
            </Link>
            <Link
              href="/Login"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '36px',
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.2)',
                color: '#ffffff',
                borderRadius: '6px',
                fontSize: '11.5px',
                fontWeight: 600,
                textDecoration: 'none'
              }}
            >
              Back to Sign In
            </Link>
          </div>
        ) : successMsg ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                background: 'rgba(34, 197, 94, 0.16)',
                border: '1px solid rgba(34, 197, 94, 0.45)',
                color: '#86efac',
                padding: '12px 14px',
                borderRadius: '6px',
                fontSize: '12.5px',
                lineHeight: 1.5,
                textAlign: 'center',
                fontWeight: 600
              }}
            >
              {successMsg}
            </div>
            <Link
              href="/Login"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '40px',
                background: '#ffffff',
                color: '#000000',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 800,
                letterSpacing: '1.5px',
                textTransform: 'uppercase',
                textDecoration: 'none'
              }}
            >
              PROCEED TO SIGN IN
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
          >
            <p
              style={{
                fontSize: '12px',
                color: 'rgba(255,255,255,0.68)',
                lineHeight: 1.5,
                margin: 0,
                textAlign: 'center'
              }}
            >
              Choose a strong new password (minimum 8 characters) for your LARO SPORTS™ account.
            </p>

            {error && (
              <div
                style={{
                  background: 'rgba(239, 68, 68, 0.16)',
                  border: '1px solid rgba(239, 68, 68, 0.45)',
                  color: '#fca5a5',
                  padding: '9px 12px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  textAlign: 'center'
                }}
              >
                {error}
              </div>
            )}

            <div>
              <label style={labelStyle}>NEW PASSWORD</label>
              <PasswordInput
                required
                minLength={8}
                height="40px"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 8 characters"
                autoComplete="new-password"
                status={
                  !newPassword
                    ? 'neutral'
                    : newPassword.length < 8
                      ? 'invalid'
                      : 'valid'
                }
                helperText={
                  !newPassword
                    ? ''
                    : newPassword.length < 8
                      ? `Minimum 8 characters (${newPassword.length}/8)`
                      : 'Strong length (8+ characters)'
                }
              />
            </div>

            <div>
              <label style={labelStyle}>CONFIRM NEW PASSWORD</label>
              <PasswordInput
                required
                minLength={8}
                height="40px"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                autoComplete="new-password"
                status={
                  !confirmPassword
                    ? 'neutral'
                    : passwordsMatch
                      ? 'valid'
                      : 'invalid'
                }
                helperText={
                  !confirmPassword
                    ? ''
                    : passwordsMatch
                      ? 'Passwords match'
                      : 'Passwords do not match'
                }
              />
            </div>

            <button
              type="submit"
              disabled={submitting || newPassword.length < 8 || !passwordsMatch}
              style={{
                width: '100%',
                height: '40px',
                background:
                  submitting || newPassword.length < 8 || !passwordsMatch
                    ? 'rgba(255,255,255,0.45)'
                    : '#ffffff',
                color: '#000000',
                border: 'none',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 800,
                letterSpacing: '1.8px',
                textTransform: 'uppercase',
                cursor:
                  submitting || newPassword.length < 8 || !passwordsMatch
                    ? 'not-allowed'
                    : 'pointer'
              }}
            >
              {submitting ? 'UPDATING PASSWORD...' : 'UPDATE PASSWORD'}
            </button>

            <Link
              href="/Login"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '34px',
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.2)',
                color: '#ffffff',
                borderRadius: '6px',
                fontSize: '11.5px',
                fontWeight: 600,
                textDecoration: 'none'
              }}
            >
              Back to Sign In
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}
