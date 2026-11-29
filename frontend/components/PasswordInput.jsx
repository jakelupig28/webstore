'use client';

import React, { useState } from 'react';

/**
 * Reusable Password Input with Eye Reveal Icon, 8-char min enforcement,
 * and dynamic color indicator (green = valid/match, red = invalid/mismatch, amber = warning).
 */
export function PasswordInput({
  value,
  onChange,
  placeholder = 'Min. 8 characters',
  required = true,
  minLength = 8,
  status = 'neutral', // 'neutral' | 'valid' | 'invalid' | 'warning'
  helperText = '',
  height = '42px',
  style = {},
  autoComplete = 'current-password'
}) {
  const [visible, setVisible] = useState(false);

  const statusColors = {
    neutral: {
      border: 'rgba(255, 255, 255, 0.2)',
      glow: 'none',
      text: 'rgba(255, 255, 255, 0.55)'
    },
    valid: {
      border: '#22c55e',
      glow: '0 0 0 2px rgba(34, 197, 94, 0.22)',
      text: '#4ade80'
    },
    invalid: {
      border: '#ef4444',
      glow: '0 0 0 2px rgba(239, 68, 68, 0.24)',
      text: '#f87171'
    },
    warning: {
      border: '#f59e0b',
      glow: '0 0 0 2px rgba(245, 158, 11, 0.22)',
      text: '#fbbf24'
    }
  };

  const activeColor = statusColors[status] || statusColors.neutral;

  return (
    <div style={{ width: '100%' }}>
      <div style={{ position: 'relative', width: '100%' }}>
        <input
          type={visible ? 'text' : 'password'}
          required={required}
          minLength={minLength}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          style={{
            width: '100%',
            height,
            padding: '0 40px 0 14px',
            background: 'rgba(255, 255, 255, 0.06)',
            border: `1.5px solid ${activeColor.border}`,
            boxShadow: activeColor.glow,
            borderRadius: '6px',
            color: '#ffffff',
            fontSize: '13px',
            boxSizing: 'border-box',
            transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
            ...style
          }}
        />

        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          title={visible ? 'Hide password' : 'Show password'}
          style={{
            position: 'absolute',
            right: '10px',
            top: '50%',
            transform: 'translateY(-50%)',
            background: 'transparent',
            border: 'none',
            padding: '4px',
            cursor: 'pointer',
            color: visible ? '#ffffff' : 'rgba(255, 255, 255, 0.58)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          {visible ? (
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
              <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
              <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
          ) : (
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>

      {helperText && (
        <div
          style={{
            marginTop: '5px',
            fontSize: '10.5px',
            fontWeight: 600,
            color: activeColor.text,
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            letterSpacing: '0.2px'
          }}
        >
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: activeColor.text,
              flexShrink: 0
            }}
          />
          <span>{helperText}</span>
        </div>
      )}
    </div>
  );
}
