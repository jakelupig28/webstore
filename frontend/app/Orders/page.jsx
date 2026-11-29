'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useStore } from '../../context/StoreContext';
import { VideoBackground } from '../../components/VideoBackground';
import { Loader } from '../../components/Loader';
import { CustomDropdown } from '../../components/CustomDropdown';
import { PasswordInput } from '../../components/PasswordInput';

const formatPhp = (val) => {
  const num = typeof val === 'number' ? val : parseFloat(val) || 0;
  return new Intl.NumberFormat('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
};

const ORDER_STEPS = ['Pending', 'Processing', 'Shipped', 'Delivered'];

export default function OrdersPage() {
  const { authCalls } = useStore();
  const user = authCalls?.user;

  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'profile'
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  // Edit Profile state
  const [profName, setProfName] = useState('');
  const [profBirthdate, setProfBirthdate] = useState('');
  const [profAge, setProfAge] = useState('');
  const [profGender, setProfGender] = useState('');
  const [profAddress, setProfAddress] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });

  // Respect ?tab=profile when clicking user badge in Navbar
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'profile') {
        setActiveTab('profile');
      }
    }
  }, []);

  // Hydrate profile form from active user
  useEffect(() => {
    if (user) {
      setProfName(user.name || '');
      setProfBirthdate(user.birthdate || '');
      setProfAge(user.age !== null && user.age !== undefined ? String(user.age) : '');
      setProfGender(user.gender || '');
      setProfAddress(user.address || '');
    }
  }, [user]);

  useEffect(() => {
    const fetchOrders = async () => {
      if (!user) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (user?.id) params.set('userId', user.id);
        if (user?.email) params.set('email', user.email);
        if (user?.role === 'admin') params.set('role', 'admin');

        const res = await fetch(`/api/orders?${params.toString()}`, { cache: 'no-store' });
        const data = await res.json();
        if (res.ok && Array.isArray(data.orders)) {
          setOrders(data.orders);
        }
      } catch (err) {
        console.error('Failed to fetch orders', err);
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, [user]);

  const handleBirthdateChange = (e) => {
    const val = e.target.value;
    setProfBirthdate(val);
    if (val) {
      const dob = new Date(val);
      if (!isNaN(dob.getTime())) {
        const today = new Date();
        let calculatedAge = today.getFullYear() - dob.getFullYear();
        const m = today.getMonth() - dob.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) calculatedAge--;
        if (calculatedAge >= 0 && calculatedAge <= 130) {
          setProfAge(String(calculatedAge));
        }
      }
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileMsg({ type: '', text: '' });

    if (!profName.trim()) {
      setProfileMsg({ type: 'error', text: 'Full name cannot be empty.' });
      return;
    }

    if (newPassword || confirmNewPassword) {
      if (newPassword.length < 8) {
        setProfileMsg({ type: 'error', text: 'New password must be at least 8 characters.' });
        return;
      }
      if (newPassword !== confirmNewPassword) {
        setProfileMsg({ type: 'error', text: 'New passwords do not match.' });
        return;
      }
    }

    setSavingProfile(true);
    try {
      await authCalls.updateProfile({
        name: profName.trim(),
        birthdate: profBirthdate,
        age: profAge,
        gender: profGender,
        address: profAddress.trim(),
        newPassword: newPassword || ''
      });
      setNewPassword('');
      setConfirmNewPassword('');
      setProfileMsg({
        type: 'success',
        text: newPassword
          ? 'Profile information and password updated successfully.'
          : 'Profile information saved successfully.'
      });
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.message || 'Failed to update profile.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const statusColor = (status) => {
    switch (status) {
      case 'Delivered':
        return '#4ade80';
      case 'Shipped':
        return '#60a5fa';
      case 'Processing':
        return '#facc15';
      case 'Cancelled':
        return '#f87171';
      default:
        return '#e5e7eb';
    }
  };

  const filteredOrders =
    statusFilter === 'All'
      ? orders
      : orders.filter((o) => String(o.status) === statusFilter);

  const activeCount = orders.filter(
    (o) => !['Delivered', 'Cancelled'].includes(o.status)
  ).length;
  const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;
  const totalSpent = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + (parseFloat(o.total_amount) || 0), 0);

  const labelStyle = {
    display: 'block',
    fontSize: '10px',
    fontWeight: 700,
    letterSpacing: '1.3px',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.72)',
    marginBottom: '6px'
  };

  const inputStyle = {
    width: '100%',
    height: '42px',
    padding: '10px 14px',
    background: 'rgba(255,255,255,0.06)',
    border: '1px solid rgba(255,255,255,0.2)',
    borderRadius: '6px',
    color: '#ffffff',
    fontSize: '13px',
    boxSizing: 'border-box'
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        minHeight: '100vh',
        background: '#000000',
        color: '#ffffff',
        padding: '84px 36px 96px',
        boxSizing: 'border-box'
      }}
    >
      <Loader />

      {/* Full-Screen Ambient Video Background */}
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
          style={{ opacity: 0.45 }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(circle at center, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.9) 100%)'
          }}
        />
      </div>

      <div
        style={{
          position: 'relative',
          zIndex: 10,
          maxWidth: '1120px',
          margin: '0 auto'
        }}
      >
        {/* Portal Header & Clean Tab Switcher */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '16px',
            marginBottom: '22px',
            paddingBottom: '16px',
            borderBottom: '1px solid rgba(255,255,255,0.14)'
          }}
        >
          <div>
            <span
              style={{
                fontSize: '10px',
                letterSpacing: '2.4px',
                textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.52)',
                display: 'block'
              }}
            >
              CUSTOMER PORTAL {user ? `• ${user.email}` : ''}
            </span>
            <h2
              style={{
                fontSize: '24px',
                fontWeight: 800,
                letterSpacing: '1.6px',
                textTransform: 'uppercase',
                margin: '4px 0 0'
              }}
            >
              {activeTab === 'orders' ? 'MY ORDERS' : 'ACCOUNT PROFILE'}
            </h2>
          </div>

          {user && (
            <div
              style={{
                display: 'inline-flex',
                gap: '6px',
                background: 'rgba(255,255,255,0.05)',
                padding: '4px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.14)'
              }}
            >
              {[
                { id: 'orders', label: `My Orders (${orders.length})` },
                { id: 'profile', label: 'Edit Profile' }
              ].map((t) => {
                const isActive = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(t.id);
                      setProfileMsg({ type: '', text: '' });
                    }}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '6px',
                      border: 'none',
                      background: isActive ? '#ffffff' : 'transparent',
                      color: isActive ? '#000000' : 'rgba(255,255,255,0.78)',
                      fontFamily: "'Poppins', sans-serif",
                      fontSize: '11px',
                      fontWeight: 800,
                      letterSpacing: '1px',
                      textTransform: 'uppercase',
                      cursor: 'pointer',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {!user ? (
          <div
            style={{
              background: 'rgba(10,10,12,0.84)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(255,255,255,0.16)',
              borderRadius: '12px',
              padding: '48px 24px',
              textAlign: 'center'
            }}
          >
            <h3 style={{ fontSize: '20px', fontWeight: 700, margin: '0 0 8px' }}>
              Sign in to access your portal
            </h3>
            <p style={{ color: 'rgba(255,255,255,0.62)', fontSize: '13px', marginBottom: '22px' }}>
              Track your LARO SPORTS™ orders, shipping progress, and manage your profile.
            </p>
            <Link
              href="/Login"
              style={{
                display: 'inline-block',
                padding: '11px 26px',
                background: '#ffffff',
                color: '#000000',
                borderRadius: '6px',
                fontSize: '11.5px',
                fontWeight: 800,
                letterSpacing: '1.5px',
                textDecoration: 'none'
              }}
            >
              LOGIN TO ACCOUNT
            </Link>
          </div>
        ) : activeTab === 'orders' ? (
          <>
            {/* Compact 4-Metric Customer Summary Strip */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: '12px',
                marginBottom: '18px'
              }}
            >
              {[
                { label: 'TOTAL ORDERS', value: orders.length, accent: '#ffffff' },
                { label: 'ACTIVE / IN TRANSIT', value: activeCount, accent: '#facc15' },
                { label: 'DELIVERED', value: deliveredCount, accent: '#4ade80' },
                { label: 'LIFETIME SPENT', value: `₱${formatPhp(totalSpent)}`, accent: '#ffffff' }
              ].map((stat) => (
                <div
                  key={stat.label}
                  style={{
                    background: 'rgba(10, 10, 12, 0.82)',
                    backdropFilter: 'blur(18px)',
                    border: '1px solid rgba(255,255,255,0.14)',
                    borderRadius: '10px',
                    padding: '15px 18px'
                  }}
                >
                  <div
                    style={{
                      fontSize: '9.5px',
                      fontWeight: 700,
                      letterSpacing: '1.5px',
                      color: 'rgba(255,255,255,0.48)'
                    }}
                  >
                    {stat.label}
                  </div>
                  <div
                    style={{
                      fontSize: '21px',
                      fontWeight: 800,
                      color: stat.accent,
                      marginTop: '4px'
                    }}
                  >
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Status Filter Pills (shown when orders exist) */}
            {orders.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px',
                  marginBottom: '16px'
                }}
              >
                {['All', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map((st) => {
                  const active = statusFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      style={{
                        padding: '6px 13px',
                        borderRadius: '6px',
                        border: active
                          ? '1px solid #ffffff'
                          : '1px solid rgba(255,255,255,0.18)',
                        background: active ? '#ffffff' : 'rgba(12,12,15,0.8)',
                        color: active ? '#000000' : 'rgba(255,255,255,0.75)',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            )}

            {loading ? (
              <div style={{ padding: '44px', textAlign: 'center', color: 'rgba(255,255,255,0.6)' }}>
                Loading your orders...
              </div>
            ) : filteredOrders.length === 0 ? (
              <div
                style={{
                  background: 'rgba(10,10,12,0.84)',
                  backdropFilter: 'blur(20px)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: '12px',
                  padding: '50px 24px',
                  textAlign: 'center'
                }}
              >
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '50%',
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '14px',
                    color: 'rgba(255,255,255,0.72)'
                  }}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                    <line x1="3" y1="6" x2="21" y2="6" />
                    <path d="M16 10a4 4 0 0 1-8 0" />
                  </svg>
                </div>
                <h3
                  style={{
                    fontSize: '20px',
                    fontWeight: 800,
                    letterSpacing: '0.8px',
                    margin: '0 0 8px'
                  }}
                >
                  {orders.length === 0 ? 'No orders placed yet' : `No ${statusFilter.toLowerCase()} orders`}
                </h3>
                <p
                  style={{
                    color: 'rgba(255,255,255,0.58)',
                    fontSize: '13px',
                    maxWidth: '420px',
                    margin: '0 auto 22px',
                    lineHeight: 1.5
                  }}
                >
                  {orders.length === 0
                    ? 'Explore the PAIN STAIN 2025 collection and track every order from checkout to doorstep delivery.'
                    : 'Try selecting a different status filter above.'}
                </p>
                {orders.length === 0 && (
                  <Link
                    href="/Collections"
                    style={{
                      display: 'inline-block',
                      padding: '11px 24px',
                      background: '#ffffff',
                      color: '#000000',
                      borderRadius: '6px',
                      fontSize: '11px',
                      fontWeight: 800,
                      letterSpacing: '1.5px',
                      textDecoration: 'none'
                    }}
                  >
                    BROWSE COLLECTIONS
                  </Link>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {filteredOrders.map((order) => {
                  const stepIdx = ORDER_STEPS.indexOf(order.status);
                  const isCancelled = order.status === 'Cancelled';
                  return (
                    <div
                      key={order.id}
                      style={{
                        background: 'rgba(10, 10, 12, 0.84)',
                        backdropFilter: 'blur(20px)',
                        border: '1px solid rgba(255,255,255,0.16)',
                        borderRadius: '10px',
                        padding: '20px 24px'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          paddingBottom: '12px',
                          borderBottom: '1px solid rgba(255,255,255,0.1)',
                          marginBottom: '14px'
                        }}
                      >
                        <div>
                          <span style={{ fontSize: '10.5px', color: 'rgba(255,255,255,0.5)' }}>
                            ORDER REF:{' '}
                          </span>
                          <strong style={{ fontSize: '14px', letterSpacing: '1px' }}>
                            {order.order_number}
                          </strong>
                          <span
                            style={{
                              fontSize: '11px',
                              color: 'rgba(255,255,255,0.45)',
                              marginLeft: '12px'
                            }}
                          >
                            {new Date(order.created_at).toLocaleString()}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                          <span
                            style={{
                              padding: '4px 10px',
                              borderRadius: '4px',
                              border: `1px solid ${statusColor(order.status)}`,
                              color: statusColor(order.status),
                              fontSize: '10.5px',
                              fontWeight: 700,
                              letterSpacing: '1px',
                              textTransform: 'uppercase'
                            }}
                          >
                            {order.status}
                          </span>
                          <strong style={{ fontSize: '16px' }}>
                            ₱{formatPhp(order.total_amount)}
                          </strong>
                        </div>
                      </div>

                      {/* Visual Order Progress Bar */}
                      {!isCancelled && (
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(4, 1fr)',
                            gap: '8px',
                            marginBottom: '14px'
                          }}
                        >
                          {ORDER_STEPS.map((st, idx) => {
                            const done = stepIdx >= idx;
                            return (
                              <div key={st}>
                                <div
                                  style={{
                                    height: '4px',
                                    borderRadius: '2px',
                                    background: done ? '#4ade80' : 'rgba(255,255,255,0.12)',
                                    marginBottom: '5px'
                                  }}
                                />
                                <span
                                  style={{
                                    fontSize: '10px',
                                    fontWeight: done ? 700 : 500,
                                    color: done ? '#ffffff' : 'rgba(255,255,255,0.4)'
                                  }}
                                >
                                  {st}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div
                        style={{
                          fontSize: '12px',
                          color: 'rgba(255,255,255,0.72)',
                          marginBottom: '12px'
                        }}
                      >
                        <strong>Shipping To:</strong> {order.shipping_address}, {order.city}{' '}
                        {order.province ? `${order.province}, ` : ''}
                        {order.postal_code} • <strong>Payment:</strong> {order.payment_method}
                      </div>

                      {Array.isArray(order.items) && order.items.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                          {order.items.map((item) => (
                            <div
                              key={item.id}
                              style={{
                                background: 'rgba(255,255,255,0.05)',
                                border: '1px solid rgba(255,255,255,0.1)',
                                borderRadius: '6px',
                                padding: '8px 12px',
                                fontSize: '12px'
                              }}
                            >
                              <strong>{item.product_title}</strong> ({item.variant_title}) ×{' '}
                              {item.quantity} — ₱{formatPhp(item.price * item.quantity)}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* EDIT PROFILE TAB */
          <div
            style={{
              background: 'rgba(10, 10, 12, 0.86)',
              backdropFilter: 'blur(22px)',
              WebkitBackdropFilter: 'blur(22px)',
              border: '1px solid rgba(255,255,255,0.16)',
              borderRadius: '12px',
              padding: '28px 32px',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.75)'
            }}
          >
            {profileMsg.text && (
              <div
                style={{
                  background:
                    profileMsg.type === 'error'
                      ? 'rgba(239, 68, 68, 0.16)'
                      : 'rgba(34, 197, 94, 0.16)',
                  border:
                    profileMsg.type === 'error'
                      ? '1px solid rgba(239, 68, 68, 0.45)'
                      : '1px solid rgba(34, 197, 94, 0.45)',
                  color: profileMsg.type === 'error' ? '#fca5a5' : '#86efac',
                  padding: '10px 14px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  marginBottom: '18px'
                }}
              >
                {profileMsg.text}
              </div>
            )}

            <form
              onSubmit={handleSaveProfile}
              style={{
                display: 'grid',
                gridTemplateColumns: '1.15fr 1px 0.85fr',
                gap: '32px',
                alignItems: 'stretch'
              }}
            >
              {/* LEFT: Personal Profile & Address */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: 800,
                    letterSpacing: '1.8px',
                    color: 'rgba(255,255,255,0.9)',
                    textTransform: 'uppercase'
                  }}
                >
                  1. PERSONAL INFORMATION & SHIPPING ADDRESS
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={labelStyle}>FULL NAME *</label>
                    <input
                      type="text"
                      required
                      value={profName}
                      onChange={(e) => setProfName(e.target.value)}
                      placeholder="Your full name"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>EMAIL ADDRESS</label>
                    <input
                      type="email"
                      disabled
                      value={user.email || ''}
                      style={{
                        ...inputStyle,
                        opacity: 0.6,
                        cursor: 'not-allowed'
                      }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.25fr 0.75fr 1.1fr',
                    gap: '12px'
                  }}
                >
                  <div>
                    <label style={labelStyle}>BIRTHDATE</label>
                    <input
                      type="date"
                      value={profBirthdate}
                      onChange={handleBirthdateChange}
                      style={{
                        ...inputStyle,
                        colorScheme: 'dark'
                      }}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>AGE</label>
                    <input
                      type="number"
                      min="1"
                      max="130"
                      value={profAge}
                      onChange={(e) => setProfAge(e.target.value)}
                      placeholder="Auto / Manual"
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>GENDER</label>
                    <CustomDropdown
                      value={profGender}
                      onChange={(val) => setProfGender(val)}
                      placeholder="Select Gender"
                      options={[
                        { value: 'Male', label: 'Male' },
                        { value: 'Female', label: 'Female' },
                        { value: 'Non-Binary', label: 'Non-Binary' },
                        { value: 'Prefer not to say', label: 'Prefer not to say' }
                      ]}
                      style={{
                        width: '100%',
                        height: '42px',
                        background: 'rgba(255,255,255,0.06)'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>COMPLETE ADDRESS</label>
                  <input
                    type="text"
                    value={profAddress}
                    onChange={(e) => setProfAddress(e.target.value)}
                    placeholder="House/Unit No., Street, Barangay, City/Municipality, Province, Postal Code"
                    style={inputStyle}
                  />
                </div>
              </div>

              {/* CENTER PARTITION */}
              <div
                style={{
                  width: '1px',
                  background:
                    'linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.28) 50%, rgba(255,255,255,0.05) 100%)',
                  alignSelf: 'stretch'
                }}
              />

              {/* RIGHT: Optional Security / Change Password + Save */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px'
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div>
                    <div
                      style={{
                        fontSize: '11px',
                        fontWeight: 800,
                        letterSpacing: '1.8px',
                        color: 'rgba(255,255,255,0.9)',
                        textTransform: 'uppercase'
                      }}
                    >
                      2. CHANGE PASSWORD (OPTIONAL)
                    </div>
                    <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.48)' }}>
                      Leave blank if you only want to update your profile info.
                    </span>
                  </div>

                  <div>
                    <label style={labelStyle}>NEW PASSWORD</label>
                    <PasswordInput
                      required={false}
                      minLength={8}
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
                            ? `Too short (${newPassword.length}/8 characters)`
                            : 'Minimum 8 characters met'
                      }
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>CONFIRM NEW PASSWORD</label>
                    <PasswordInput
                      required={false}
                      minLength={8}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Repeat new password"
                      autoComplete="new-password"
                      status={
                        !confirmNewPassword
                          ? 'neutral'
                          : confirmNewPassword !== newPassword
                            ? 'invalid'
                            : newPassword.length < 8
                              ? 'warning'
                              : 'valid'
                      }
                      helperText={
                        !confirmNewPassword
                          ? ''
                          : confirmNewPassword !== newPassword
                            ? 'Passwords do not match'
                            : newPassword.length < 8
                              ? 'Matches, but min. 8 chars needed'
                              : 'Passwords match'
                      }
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  style={{
                    width: '100%',
                    height: '44px',
                    background: '#ffffff',
                    color: '#000000',
                    border: 'none',
                    borderRadius: '6px',
                    fontFamily: "'Poppins', sans-serif",
                    fontSize: '11.5px',
                    fontWeight: 800,
                    letterSpacing: '1.8px',
                    textTransform: 'uppercase',
                    cursor: savingProfile ? 'wait' : 'pointer',
                    opacity: savingProfile ? 0.7 : 1
                  }}
                >
                  {savingProfile ? 'SAVING CHANGES...' : 'SAVE PROFILE CHANGES'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
