'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';

/**
 * Custom streetwear dropdown component (zero native <select> browser UI).
 * Renders its popup menu via React Portal so it never clips inside overflow containers.
 */
export function CustomDropdown({
  value,
  onChange,
  options = [],
  placeholder = 'Select an option',
  required = false,
  disabled = false,
  style = {},
  menuMinWidth,
  size = 'md' // 'sm' | 'md'
}) {
  const [open, setOpen] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState(-1);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 180, openUp: false });
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const normalizedOptions = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );

  const selectedOption = normalizedOptions.find((opt) => String(opt.value) === String(value));

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const estimatedMenuHeight = Math.min(normalizedOptions.length * 38 + 14, 260);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedMenuHeight + 12 && rect.top > estimatedMenuHeight;

    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: rect.left,
      width: Math.max(rect.width, menuMinWidth || 0),
      openUp
    });
  }, [normalizedOptions.length, menuMinWidth]);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleClickOutside = (e) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target) &&
        menuRef.current &&
        !menuRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    const handleScrollOrResize = () => updatePosition();

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, updatePosition]);

  const handleSelect = (opt) => {
    if (opt.disabled) return;
    if (typeof onChange === 'function') {
      onChange(opt.value);
    }
    setOpen(false);
  };

  const isSmall = size === 'sm';

  return (
    <div style={{ position: 'relative', display: 'inline-block', width: style.width || 'auto' }}>
      {/* Hidden input to preserve HTML5 form required validation */}
      {required && (
        <input
          type="text"
          tabIndex={-1}
          required
          value={value || ''}
          onChange={() => {}}
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0,
            pointerEvents: 'none',
            width: '100%',
            height: '100%'
          }}
        />
      )}

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          width: style.width || '100%',
          height: style.height || (isSmall ? '32px' : '42px'),
          padding: style.padding || (isSmall ? '0 10px 0 12px' : '0 12px 0 14px'),
          background: open ? '#18181f' : 'rgba(255, 255, 255, 0.06)',
          border: open
            ? '1px solid rgba(255, 255, 255, 0.65)'
            : '1px solid rgba(255, 255, 255, 0.22)',
          borderRadius: style.borderRadius || '6px',
          color: selectedOption ? '#ffffff' : 'rgba(255, 255, 255, 0.48)',
          fontFamily: "'Poppins', sans-serif",
          fontSize: style.fontSize || (isSmall ? '11px' : '13px'),
          fontWeight: style.fontWeight || (isSmall ? 700 : 500),
          letterSpacing: '0.3px',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.55 : 1,
          boxSizing: 'border-box',
          outline: 'none',
          transition: 'border-color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease',
          boxShadow: open ? '0 0 0 2px rgba(255, 255, 255, 0.14)' : 'none',
          whiteSpace: 'nowrap',
          ...style
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}
        >
          {selectedOption?.dotColor && (
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                background: selectedOption.dotColor,
                flexShrink: 0
              }}
            />
          )}
          <span>{selectedOption ? selectedOption.label : placeholder}</span>
        </span>

        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            flexShrink: 0,
            opacity: 0.78,
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
          }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: coords.top,
              left: Math.min(coords.left, window.innerWidth - coords.width - 12),
              minWidth: coords.width,
              maxWidth: 'calc(100vw - 24px)',
              maxHeight: '260px',
              overflowY: 'auto',
              transform: coords.openUp ? 'translateY(-100%)' : 'translateY(0)',
              zIndex: 99999,
              background: 'rgba(14, 14, 18, 0.97)',
              backdropFilter: 'blur(18px)',
              WebkitBackdropFilter: 'blur(18px)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              borderRadius: '8px',
              padding: '5px',
              boxShadow: '0 16px 40px rgba(0, 0, 0, 0.85)',
              fontFamily: "'Poppins', sans-serif"
            }}
          >
            {normalizedOptions.map((opt, idx) => {
              const isSelected = String(opt.value) === String(value);
              const isHovered = hoveredIdx === idx;
              return (
                <button
                  key={`${opt.value}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(-1)}
                  onClick={() => handleSelect(opt)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: isSmall ? '8px 10px' : '9px 12px',
                    border: 'none',
                    borderRadius: '6px',
                    background: isSelected
                      ? 'rgba(255, 255, 255, 0.14)'
                      : isHovered
                        ? 'rgba(255, 255, 255, 0.08)'
                        : 'transparent',
                    color: opt.disabled
                      ? 'rgba(255, 255, 255, 0.35)'
                      : isSelected
                        ? '#ffffff'
                        : 'rgba(255, 255, 255, 0.82)',
                    fontFamily: "'Poppins', sans-serif",
                    fontSize: isSmall ? '11.5px' : '12.5px',
                    fontWeight: isSelected ? 700 : 500,
                    textAlign: 'left',
                    cursor: opt.disabled ? 'not-allowed' : 'pointer',
                    transition: 'background 0.12s ease, color 0.12s ease'
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    {opt.dotColor && (
                      <span
                        style={{
                          width: '7px',
                          height: '7px',
                          borderRadius: '50%',
                          background: opt.dotColor,
                          flexShrink: 0
                        }}
                      />
                    )}
                    <span>{opt.label}</span>
                  </span>

                  {isSelected && (
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ flexShrink: 0 }}
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
