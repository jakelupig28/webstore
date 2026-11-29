'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useStore } from '../../context/StoreContext';
import { VideoBackground } from '../../components/VideoBackground';
import { Loader } from '../../components/Loader';
import { CustomDropdown } from '../../components/CustomDropdown';
import { PasswordInput } from '../../components/PasswordInput';
import {
  exportSalesReportXLSX,
  exportSalesReportPDF,
  exportSalesReportDOCX
} from '../../lib/salesExporter';

const formatPhp = (val) => {
  const num = typeof val === 'number' ? val : parseFloat(val) || 0;
  return new Intl.NumberFormat('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
};

const COLOR_SWATCHES = [
  { name: 'Black', hex: '#18181b' },
  { name: 'White', hex: '#f4f4f5' },
  { name: 'Charcoal', hex: '#52525b' },
  { name: 'Crimson Red', hex: '#dc2626' },
  { name: 'Midnight Navy', hex: '#1d4ed8' },
  { name: 'Olive Green', hex: '#4d7c0f' },
  { name: 'Sand / Cream', hex: '#d6c7a1' }
];

const getColorHex = (colorName) => {
  const found = COLOR_SWATCHES.find(
    (c) => c.name.toLowerCase() === String(colorName || 'Black').toLowerCase()
  );
  return found ? found.hex : '#18181b';
};

export default function AdminDashboardPage() {
  const { authCalls, products, setProducts, refreshProducts } = useStore();
  const user = authCalls?.user;

  const [activeTab, setActiveTab] = useState('orders');
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditCategoryFilter, setAuditCategoryFilter] = useState('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [showAuditFilterMenu, setShowAuditFilterMenu] = useState(false);
  const [auditTimeFilter, setAuditTimeFilter] = useState('all'); // 'all' | 'today' | 'week' | 'month'
  const [auditRoleFilter, setAuditRoleFilter] = useState('all'); // 'all' | 'admin' | 'customer'
  const [loading, setLoading] = useState(true);

  // Order Filters & Search with Date Filter Icon Popover
  const [orderSearch, setOrderSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showDateFilterMenu, setShowDateFilterMenu] = useState(false);
  const [dateFilterType, setDateFilterType] = useState('all'); // 'all' | 'days' | 'weeks' | 'month' | 'years' | 'specific'
  const [specificDate, setSpecificDate] = useState('');

  // Sales Report Export States
  const [exportingType, setExportingType] = useState(null); // 'xlsx' | 'pdf' | 'docx'
  const [exportScope, setExportScope] = useState('filtered'); // 'filtered' | 'all'

  // Store Inventory & Stock Management States
  const [productCategoryFilter, setProductCategoryFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState('all'); // 'all' | 'in_stock' | 'low_stock' | 'out_of_stock'
  const [productColorFilter, setProductColorFilter] = useState('All');
  const [productSort, setProductSort] = useState('default'); // 'default' | 'price_asc' | 'price_desc' | 'stock_asc' | 'stock_desc'
  const [showProductFilterMenu, setShowProductFilterMenu] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [editingPriceMap, setEditingPriceMap] = useState({});
  const [savingProductId, setSavingProductId] = useState(null);
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [newProdTitle, setNewProdTitle] = useState('');
  const [newProdCategory, setNewProdCategory] = useState('T-Shirts');
  const [newProdColor, setNewProdColor] = useState('Black');
  const [newProdPrice, setNewProdPrice] = useState('400');
  const [newProdImage, setNewProdImage] = useState('/brand/shirt_nobg.png');
  const [newProdDesc, setNewProdDesc] = useState(
    'Product Details: Fabric: Premium Cotton 230-240 GSM. Oversized Boxy Fit. Pain Stain Collection 2025.'
  );
  const [newProdStock, setNewProdStock] = useState({ S: 15, M: 15, L: 15, XL: 15 });

  // User Filters, Suspend/Delete Modals & Create User State
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all'); // 'all' | 'admin' | 'customer'
  const [userStatusFilter, setUserStatusFilter] = useState('all'); // 'all' | 'active' | 'suspended'
  const [showUserFilterMenu, setShowUserFilterMenu] = useState(false);
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [userActionBusy, setUserActionBusy] = useState(false);
  const [userBannerMsg, setUserBannerMsg] = useState({ type: '', text: '' });
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState('customer');
  const [userActionMsg, setUserActionMsg] = useState('');

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [ordersRes, usersRes, logsRes] = await Promise.all([
        fetch('/api/orders?role=admin', { cache: 'no-store' }),
        fetch('/api/admin/users', { cache: 'no-store' }),
        fetch('/api/admin/audit-logs?limit=250', { cache: 'no-store' }),
        refreshProducts()
      ]);
      const ordersData = await ordersRes.json();
      const usersData = await usersRes.json();
      const logsData = await logsRes.json();

      if (Array.isArray(ordersData.orders)) setOrders(ordersData.orders);
      if (Array.isArray(usersData.users)) setUsers(usersData.users);
      if (Array.isArray(logsData.logs)) setAuditLogs(logsData.logs);
    } catch (err) {
      console.error('Admin load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  // Order Status Update
  const handleStatusChange = async (orderId, newStatus) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
        );
      }
    } catch (err) {
      console.error('Failed to update status', err);
    }
  };

  const handleDeleteOrder = async (orderId) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, { method: 'DELETE' });
      if (res.ok) {
        setOrders((prev) => prev.filter((o) => o.id !== orderId));
      }
    } catch (err) {
      console.error('Failed to delete order', err);
    }
  };

  // Stock & Inventory Management Handlers
  const handleUpdateVariantStock = async (prod, variantId, newStockValue) => {
    const clampedStock = Math.max(0, Number(newStockValue) || 0);
    setSavingProductId(prod.id);
    try {
      const updatedVariants = (prod.variants || []).map((v) => {
        if (v.id === variantId || v.title === variantId) {
          return {
            ...v,
            stock: clampedStock,
            availableForSale: clampedStock > 0
          };
        }
        return v;
      });

      const res = await fetch('/api/products', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: prod.id,
          variants: updatedVariants
        })
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.products)) {
        setProducts(data.products);
      }
    } catch (err) {
      console.error('Stock update error:', err);
    } finally {
      setSavingProductId(null);
    }
  };

  const handleBulkRestockProduct = async (prod, deltaOrSet, isSetZero = false) => {
    setSavingProductId(prod.id);
    try {
      const updatedVariants = (prod.variants || []).map((v) => {
        const currentStock = typeof v.stock === 'number' ? v.stock : v.availableForSale ? 15 : 0;
        const nextStock = isSetZero ? 0 : Math.max(0, currentStock + deltaOrSet);
        return {
          ...v,
          stock: nextStock,
          availableForSale: nextStock > 0
        };
      });

      const res = await fetch('/api/products', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: prod.id,
          variants: updatedVariants
        })
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.products)) {
        setProducts(data.products);
      }
    } catch (err) {
      console.error('Bulk restock error:', err);
    } finally {
      setSavingProductId(null);
    }
  };

  const handleSaveProductPrice = async (prod) => {
    const newPrice = editingPriceMap[prod.id];
    if (newPrice === undefined || isNaN(Number(newPrice))) return;
    setSavingProductId(prod.id);
    try {
      const res = await fetch('/api/products', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: prod.id,
          price: Number(newPrice)
        })
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.products)) {
        setProducts(data.products);
      }
    } catch (err) {
      console.error('Price update error:', err);
    } finally {
      setSavingProductId(null);
    }
  };

  const handleUpdateProductColor = async (prod, newColor) => {
    setSavingProductId(prod.id);
    try {
      const res = await fetch('/api/products', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: prod.id,
          color: newColor
        })
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.products)) {
        setProducts(data.products);
      }
    } catch (err) {
      console.error('Color update error:', err);
    } finally {
      setSavingProductId(null);
    }
  };

  const handleAddNewProduct = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newProdTitle,
          category: newProdCategory,
          color: newProdColor,
          price: Number(newProdPrice) || 400,
          imageUrl: newProdImage,
          description: newProdDesc,
          stockPerSize: newProdStock
        })
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.products)) {
        setProducts(data.products);
        setShowAddProductModal(false);
        setNewProdTitle('');
        setNewProdColor('Black');
      }
    } catch (err) {
      console.error('Failed to add product:', err);
    }
  };

  const handleDeleteCustomProduct = async (productId) => {
    try {
      const res = await fetch(`/api/products?productId=${encodeURIComponent(productId)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.products)) {
        setProducts(data.products);
      }
    } catch (err) {
      console.error('Delete product error:', err);
    }
  };

  // Sales Report Export Handler (XLSX, PDF, DOCX)
  const handleExport = async (format) => {
    setExportingType(format);
    try {
      const ordersToExport = exportScope === 'filtered' ? filteredOrders : orders;
      if (!ordersToExport || ordersToExport.length === 0) {
        alert('No orders available to export for the selected filter.');
        return;
      }
      const metrics = {
        totalSales: totalRevenue,
        aov: avgOrderValue,
        completedCount: deliveredCount
      };
      if (format === 'xlsx') {
        exportSalesReportXLSX(ordersToExport, metrics);
      } else if (format === 'pdf') {
        exportSalesReportPDF(ordersToExport, metrics);
      } else if (format === 'docx') {
        await exportSalesReportDOCX(ordersToExport, metrics);
      }
    } catch (err) {
      console.error('Export error:', err);
      alert('Failed to generate export file. Please try again.');
    } finally {
      setExportingType(null);
    }
  };

  const handleBulkRestockAll = async (delta) => {
    if (!confirm(`Add +${delta} stock across all sizes for ALL ${products.length} products?`)) return;
    try {
      for (const prod of products) {
        await handleBulkRestockProduct(prod, delta, false);
      }
    } catch (err) {
      console.error('Bulk restock all error:', err);
    }
  };

  const handleResetAllStock = async (stockPerSize = 15) => {
    if (!confirm(`Reset all sizes to ${stockPerSize} units for all products in catalog?`)) return;
    try {
      for (const prod of products) {
        setSavingProductId(prod.id);
        const updatedVariants = (prod.variants || []).map((v) => ({
          ...v,
          stock: stockPerSize,
          availableForSale: stockPerSize > 0
        }));
        await fetch('/api/products', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: prod.id,
            variants: updatedVariants
          })
        });
      }
      await refreshProducts();
    } catch (err) {
      console.error('Reset all stock error:', err);
    } finally {
      setSavingProductId(null);
    }
  };

  const handleConfirmSuspend = async (e) => {
    e.preventDefault();
    if (!suspendTarget) return;
    const isCurrentlySuspended = String(suspendTarget.status || 'active') === 'suspended';
    const nextStatus = isCurrentlySuspended ? 'active' : 'suspended';
    setUserActionBusy(true);
    setUserBannerMsg({ type: '', text: '' });
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: suspendTarget.id,
          status: nextStatus,
          reason: suspendReason.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setUserBannerMsg({ type: 'error', text: data.error || 'Failed to update account status.' });
      } else {
        setUsers((prev) =>
          prev.map((u) => (u.id === suspendTarget.id ? { ...u, status: nextStatus } : u))
        );
        const mailNote = data.emailNotification?.sent
          ? `Notification email sent to ${suspendTarget.email}.`
          : `Action saved (add MAILJET_API_KEY, MAILJET_SECRET_KEY & MAILJET_SENDER_EMAIL to env to send live email to ${suspendTarget.email}).`;
        setUserBannerMsg({
          type: 'success',
          text: `${suspendTarget.name} is now ${nextStatus.toUpperCase()}. ${mailNote}`
        });
        setSuspendTarget(null);
        setSuspendReason('');
        loadAdminData();
      }
    } catch {
      setUserBannerMsg({ type: 'error', text: 'Network error while updating account status.' });
    } finally {
      setUserActionBusy(false);
    }
  };

  const handleConfirmDeleteUser = async (e) => {
    e.preventDefault();
    if (!deleteTarget) return;
    if (
      deleteConfirmEmail.trim().toLowerCase() !==
      String(deleteTarget.email || '').trim().toLowerCase()
    ) {
      return;
    }
    setUserActionBusy(true);
    setUserBannerMsg({ type: '', text: '' });
    try {
      const res = await fetch('/api/admin/users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: deleteTarget.id,
          confirmEmail: deleteConfirmEmail.trim(),
          reason: deleteReason.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setUserBannerMsg({ type: 'error', text: data.error || 'Failed to delete user account.' });
      } else {
        setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
        const mailNote = data.emailNotification?.sent
          ? `Deletion notice emailed to ${deleteTarget.email}.`
          : `Account deleted (add MAILJET_API_KEY, MAILJET_SECRET_KEY & MAILJET_SENDER_EMAIL to env to send live email).`;
        setUserBannerMsg({
          type: 'success',
          text: `Permanently deleted ${deleteTarget.email}. ${mailNote}`
        });
        setDeleteTarget(null);
        setDeleteConfirmEmail('');
        setDeleteReason('');
        loadAdminData();
      }
    } catch {
      setUserBannerMsg({ type: 'error', text: 'Network error while deleting account.' });
    } finally {
      setUserActionBusy(false);
    }
  };

  const handleCreateUserFromAdmin = async (e) => {
    e.preventDefault();
    setUserActionMsg('');
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newUserName,
          email: newUserEmail,
          password: newUserPassword,
          role: newUserRole
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setUserActionMsg(data.error || 'Failed to create user');
        return;
      }
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPassword('');
      setUserActionMsg(`Created ${data.user.role.toUpperCase()} account: ${data.user.email}`);
      await loadAdminData();
    } catch {
      setUserActionMsg('Error creating user');
    }
  };

  const statusBadgeStyle = (status) => {
    switch (status) {
      case 'Delivered':
        return {
          bg: 'rgba(74, 222, 128, 0.14)',
          border: 'rgba(74, 222, 128, 0.45)',
          color: '#4ade80'
        };
      case 'Shipped':
        return {
          bg: 'rgba(96, 165, 250, 0.14)',
          border: 'rgba(96, 165, 250, 0.45)',
          color: '#60a5fa'
        };
      case 'Processing':
        return {
          bg: 'rgba(250, 204, 21, 0.14)',
          border: 'rgba(250, 204, 21, 0.45)',
          color: '#facc15'
        };
      case 'Cancelled':
        return {
          bg: 'rgba(248, 113, 113, 0.14)',
          border: 'rgba(248, 113, 113, 0.45)',
          color: '#f87171'
        };
      default:
        return {
          bg: 'rgba(255, 255, 255, 0.1)',
          border: 'rgba(255, 255, 255, 0.3)',
          color: '#ffffff'
        };
    }
  };

  // Date filter helper for Orders (Days, Weeks, Month, Years, Specific Date)
  const matchesDateFilter = (createdAt) => {
    if (dateFilterType === 'all') return true;
    const orderDate = new Date(createdAt);
    if (isNaN(orderDate.getTime())) return true;
    const now = new Date();

    if (dateFilterType === 'days') {
      // Today (same calendar day or within 24h)
      return (
        orderDate.getFullYear() === now.getFullYear() &&
        orderDate.getMonth() === now.getMonth() &&
        orderDate.getDate() === now.getDate()
      );
    }
    if (dateFilterType === 'weeks') {
      // Last 7 days
      const diffMs = now.getTime() - orderDate.getTime();
      return diffMs >= 0 && diffMs <= 7 * 24 * 60 * 60 * 1000;
    }
    if (dateFilterType === 'month') {
      // Current month & year
      return (
        orderDate.getFullYear() === now.getFullYear() &&
        orderDate.getMonth() === now.getMonth()
      );
    }
    if (dateFilterType === 'years') {
      // Current year
      return orderDate.getFullYear() === now.getFullYear();
    }
    if (dateFilterType === 'specific') {
      if (!specificDate) return true;
      const yyyy = orderDate.getFullYear();
      const mm = String(orderDate.getMonth() + 1).padStart(2, '0');
      const dd = String(orderDate.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}` === specificDate;
    }
    return true;
  };

  const dateFilterLabel = () => {
    switch (dateFilterType) {
      case 'days':
        return 'Days (Today)';
      case 'weeks':
        return 'Weeks (7D)';
      case 'month':
        return 'Month';
      case 'years':
        return 'Year';
      case 'specific':
        return specificDate ? specificDate : 'Specific Date';
      default:
        return 'All Dates';
    }
  };

  // Filtered Orders
  const filteredOrders = orders.filter((o) => {
    const matchesStatus = statusFilter === 'All' || o.status === statusFilter;
    if (!matchesStatus) return false;
    if (!matchesDateFilter(o.created_at)) return false;

    const q = orderSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(o.order_number || '').toLowerCase().includes(q) ||
      String(o.customer_name || '').toLowerCase().includes(q) ||
      String(o.customer_email || '').toLowerCase().includes(q) ||
      String(o.city || '').toLowerCase().includes(q)
    );
  });

  // Filtered Products & Stock Calculations
  const getProductTotalStock = (prod) => {
    return (prod.variants || []).reduce(
      (sum, v) => sum + (typeof v.stock === 'number' ? v.stock : v.availableForSale ? 15 : 0),
      0
    );
  };

  const totalCatalogStock = (products || []).reduce(
    (sum, p) => sum + getProductTotalStock(p),
    0
  );
  const totalCatalogValue = (products || []).reduce(
    (sum, p) => sum + (Number(p.price) || 0) * getProductTotalStock(p),
    0
  );
  const outOfStockProductsCount = (products || []).filter(
    (p) => getProductTotalStock(p) === 0
  ).length;
  const lowStockProductsCount = (products || []).filter((p) => {
    const st = getProductTotalStock(p);
    return st > 0 && st <= 10;
  }).length;
  const inStockProductsCount = (products || []).filter(
    (p) => getProductTotalStock(p) > 10
  ).length;

  const filteredProducts = (products || [])
    .filter((p) => {
      if (productCategoryFilter !== 'All' && p.category !== productCategoryFilter) return false;
      if (
        productColorFilter !== 'All' &&
        String(p.color || 'Black').toLowerCase() !== productColorFilter.toLowerCase()
      ) {
        return false;
      }
      const totalStock = getProductTotalStock(p);
      if (stockFilter === 'in_stock' && totalStock <= 0) return false;
      if (stockFilter === 'low_stock' && (totalStock === 0 || totalStock > 10)) return false;
      if (stockFilter === 'out_of_stock' && totalStock > 0) return false;

      const q = productSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        String(p.title || '').toLowerCase().includes(q) ||
        String(p.category || '').toLowerCase().includes(q) ||
        String(p.color || 'Black').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (productSort === 'price_asc') return (Number(a.price) || 0) - (Number(b.price) || 0);
      if (productSort === 'price_desc') return (Number(b.price) || 0) - (Number(a.price) || 0);
      if (productSort === 'stock_asc') return getProductTotalStock(a) - getProductTotalStock(b);
      if (productSort === 'stock_desc') return getProductTotalStock(b) - getProductTotalStock(a);
      return 0;
    });

  // KPI Calculations
  const validOrders = orders.filter((o) => o.status !== 'Cancelled');
  const totalRevenue = validOrders.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
  const avgOrderValue = validOrders.length > 0 ? totalRevenue / validOrders.length : 0;
  const pendingCount = orders.filter(
    (o) => o.status === 'Pending' || o.status === 'Processing'
  ).length;
  const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;

  const filteredUsers = users.filter((u) => {
    if (userRoleFilter !== 'all' && String(u.role || 'customer') !== userRoleFilter) return false;
    const uStatus = String(u.status || 'active').toLowerCase();
    if (userStatusFilter !== 'all' && uStatus !== userStatusFilter) return false;

    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(u.name || '').toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q) ||
      String(u.role || '').toLowerCase().includes(q) ||
      String(u.address || '').toLowerCase().includes(q)
    );
  });

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        minHeight: '100vh',
        background: '#000000',
        color: '#ffffff',
        padding: '76px 36px 96px',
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
          style={{ opacity: 0.42 }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(circle at center, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.9) 100%)'
          }}
        />
      </div>

      {/* Main Content Container */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          maxWidth: '1320px',
          margin: '0 auto'
        }}
      >
        {!user || user.role !== 'admin' ? (
          <div
            style={{
              minHeight: 'calc(100vh - 180px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <div
              style={{
                maxWidth: '460px',
                width: '100%',
                background: 'rgba(10,10,12,0.86)',
                backdropFilter: 'blur(22px)',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '12px',
                padding: '36px 28px',
                textAlign: 'center',
                color: '#ffffff',
                boxShadow: '0 24px 60px rgba(0,0,0,0.85)'
              }}
            >
              <span
                style={{
                  fontSize: '10px',
                  letterSpacing: '2.5px',
                  color: 'rgba(255,255,255,0.5)',
                  display: 'block',
                  marginBottom: '6px'
                }}
              >
                RESTRICTED AREA
              </span>
              <h3 style={{ margin: '0 0 10px', fontSize: '22px', letterSpacing: '1.5px' }}>
                ADMIN ACCESS REQUIRED
              </h3>
              <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.65)', marginBottom: '22px' }}>
                Sign in with an Administrator account to manage LARO SPORTS™ store inventory, stock, and customer orders.
              </p>
              <Link
                href="/Login"
                style={{
                  display: 'inline-block',
                  padding: '12px 26px',
                  background: '#ffffff',
                  color: '#000000',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 800,
                  letterSpacing: '1.5px',
                  textDecoration: 'none'
                }}
              >
                SIGN IN AS ADMIN
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Executive Command Bar */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '14px',
                background: 'rgba(10, 10, 12, 0.84)',
                backdropFilter: 'blur(20px)',
                border: '1px solid rgba(255,255,255,0.16)',
                borderRadius: '12px',
                padding: '18px 24px',
                marginBottom: '18px'
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: '10px',
                    letterSpacing: '2.2px',
                    textTransform: 'uppercase',
                    color: 'rgba(255,255,255,0.55)',
                    fontWeight: 700,
                    display: 'block',
                    marginBottom: '4px'
                  }}
                >
                  LARO SPORTS™ STORE MANAGEMENT
                </span>
                <h2 style={{ fontSize: '24px', fontWeight: 800, letterSpacing: '1.5px', margin: 0 }}>
                  STORE ADMIN PANEL
                </h2>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('products');
                    setShowAddProductModal(true);
                  }}
                  style={{
                    padding: '9px 15px',
                    background: 'rgba(255,255,255,0.08)',
                    color: '#ffffff',
                    border: '1px solid rgba(255,255,255,0.25)',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 700,
                    letterSpacing: '1px',
                    cursor: 'pointer'
                  }}
                >
                  + ADD NEW PRODUCT
                </button>
                <button
                  type="button"
                  onClick={loadAdminData}
                  style={{
                    padding: '9px 16px',
                    background: '#ffffff',
                    color: '#000000',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 800,
                    letterSpacing: '1px',
                    cursor: 'pointer'
                  }}
                >
                  REFRESH STORE
                </button>
              </div>
            </div>

            {/* 4 Executive Store KPI Cards */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: '14px',
                marginBottom: '18px'
              }}
            >
              <div
                style={{
                  background: 'rgba(10, 10, 12, 0.82)',
                  backdropFilter: 'blur(20px)',
                  border: '1px solid rgba(255,255,255,0.16)',
                  borderRadius: '10px',
                  padding: '18px 20px'
                }}
              >
                <div style={{ fontSize: '10px', letterSpacing: '1.6px', color: 'rgba(255,255,255,0.5)' }}>
                  GROSS REVENUE
                </div>
                <div style={{ fontSize: '26px', fontWeight: 800, margin: '6px 0 4px' }}>
                  ₱{formatPhp(totalRevenue)}
                </div>
                <div style={{ fontSize: '11px', color: '#4ade80' }}>
                  Avg. Order: ₱{formatPhp(avgOrderValue)}
                </div>
              </div>

              <div
                style={{
                  background: 'rgba(10, 10, 12, 0.82)',
                  backdropFilter: 'blur(20px)',
                  border: '1px solid rgba(255,255,255,0.16)',
                  borderRadius: '10px',
                  padding: '18px 20px'
                }}
              >
                <div style={{ fontSize: '10px', letterSpacing: '1.6px', color: 'rgba(255,255,255,0.5)' }}>
                  TOTAL ORDERS
                </div>
                <div style={{ fontSize: '26px', fontWeight: 800, margin: '6px 0 4px' }}>
                  {orders.length}
                </div>
                <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)' }}>
                  {deliveredCount} Delivered • {pendingCount} Pending
                </div>
              </div>

              <div
                style={{
                  background: 'rgba(10, 10, 12, 0.82)',
                  backdropFilter: 'blur(20px)',
                  border: '1px solid rgba(255,255,255,0.16)',
                  borderRadius: '10px',
                  padding: '18px 20px'
                }}
              >
                <div style={{ fontSize: '10px', letterSpacing: '1.6px', color: 'rgba(255,255,255,0.5)' }}>
                  TOTAL SHOP STOCK
                </div>
                <div style={{ fontSize: '26px', fontWeight: 800, margin: '6px 0 4px' }}>
                  {totalCatalogStock.toLocaleString()} units
                </div>
                <div style={{ fontSize: '11px', color: outOfStockProductsCount > 0 ? '#facc15' : '#4ade80' }}>
                  {products?.length || 0} Products ({outOfStockProductsCount} Out of Stock)
                </div>
              </div>

              <div
                style={{
                  background: 'rgba(10, 10, 12, 0.82)',
                  backdropFilter: 'blur(20px)',
                  border: '1px solid rgba(255,255,255,0.16)',
                  borderRadius: '10px',
                  padding: '18px 20px'
                }}
              >
                <div style={{ fontSize: '10px', letterSpacing: '1.6px', color: 'rgba(255,255,255,0.5)' }}>
                  REGISTERED ACCOUNTS
                </div>
                <div style={{ fontSize: '26px', fontWeight: 800, margin: '6px 0 4px' }}>
                  {users.length}
                </div>
                <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)' }}>
                  Customer & Admin Directory
                </div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '10px',
                marginBottom: '16px'
              }}
            >
              {[
                { id: 'orders', label: `ORDERS MANAGEMENT (${orders.length})` },
                { id: 'products', label: `SHOP INVENTORY & STOCK (${products?.length || 0})` },
                { id: 'users', label: `USERS & ROLES (${users.length})` },
                { id: 'audit', label: `AUDIT LOGS (${auditLogs.length})` }
              ].map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    style={{
                      padding: '10px 20px',
                      borderRadius: '7px',
                      border: active
                        ? '1px solid #ffffff'
                        : '1px solid rgba(255,255,255,0.2)',
                      background: active ? '#ffffff' : 'rgba(10,10,12,0.8)',
                      color: active ? '#000000' : '#ffffff',
                      fontSize: '11px',
                      fontWeight: 800,
                      letterSpacing: '1.2px',
                      textTransform: 'uppercase',
                      cursor: 'pointer'
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: ORDERS MANAGEMENT */}
            {activeTab === 'orders' && (
              <div
                style={{
                  background: 'rgba(10, 10, 12, 0.84)',
                  backdropFilter: 'blur(22px)',
                  border: '1px solid rgba(255,255,255,0.16)',
                  borderRadius: '12px',
                  padding: '20px 24px'
                }}
              >
                {/* EXPORT SALES REPORT TOOLBAR */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '12px 16px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '8px',
                    marginBottom: '16px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '13px' }}>📊</span>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 800,
                          letterSpacing: '1.2px',
                          textTransform: 'uppercase',
                          color: '#ffffff'
                        }}
                      >
                        EXPORT SALES REPORT:
                      </span>
                    </div>

                    <CustomDropdown
                      size="sm"
                      value={exportScope}
                      onChange={(val) => setExportScope(val)}
                      options={[
                        { value: 'filtered', label: `Filtered Results (${filteredOrders.length} Orders)` },
                        { value: 'all', label: `All Lifetime Orders (${orders.length} Orders)` }
                      ]}
                      style={{
                        background: '#121215',
                        minWidth: '205px'
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <CustomDropdown
                      size="sm"
                      value=""
                      disabled={
                        !!exportingType ||
                        (exportScope === 'filtered' ? filteredOrders.length === 0 : orders.length === 0)
                      }
                      placeholder={
                        exportingType
                          ? `Exporting ${exportingType.toUpperCase()}...`
                          : 'Export Sales Report'
                      }
                      onChange={(format) => {
                        if (format) handleExport(format);
                      }}
                      options={[
                        { value: 'xlsx', label: 'Export Excel (.xlsx)', dotColor: '#22c55e' },
                        { value: 'pdf', label: 'Export PDF (.pdf)', dotColor: '#ef4444' },
                        { value: 'docx', label: 'Export Word (.docx)', dotColor: '#3b82f6' }
                      ]}
                      style={{
                        background: '#ffffff',
                        color: '#000000',
                        border: '1px solid #ffffff',
                        fontWeight: 800,
                        minWidth: '188px',
                        height: '34px'
                      }}
                    />
                  </div>
                </div>

                {/* Status Pills & Search Bar with Built-in Date Filter Icon */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    marginBottom: '16px'
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {['All', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(
                      (st) => {
                        const active = statusFilter === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setStatusFilter(st)}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '5px',
                              border: active
                                ? '1px solid #ffffff'
                                : '1px solid rgba(255,255,255,0.16)',
                              background: active ? '#ffffff' : 'rgba(255,255,255,0.05)',
                              color: active ? '#000000' : 'rgba(255,255,255,0.8)',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            {st}
                          </button>
                        );
                      }
                    )}
                  </div>

                  {/* Search Input with Filter Icon Inside */}
                  <div style={{ position: 'relative', width: '360px', maxWidth: '100%' }}>
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search Order #, Customer, Email, or City..."
                      style={{
                        width: '100%',
                        padding: '9px 115px 9px 14px',
                        background: 'rgba(255,255,255,0.06)',
                        border: '1px solid rgba(255,255,255,0.22)',
                        borderRadius: '7px',
                        color: '#ffffff',
                        fontSize: '12px',
                        boxSizing: 'border-box'
                      }}
                    />

                    {/* Filter Icon Button Inside the Right Side of the Search Bar */}
                    <button
                      type="button"
                      onClick={() => setShowDateFilterMenu((prev) => !prev)}
                      title="Filter by Days, Weeks, Month, Years, or Specific Date"
                      style={{
                        position: 'absolute',
                        right: '5px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '5px 9px',
                        borderRadius: '5px',
                        border:
                          dateFilterType !== 'all'
                            ? '1px solid #ffffff'
                            : '1px solid rgba(255,255,255,0.18)',
                        background:
                          dateFilterType !== 'all' ? '#ffffff' : 'rgba(255,255,255,0.1)',
                        color: dateFilterType !== 'all' ? '#000000' : '#ffffff',
                        fontSize: '10px',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                      </svg>
                      <span>{dateFilterLabel()}</span>
                    </button>

                    {/* Date Filter Popover Dropdown */}
                    {showDateFilterMenu && (
                      <div
                        style={{
                          position: 'absolute',
                          right: 0,
                          top: 'calc(100% + 8px)',
                          width: '270px',
                          background: 'rgba(14, 14, 18, 0.98)',
                          backdropFilter: 'blur(20px)',
                          border: '1px solid rgba(255,255,255,0.24)',
                          borderRadius: '8px',
                          padding: '12px',
                          boxShadow: '0 18px 40px rgba(0,0,0,0.9)',
                          zIndex: 100
                        }}
                      >
                        <div
                          style={{
                            fontSize: '10px',
                            fontWeight: 800,
                            letterSpacing: '1.4px',
                            color: 'rgba(255,255,255,0.55)',
                            textTransform: 'uppercase',
                            marginBottom: '8px'
                          }}
                        >
                          FILTER BY TIMEFRAME
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                          {[
                            { id: 'all', label: 'All Time' },
                            { id: 'days', label: 'Days (Today)' },
                            { id: 'weeks', label: 'Weeks (Last 7 Days)' },
                            { id: 'month', label: 'Month (This Month)' },
                            { id: 'years', label: 'Years (This Year)' },
                            { id: 'specific', label: 'Specific Date' }
                          ].map((opt) => {
                            const active = dateFilterType === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  setDateFilterType(opt.id);
                                  if (opt.id !== 'specific') {
                                    setShowDateFilterMenu(false);
                                  }
                                }}
                                style={{
                                  width: '100%',
                                  textAlign: 'left',
                                  padding: '7px 10px',
                                  borderRadius: '5px',
                                  border: 'none',
                                  background: active ? '#ffffff' : 'rgba(255,255,255,0.05)',
                                  color: active ? '#000000' : '#ffffff',
                                  fontSize: '11px',
                                  fontWeight: active ? 800 : 600,
                                  cursor: 'pointer'
                                }}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>

                        {dateFilterType === 'specific' && (
                          <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.12)' }}>
                            <label
                              style={{
                                display: 'block',
                                fontSize: '10px',
                                fontWeight: 700,
                                color: 'rgba(255,255,255,0.7)',
                                marginBottom: '5px'
                              }}
                            >
                              SELECT DATE:
                            </label>
                            <input
                              type="date"
                              value={specificDate}
                              onChange={(e) => {
                                setSpecificDate(e.target.value);
                                setShowDateFilterMenu(false);
                              }}
                              style={{
                                width: '100%',
                                padding: '7px 10px',
                                background: 'rgba(255,255,255,0.08)',
                                border: '1px solid rgba(255,255,255,0.25)',
                                borderRadius: '5px',
                                color: '#ffffff',
                                fontSize: '12px',
                                colorScheme: 'dark',
                                boxSizing: 'border-box'
                              }}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {loading ? (
                  <div style={{ padding: '36px', textAlign: 'center', color: 'rgba(255,255,255,0.6)' }}>
                    Loading orders...
                  </div>
                ) : filteredOrders.length === 0 ? (
                  <div
                    style={{
                      padding: '44px 20px',
                      textAlign: 'center',
                      border: '1px dashed rgba(255,255,255,0.15)',
                      borderRadius: '8px'
                    }}
                  >
                    <div style={{ fontSize: '15px', fontWeight: 700, marginBottom: '6px' }}>
                      No matching orders found
                    </div>
                    <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.55)', margin: 0 }}>
                      Orders placed via Checkout will appear here automatically.
                    </p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {filteredOrders.map((order) => {
                      const badge = statusBadgeStyle(order.status);
                      return (
                        <div
                          key={order.id}
                          style={{
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: '8px',
                            padding: '16px 18px'
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '10px',
                              paddingBottom: '10px',
                              borderBottom: '1px solid rgba(255,255,255,0.08)',
                              marginBottom: '10px'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <span
                                style={{
                                  padding: '4px 10px',
                                  background: 'rgba(255,255,255,0.1)',
                                  borderRadius: '4px',
                                  fontSize: '12px',
                                  fontWeight: 800,
                                  letterSpacing: '1px'
                                }}
                              >
                                {order.order_number}
                              </span>
                              <div>
                                <div style={{ fontSize: '13px', fontWeight: 700 }}>
                                  {order.customer_name}{' '}
                                  <span style={{ fontWeight: 400, color: 'rgba(255,255,255,0.6)' }}>
                                    ({order.customer_email} • {order.customer_phone})
                                  </span>
                                </div>
                                <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.45)' }}>
                                  Placed {new Date(order.created_at).toLocaleString()}
                                </div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <span
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: '4px',
                                  background: badge.bg,
                                  border: `1px solid ${badge.border}`,
                                  color: badge.color,
                                  fontSize: '11px',
                                  fontWeight: 800,
                                  textTransform: 'uppercase'
                                }}
                              >
                                {order.status}
                              </span>

                              <strong style={{ fontSize: '16px', margin: '0 6px' }}>
                                ₱{formatPhp(order.total_amount)}
                              </strong>

                              <CustomDropdown
                                size="sm"
                                value={order.status}
                                onChange={(val) => handleStatusChange(order.id, val)}
                                options={[
                                  { value: 'Pending', label: 'Set: Pending', dotColor: '#f59e0b' },
                                  { value: 'Processing', label: 'Set: Processing', dotColor: '#3b82f6' },
                                  { value: 'Shipped', label: 'Set: Shipped', dotColor: '#a855f7' },
                                  { value: 'Delivered', label: 'Set: Delivered', dotColor: '#22c55e' },
                                  { value: 'Cancelled', label: 'Set: Cancelled', dotColor: '#ef4444' }
                                ]}
                                style={{
                                  background: '#111113',
                                  minWidth: '138px'
                                }}
                              />

                              <button
                                type="button"
                                onClick={() => handleDeleteOrder(order.id)}
                                style={{
                                  padding: '6px 10px',
                                  background: 'rgba(239, 68, 68, 0.14)',
                                  color: '#fca5a5',
                                  border: '1px solid rgba(239, 68, 68, 0.35)',
                                  borderRadius: '5px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  cursor: 'pointer'
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              justifyContent: 'space-between',
                              gap: '10px',
                              fontSize: '12px',
                              color: 'rgba(255,255,255,0.72)',
                              marginBottom: '10px'
                            }}
                          >
                            <div>
                              <strong>Destination:</strong> {order.shipping_address}, {order.city}
                              {order.province ? `, ${order.province}` : ''} {order.postal_code}
                              {order.notes ? ` • Note: "${order.notes}"` : ''}
                            </div>
                            <div>
                              <strong>Payment:</strong> {order.payment_method}
                            </div>
                          </div>

                          {Array.isArray(order.items) && order.items.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                              {order.items.map((item) => (
                                <div
                                  key={item.id}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    padding: '5px 10px',
                                    background: 'rgba(255,255,255,0.06)',
                                    border: '1px solid rgba(255,255,255,0.12)',
                                    borderRadius: '5px',
                                    fontSize: '11px'
                                  }}
                                >
                                  {item.image_url && (
                                    <img
                                      src={item.image_url}
                                      alt={item.product_title}
                                      style={{
                                        width: '24px',
                                        height: '24px',
                                        objectFit: 'contain'
                                      }}
                                    />
                                  )}
                                  <span>
                                    <strong>{item.product_title}</strong> ({item.variant_title}) ×{' '}
                                    {item.quantity} — ₱{formatPhp(item.price * item.quantity)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: SHOP INVENTORY & STOCK MANAGEMENT */}
            {activeTab === 'products' && (
              <div
                style={{
                  background: 'rgba(10, 10, 12, 0.84)',
                  backdropFilter: 'blur(22px)',
                  border: '1px solid rgba(255,255,255,0.16)',
                  borderRadius: '12px',
                  padding: '22px 26px'
                }}
              >
                {/* Inventory Top Overview Banner */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '14px',
                    paddingBottom: '16px',
                    marginBottom: '18px',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.12)'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <h3
                        style={{
                          margin: 0,
                          fontSize: '17px',
                          fontWeight: 800,
                          letterSpacing: '1.2px',
                          textTransform: 'uppercase',
                          color: '#ffffff'
                        }}
                      >
                        STORE INVENTORY & WAREHOUSE STOCK
                      </h3>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '4px',
                          background: 'rgba(74, 222, 128, 0.16)',
                          color: '#86efac',
                          border: '1px solid rgba(74, 222, 128, 0.35)'
                        }}
                      >
                        ● LIVE DB SYNC
                      </span>
                    </div>
                    <p style={{ margin: '3px 0 0', fontSize: '11.5px', color: 'rgba(255,255,255,0.55)' }}>
                      Manage sizes, individual stock levels, store pricing, and catalog items.
                    </p>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => setShowAddProductModal((prev) => !prev)}
                      style={{
                        padding: '8px 16px',
                        background: '#ffffff',
                        color: '#000000',
                        border: 'none',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 800,
                        letterSpacing: '1.2px',
                        textTransform: 'uppercase',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <span>+</span>
                      <span>ADD NEW PRODUCT</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleBulkRestockAll(10)}
                      title="Add +10 units to each size across all catalog items"
                      style={{
                        padding: '8px 14px',
                        background: 'rgba(74, 222, 128, 0.14)',
                        border: '1px solid rgba(74, 222, 128, 0.4)',
                        color: '#86efac',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      +10 To All Items
                    </button>

                    <button
                      type="button"
                      onClick={() => handleResetAllStock(15)}
                      title="Reset all sizes to 15 units across all products"
                      style={{
                        padding: '8px 14px',
                        background: 'rgba(255, 255, 255, 0.08)',
                        border: '1px solid rgba(255, 255, 255, 0.22)',
                        color: '#ffffff',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      Reset All (15/sz)
                    </button>
                  </div>
                </div>

                {/* 4 Inventory Metric Stat Tiles */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: '12px',
                    marginBottom: '18px'
                  }}
                >
                  <div
                    style={{
                      background: 'rgba(255, 255, 255, 0.04)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: '8px',
                      padding: '12px 14px'
                    }}
                  >
                    <div style={{ fontSize: '9.5px', fontWeight: 700, letterSpacing: '1px', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase' }}>
                      TOTAL CATALOG SKUs
                    </div>
                    <div style={{ fontSize: '20px', fontWeight: 800, margin: '4px 0 2px', color: '#ffffff' }}>
                      {products.length} Products
                    </div>
                    <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)' }}>
                      Pain Stain 2025 Series
                    </div>
                  </div>

                  <div
                    style={{
                      background: 'rgba(255, 255, 255, 0.04)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: '8px',
                      padding: '12px 14px'
                    }}
                  >
                    <div style={{ fontSize: '9.5px', fontWeight: 700, letterSpacing: '1px', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase' }}>
                      TOTAL UNITS IN STOCK
                    </div>
                    <div style={{ fontSize: '20px', fontWeight: 800, margin: '4px 0 2px', color: '#4ade80' }}>
                      {totalCatalogStock} Units
                    </div>
                    <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)' }}>
                      Across all sizes & variants
                    </div>
                  </div>

                  <div
                    style={{
                      background: 'rgba(255, 255, 255, 0.04)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: '8px',
                      padding: '12px 14px'
                    }}
                  >
                    <div style={{ fontSize: '9.5px', fontWeight: 700, letterSpacing: '1px', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase' }}>
                      INVENTORY VALUATION
                    </div>
                    <div style={{ fontSize: '20px', fontWeight: 800, margin: '4px 0 2px', color: '#ffffff' }}>
                      ₱{formatPhp(totalCatalogValue)}
                    </div>
                    <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)' }}>
                      Total retail asset worth
                    </div>
                  </div>

                  <div
                    style={{
                      background: 'rgba(255, 255, 255, 0.04)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: '8px',
                      padding: '12px 14px'
                    }}
                  >
                    <div style={{ fontSize: '9.5px', fontWeight: 700, letterSpacing: '1px', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase' }}>
                      STOCK LEVEL HEALTH
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 800, margin: '6px 0 3px', color: '#ffffff' }}>
                      <span style={{ color: '#4ade80' }}>{inStockProductsCount} In Stock</span> •{' '}
                      <span style={{ color: '#fbbf24' }}>{lowStockProductsCount} Low</span> •{' '}
                      <span style={{ color: '#f87171' }}>{outOfStockProductsCount} Sold Out</span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)' }}>
                      Threshold: Low stock ≤ 10 units
                    </div>
                  </div>
                </div>

                {/* Add New Product Drawer / Modal */}
                {showAddProductModal && (
                  <div
                    style={{
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.22)',
                      borderRadius: '10px',
                      padding: '20px',
                      marginBottom: '20px'
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: '14px'
                      }}
                    >
                      <h4 style={{ margin: 0, fontSize: '14px', letterSpacing: '1.5px' }}>
                        ADD NEW PRODUCT TO SHOP
                      </h4>
                      <button
                        type="button"
                        onClick={() => setShowAddProductModal(false)}
                        style={{
                          background: 'transparent',
                          color: 'rgba(255,255,255,0.7)',
                          border: '1px solid rgba(255,255,255,0.2)',
                          borderRadius: '4px',
                          padding: '4px 10px',
                          fontSize: '11px',
                          cursor: 'pointer'
                        }}
                      >
                        Close ✕
                      </button>
                    </div>

                    <form
                      onSubmit={handleAddNewProduct}
                      style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
                    >
                      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 0.8fr 1.5fr', gap: '12px' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, marginBottom: '4px' }}>
                            PRODUCT TITLE *
                          </label>
                          <input
                            type="text"
                            required
                            value={newProdTitle}
                            onChange={(e) => setNewProdTitle(e.target.value)}
                            placeholder="e.g. NIGHT OWL Heavy Tee"
                            style={{
                              width: '100%',
                              padding: '9px 12px',
                              background: 'rgba(255,255,255,0.06)',
                              border: '1px solid rgba(255,255,255,0.2)',
                              borderRadius: '6px',
                              color: '#ffffff',
                              fontSize: '12px',
                              boxSizing: 'border-box'
                            }}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, marginBottom: '4px' }}>
                            CATEGORY
                          </label>
                          <CustomDropdown
                            value={newProdCategory}
                            onChange={(val) => setNewProdCategory(val)}
                            options={['T-Shirts', 'Jerseys', 'Bottoms', 'Headwear', 'Accessories']}
                            style={{
                              width: '100%',
                              height: '38px',
                              background: '#121215',
                              fontSize: '12px'
                            }}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, marginBottom: '4px' }}>
                            PRICE (PHP) *
                          </label>
                          <input
                            type="number"
                            required
                            value={newProdPrice}
                            onChange={(e) => setNewProdPrice(e.target.value)}
                            style={{
                              width: '100%',
                              padding: '9px 12px',
                              background: 'rgba(255,255,255,0.06)',
                              border: '1px solid rgba(255,255,255,0.2)',
                              borderRadius: '6px',
                              color: '#ffffff',
                              fontSize: '12px',
                              boxSizing: 'border-box'
                            }}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, marginBottom: '4px' }}>
                            PRODUCT IMAGE URL
                          </label>
                          <input
                            type="text"
                            value={newProdImage}
                            onChange={(e) => setNewProdImage(e.target.value)}
                            placeholder="/brand/shirt_nobg.png"
                            style={{
                              width: '100%',
                              padding: '9px 12px',
                              background: 'rgba(255,255,255,0.06)',
                              border: '1px solid rgba(255,255,255,0.2)',
                              borderRadius: '6px',
                              color: '#ffffff',
                              fontSize: '12px',
                              boxSizing: 'border-box'
                            }}
                          />
                        </div>
                      </div>

                      {/* Colorway Selector for New Stock Drop */}
                      <div>
                        <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, marginBottom: '6px', letterSpacing: '1px' }}>
                          PRODUCT COLORWAY: <span style={{ color: '#4ade80' }}>{newProdColor}</span>
                        </label>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                          {COLOR_SWATCHES.map((sw) => {
                            const active = newProdColor === sw.name;
                            return (
                              <button
                                key={sw.name}
                                type="button"
                                onClick={() => setNewProdColor(sw.name)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '7px',
                                  padding: '6px 12px',
                                  borderRadius: '6px',
                                  background: active ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.04)',
                                  border: active
                                    ? '1.5px solid #4ade80'
                                    : '1px solid rgba(255,255,255,0.18)',
                                  color: '#ffffff',
                                  fontSize: '11px',
                                  fontWeight: active ? 700 : 500,
                                  cursor: 'pointer'
                                }}
                              >
                                <span
                                  style={{
                                    width: '12px',
                                    height: '12px',
                                    borderRadius: '50%',
                                    background: sw.hex,
                                    border: '1px solid rgba(255,255,255,0.45)',
                                    flexShrink: 0
                                  }}
                                />
                                <span>{sw.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr) 1.5fr', gap: '12px', alignItems: 'end' }}>
                        {['S', 'M', 'L', 'XL'].map((sz) => (
                          <div key={sz}>
                            <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, marginBottom: '4px', color: '#86efac' }}>
                              SIZE {sz} STOCK
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={newProdStock[sz]}
                              onChange={(e) =>
                                setNewProdStock((prev) => ({
                                  ...prev,
                                  [sz]: Math.max(0, Number(e.target.value) || 0)
                                }))
                              }
                              style={{
                                width: '100%',
                                padding: '9px 12px',
                                background: 'rgba(34, 197, 94, 0.08)',
                                border: '1px solid rgba(34, 197, 94, 0.4)',
                                borderRadius: '6px',
                                color: '#86efac',
                                fontWeight: 700,
                                fontSize: '12px',
                                boxSizing: 'border-box'
                              }}
                            />
                          </div>
                        ))}

                        <button
                          type="submit"
                          style={{
                            padding: '10px 18px',
                            background: '#ffffff',
                            color: '#000000',
                            border: 'none',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: 800,
                            letterSpacing: '1.5px',
                            textTransform: 'uppercase',
                            cursor: 'pointer'
                          }}
                        >
                          PUBLISH PRODUCT TO SHOP
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* Inventory Category & Stock Filter Controls */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    marginBottom: '16px'
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {['All', 'T-Shirts', 'Jerseys', 'Bottoms', 'Headwear', 'Accessories'].map(
                      (cat) => {
                        const active = productCategoryFilter === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setProductCategoryFilter(cat)}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '5px',
                              border: active
                                ? '1px solid #ffffff'
                                : '1px solid rgba(255,255,255,0.16)',
                              background: active ? '#ffffff' : 'rgba(255,255,255,0.05)',
                              color: active ? '#000000' : 'rgba(255,255,255,0.8)',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            {cat}
                          </button>
                        );
                      }
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <CustomDropdown
                      size="sm"
                      value={stockFilter}
                      onChange={(val) => setStockFilter(val)}
                      options={[
                        { value: 'all', label: 'All Stock Levels', dotColor: '#ffffff' },
                        { value: 'in_stock', label: 'In Stock Only', dotColor: '#22c55e' },
                        { value: 'low_stock', label: 'Low Stock (≤ 10)', dotColor: '#f59e0b' },
                        { value: 'out_of_stock', label: 'Out of Stock (0)', dotColor: '#ef4444' }
                      ]}
                      style={{
                        background: '#121215',
                        height: '35px',
                        minWidth: '165px'
                      }}
                    />

                    {/* Inventory Search Bar with Built-in Filtration Icon Popover */}
                    <div style={{ position: 'relative' }}>
                      <input
                        type="text"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Search product, category, or color..."
                        style={{
                          width: '265px',
                          padding: '8px 38px 8px 12px',
                          background: 'rgba(255,255,255,0.06)',
                          border:
                            productColorFilter !== 'All' || productSort !== 'default'
                              ? '1px solid #4ade80'
                              : '1px solid rgba(255,255,255,0.22)',
                          borderRadius: '6px',
                          color: '#ffffff',
                          fontSize: '12px',
                          boxSizing: 'border-box'
                        }}
                      />
                      <button
                        type="button"
                        title="Filter by Colorway & Sort"
                        onClick={() => setShowProductFilterMenu((prev) => !prev)}
                        style={{
                          position: 'absolute',
                          right: '6px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          width: '26px',
                          height: '26px',
                          borderRadius: '5px',
                          border: 'none',
                          background:
                            showProductFilterMenu ||
                            productColorFilter !== 'All' ||
                            productSort !== 'default'
                              ? 'rgba(74, 222, 128, 0.22)'
                              : 'transparent',
                          color:
                            productColorFilter !== 'All' || productSort !== 'default'
                              ? '#4ade80'
                              : 'rgba(255,255,255,0.72)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer'
                        }}
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                        </svg>
                      </button>

                      {showProductFilterMenu && (
                        <div
                          style={{
                            position: 'absolute',
                            right: 0,
                            top: '42px',
                            width: '260px',
                            zIndex: 80,
                            background: 'rgba(14, 14, 18, 0.98)',
                            backdropFilter: 'blur(18px)',
                            border: '1px solid rgba(255,255,255,0.2)',
                            borderRadius: '9px',
                            padding: '12px',
                            boxShadow: '0 16px 36px rgba(0,0,0,0.85)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '1.2px', color: 'rgba(255,255,255,0.6)' }}>
                              INVENTORY FILTERS
                            </span>
                            {(productColorFilter !== 'All' || productSort !== 'default') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setProductColorFilter('All');
                                  setProductSort('default');
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: '#f87171',
                                  fontSize: '10px',
                                  fontWeight: 700,
                                  cursor: 'pointer'
                                }}
                              >
                                Reset
                              </button>
                            )}
                          </div>

                          <div>
                            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.55)', marginBottom: '5px' }}>
                              COLORWAY
                            </div>
                            <CustomDropdown
                              size="sm"
                              value={productColorFilter}
                              onChange={(val) => setProductColorFilter(val)}
                              options={[
                                { value: 'All', label: 'All Colors', dotColor: '#ffffff' },
                                ...COLOR_SWATCHES.map((sw) => ({
                                  value: sw.name,
                                  label: sw.name,
                                  dotColor: sw.hex
                                }))
                              ]}
                              style={{ width: '100%', background: '#121216' }}
                            />
                          </div>

                          <div>
                            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.55)', marginBottom: '5px' }}>
                              SORT ORDER
                            </div>
                            <CustomDropdown
                              size="sm"
                              value={productSort}
                              onChange={(val) => setProductSort(val)}
                              options={[
                                { value: 'default', label: 'Default Catalog Order' },
                                { value: 'stock_asc', label: 'Stock: Lowest First' },
                                { value: 'stock_desc', label: 'Stock: Highest First' },
                                { value: 'price_asc', label: 'Price: Low to High' },
                                { value: 'price_desc', label: 'Price: High to Low' }
                              ]}
                              style={{ width: '100%', background: '#121216' }}
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => setShowProductFilterMenu(false)}
                            style={{
                              padding: '7px',
                              borderRadius: '6px',
                              border: 'none',
                              background: '#ffffff',
                              color: '#000000',
                              fontSize: '10.5px',
                              fontWeight: 800,
                              cursor: 'pointer'
                            }}
                          >
                            DONE
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Products Inventory Grid (Sleek, No-Overflow Design) */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))',
                    gap: '16px'
                  }}
                >
                  {filteredProducts.map((prod) => {
                    const totalStock = getProductTotalStock(prod);
                    const isSaving = savingProductId === prod.id;
                    const priceInputVal =
                      editingPriceMap[prod.id] !== undefined
                        ? editingPriceMap[prod.id]
                        : prod.price;

                    const isOutOfStock = totalStock === 0;
                    const isLowStock = totalStock > 0 && totalStock <= 10;

                    return (
                      <div
                        key={prod.id}
                        style={{
                          background: 'rgba(14, 14, 18, 0.88)',
                          border: isOutOfStock
                            ? '1px solid rgba(248, 113, 113, 0.35)'
                            : isLowStock
                            ? '1px solid rgba(251, 191, 36, 0.35)'
                            : '1px solid rgba(255, 255, 255, 0.12)',
                          borderRadius: '10px',
                          padding: '16px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '12px',
                          boxSizing: 'border-box',
                          overflow: 'hidden'
                        }}
                      >
                        {/* Top Row: Thumbnail, Info & Inline Price Editor */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <img
                            src={prod.images?.[0] || ''}
                            alt={prod.title}
                            style={{
                              width: '64px',
                              height: '64px',
                              objectFit: 'contain',
                              background: 'rgba(0,0,0,0.6)',
                              borderRadius: '8px',
                              padding: '4px',
                              flexShrink: 0
                            }}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '6px'
                              }}
                            >
                              <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase' }}>
                                {prod.category}
                              </span>
                              <span
                                style={{
                                  fontSize: '10px',
                                  fontWeight: 800,
                                  padding: '2px 7px',
                                  borderRadius: '4px',
                                  background: isOutOfStock
                                    ? 'rgba(248, 113, 113, 0.16)'
                                    : isLowStock
                                    ? 'rgba(251, 191, 36, 0.16)'
                                    : 'rgba(74, 222, 128, 0.16)',
                                  color: isOutOfStock ? '#f87171' : isLowStock ? '#fbbf24' : '#86efac',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {isOutOfStock ? '● SOLD OUT' : isLowStock ? `● ${totalStock} LOW STOCK` : `● ${totalStock} IN STOCK`}
                              </span>
                            </div>

                            <div
                              style={{
                                fontSize: '14.5px',
                                fontWeight: 800,
                                margin: '2px 0 4px',
                                color: '#ffffff',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}
                            >
                              {prod.title}
                            </div>

                            {/* Inline Price Adjuster */}
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '6px'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.65)' }}>
                                  Price: ₱
                                </span>
                                <input
                                  type="number"
                                  value={priceInputVal}
                                  onChange={(e) =>
                                    setEditingPriceMap((prev) => ({
                                      ...prev,
                                      [prod.id]: e.target.value
                                    }))
                                  }
                                  style={{
                                    width: '68px',
                                    padding: '3px 6px',
                                    background: 'rgba(255,255,255,0.07)',
                                    border: '1px solid rgba(255,255,255,0.2)',
                                    borderRadius: '4px',
                                    color: '#ffffff',
                                    fontSize: '11px',
                                    fontWeight: 700
                                  }}
                                />
                                {editingPriceMap[prod.id] !== undefined &&
                                  Number(editingPriceMap[prod.id]) !== Number(prod.price) && (
                                    <button
                                      type="button"
                                      onClick={() => handleSaveProductPrice(prod)}
                                      style={{
                                        padding: '3px 8px',
                                        background: '#ffffff',
                                        color: '#000000',
                                        border: 'none',
                                        borderRadius: '4px',
                                        fontSize: '10px',
                                        fontWeight: 800,
                                        cursor: 'pointer'
                                      }}
                                    >
                                      Save ₱
                                    </button>
                                  )}
                              </div>

                              <span style={{ fontSize: '10.5px', color: 'rgba(255,255,255,0.45)' }}>
                                Val: ₱{formatPhp((Number(prod.price) || 0) * totalStock)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Middle Row: Per-Size Stock Controls (Contained, Never Overflowing) */}
                        <div
                          style={{
                            background: 'rgba(0,0,0,0.45)',
                            border: '1px solid rgba(255,255,255,0.08)',
                            borderRadius: '8px',
                            padding: '9px 10px',
                            boxSizing: 'border-box'
                          }}
                        >
                          <div
                            style={{
                              fontSize: '9.5px',
                              fontWeight: 700,
                              letterSpacing: '1px',
                              color: 'rgba(255,255,255,0.5)',
                              marginBottom: '8px',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '8px'
                            }}
                          >
                            <span>STOCK BY SIZE / COLOR</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              {isSaving && <span style={{ color: '#86efac', fontWeight: 800 }}>Syncing...</span>}
                              <CustomDropdown
                                size="sm"
                                value={prod.color || 'Black'}
                                onChange={(val) => handleUpdateProductColor(prod, val)}
                                options={COLOR_SWATCHES.map((sw) => ({
                                  value: sw.name,
                                  label: sw.name,
                                  dotColor: sw.hex
                                }))}
                                style={{
                                  height: '24px',
                                  padding: '0 8px',
                                  fontSize: '10px',
                                  background: 'rgba(255,255,255,0.06)',
                                  border: '1px solid rgba(255,255,255,0.16)',
                                  minWidth: '104px'
                                }}
                              />
                            </div>
                          </div>

                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: `repeat(${Math.max(
                                1,
                                Math.min(4, prod.variants?.length || 1)
                              )}, minmax(0, 1fr))`,
                              gap: '6px',
                              boxSizing: 'border-box'
                            }}
                          >
                            {(prod.variants || []).map((v) => {
                              const st =
                                typeof v.stock === 'number'
                                  ? v.stock
                                  : v.availableForSale
                                  ? 15
                                  : 0;
                              const isZero = st === 0;
                              const isLow = st > 0 && st <= 5;
                              const tileBorder = isZero
                                ? '1px solid rgba(239, 68, 68, 0.45)'
                                : isLow
                                  ? '1px solid rgba(245, 158, 11, 0.45)'
                                  : '1px solid rgba(34, 197, 94, 0.32)';
                              const tileBg = isZero
                                ? 'rgba(239, 68, 68, 0.08)'
                                : isLow
                                  ? 'rgba(245, 158, 11, 0.08)'
                                  : 'rgba(34, 197, 94, 0.06)';
                              const stockNumColor = isZero
                                ? '#f87171'
                                : isLow
                                  ? '#fbbf24'
                                  : '#4ade80';

                              return (
                                <div
                                  key={v.id}
                                  style={{
                                    background: tileBg,
                                    border: tileBorder,
                                    borderRadius: '6px',
                                    padding: '6px 3px',
                                    textAlign: 'center',
                                    boxSizing: 'border-box',
                                    minWidth: 0
                                  }}
                                >
                                  <div
                                    style={{
                                      fontSize: '10px',
                                      fontWeight: 800,
                                      marginBottom: '4px',
                                      color: isZero ? '#fca5a5' : '#ffffff'
                                    }}
                                  >
                                    {v.title}
                                  </div>
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      gap: '3px'
                                    }}
                                  >
                                    <button
                                      type="button"
                                      title="Reduce stock by 1"
                                      onClick={() =>
                                        handleUpdateVariantStock(prod, v.id, st - 1)
                                      }
                                      style={{
                                        width: '21px',
                                        height: '21px',
                                        borderRadius: '4px',
                                        border: '1px solid rgba(239, 68, 68, 0.48)',
                                        background: 'rgba(239, 68, 68, 0.18)',
                                        color: '#fca5a5',
                                        fontSize: '12px',
                                        fontWeight: 800,
                                        lineHeight: 1,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: 'pointer',
                                        padding: 0
                                      }}
                                    >
                                      -
                                    </button>
                                    <span
                                      style={{
                                        minWidth: '22px',
                                        textAlign: 'center',
                                        color: stockNumColor,
                                        fontSize: '12px',
                                        fontWeight: 800
                                      }}
                                    >
                                      {st}
                                    </span>
                                    <button
                                      type="button"
                                      title="Add stock by 1"
                                      onClick={() =>
                                        handleUpdateVariantStock(prod, v.id, st + 1)
                                      }
                                      style={{
                                        width: '21px',
                                        height: '21px',
                                        borderRadius: '4px',
                                        border: '1px solid rgba(34, 197, 94, 0.5)',
                                        background: 'rgba(34, 197, 94, 0.2)',
                                        color: '#86efac',
                                        fontSize: '12px',
                                        fontWeight: 800,
                                        lineHeight: 1,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: 'pointer',
                                        padding: 0
                                      }}
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Bottom Quick Stock Actions */}
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px'
                          }}
                        >
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              type="button"
                              onClick={() => handleBulkRestockProduct(prod, 10, false)}
                              style={{
                                padding: '5px 10px',
                                background: 'rgba(74, 222, 128, 0.14)',
                                color: '#86efac',
                                border: '1px solid rgba(74, 222, 128, 0.35)',
                                borderRadius: '5px',
                                fontSize: '10px',
                                fontWeight: 800,
                                cursor: 'pointer'
                              }}
                            >
                              +10 Stock All
                            </button>
                            <button
                              type="button"
                              onClick={() => handleBulkRestockProduct(prod, 0, true)}
                              style={{
                                padding: '5px 10px',
                                background: 'rgba(248, 113, 113, 0.12)',
                                color: '#fca5a5',
                                border: '1px solid rgba(248, 113, 113, 0.3)',
                                borderRadius: '5px',
                                fontSize: '10px',
                                fontWeight: 700,
                                cursor: 'pointer'
                              }}
                            >
                              Set Sold Out
                            </button>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {prod.isCustom && (
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomProduct(prod.id)}
                                style={{
                                  padding: '5px 8px',
                                  background: 'transparent',
                                  color: '#f87171',
                                  border: '1px solid rgba(248,113,113,0.3)',
                                  borderRadius: '4px',
                                  fontSize: '10px',
                                  cursor: 'pointer'
                                }}
                              >
                                Remove
                              </button>
                            )}
                            <Link
                              href={`/Collections/${prod.handle}`}
                              style={{
                                fontSize: '11px',
                                color: 'rgba(255,255,255,0.8)',
                                textDecoration: 'underline'
                              }}
                            >
                              Store Page →
                            </Link>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: USERS & ROLES */}
            {activeTab === 'users' && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 330px',
                  gap: '18px',
                  alignItems: 'start'
                }}
              >
                {/* Users Table */}
                <div
                  style={{
                    background: 'rgba(10, 10, 12, 0.84)',
                    backdropFilter: 'blur(22px)',
                    border: '1px solid rgba(255,255,255,0.16)',
                    borderRadius: '12px',
                    padding: '20px 24px',
                    overflowX: 'auto'
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '10px',
                      marginBottom: '14px'
                    }}
                  >
                    <h4 style={{ margin: 0, fontSize: '13px', letterSpacing: '1.5px' }}>
                      REGISTERED ACCOUNTS ({filteredUsers.length})
                    </h4>

                    {/* Users Search Bar with Working Filter Icon Popover */}
                    <div style={{ position: 'relative' }}>
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Filter by name, email, or address..."
                        style={{
                          width: '260px',
                          padding: '8px 38px 8px 12px',
                          background: 'rgba(255,255,255,0.06)',
                          border:
                            userRoleFilter !== 'all' || userStatusFilter !== 'all'
                              ? '1px solid #4ade80'
                              : '1px solid rgba(255,255,255,0.2)',
                          borderRadius: '6px',
                          color: '#ffffff',
                          fontSize: '12px',
                          boxSizing: 'border-box'
                        }}
                      />
                      <button
                        type="button"
                        title="Filter by Role & Account Status"
                        onClick={() => setShowUserFilterMenu((prev) => !prev)}
                        style={{
                          position: 'absolute',
                          right: '6px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          width: '26px',
                          height: '26px',
                          borderRadius: '5px',
                          border: 'none',
                          background:
                            showUserFilterMenu ||
                            userRoleFilter !== 'all' ||
                            userStatusFilter !== 'all'
                              ? 'rgba(74, 222, 128, 0.22)'
                              : 'transparent',
                          color:
                            userRoleFilter !== 'all' || userStatusFilter !== 'all'
                              ? '#4ade80'
                              : 'rgba(255,255,255,0.72)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer'
                        }}
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                        </svg>
                      </button>

                      {showUserFilterMenu && (
                        <div
                          style={{
                            position: 'absolute',
                            right: 0,
                            top: '42px',
                            width: '240px',
                            zIndex: 80,
                            background: 'rgba(14, 14, 18, 0.98)',
                            backdropFilter: 'blur(18px)',
                            border: '1px solid rgba(255,255,255,0.2)',
                            borderRadius: '9px',
                            padding: '12px',
                            boxShadow: '0 16px 36px rgba(0,0,0,0.85)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '1.2px', color: 'rgba(255,255,255,0.6)' }}>
                              USER FILTERS
                            </span>
                            {(userRoleFilter !== 'all' || userStatusFilter !== 'all') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setUserRoleFilter('all');
                                  setUserStatusFilter('all');
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: '#f87171',
                                  fontSize: '10px',
                                  fontWeight: 700,
                                  cursor: 'pointer'
                                }}
                              >
                                Reset
                              </button>
                            )}
                          </div>

                          <div>
                            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.55)', marginBottom: '5px' }}>
                              ROLE
                            </div>
                            <CustomDropdown
                              size="sm"
                              value={userRoleFilter}
                              onChange={(val) => setUserRoleFilter(val)}
                              options={[
                                { value: 'all', label: 'All Roles', dotColor: '#ffffff' },
                                { value: 'admin', label: 'Admins Only', dotColor: '#fcd34d' },
                                { value: 'customer', label: 'Customers Only', dotColor: '#60a5fa' }
                              ]}
                              style={{ width: '100%', background: '#121216' }}
                            />
                          </div>

                          <div>
                            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.55)', marginBottom: '5px' }}>
                              ACCOUNT STATUS
                            </div>
                            <CustomDropdown
                              size="sm"
                              value={userStatusFilter}
                              onChange={(val) => setUserStatusFilter(val)}
                              options={[
                                { value: 'all', label: 'All Statuses', dotColor: '#ffffff' },
                                { value: 'active', label: 'Active Accounts', dotColor: '#22c55e' },
                                { value: 'suspended', label: 'Suspended Accounts', dotColor: '#f59e0b' }
                              ]}
                              style={{ width: '100%', background: '#121216' }}
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => setShowUserFilterMenu(false)}
                            style={{
                              padding: '7px',
                              borderRadius: '6px',
                              border: 'none',
                              background: '#ffffff',
                              color: '#000000',
                              fontSize: '10.5px',
                              fontWeight: 800,
                              cursor: 'pointer'
                            }}
                          >
                            DONE
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {userBannerMsg.text && (
                    <div
                      style={{
                        padding: '10px 14px',
                        borderRadius: '6px',
                        marginBottom: '14px',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        background:
                          userBannerMsg.type === 'error'
                            ? 'rgba(239, 68, 68, 0.16)'
                            : 'rgba(34, 197, 94, 0.14)',
                        border:
                          userBannerMsg.type === 'error'
                            ? '1px solid rgba(239, 68, 68, 0.45)'
                            : '1px solid rgba(34, 197, 94, 0.45)',
                        color: userBannerMsg.type === 'error' ? '#fca5a5' : '#86efac'
                      }}
                    >
                      {userBannerMsg.text}
                    </div>
                  )}

                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <thead>
                      <tr
                        style={{
                          background: 'rgba(255,255,255,0.05)',
                          textAlign: 'left',
                          fontSize: '10px',
                          letterSpacing: '1.2px',
                          textTransform: 'uppercase',
                          color: 'rgba(255,255,255,0.6)'
                        }}
                      >
                        <th style={{ padding: '12px 12px' }}>Full Name</th>
                        <th style={{ padding: '12px 12px' }}>Email</th>
                        <th style={{ padding: '12px 12px' }}>Birthdate / Age / Gender</th>
                        <th style={{ padding: '12px 12px' }}>Complete Address</th>
                        <th style={{ padding: '12px 12px' }}>Role &amp; Status</th>
                        <th style={{ padding: '12px 12px' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u) => {
                        const isSuspended = String(u.status || 'active').toLowerCase() === 'suspended';
                        const isSelf = Number(u.id) === Number(user?.id);
                        return (
                          <tr key={u.id} style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                            <td style={{ padding: '12px 12px', fontWeight: 700 }}>{u.name}</td>
                            <td style={{ padding: '12px 12px', color: 'rgba(255,255,255,0.75)' }}>
                              {u.email}
                            </td>
                            <td style={{ padding: '12px 12px', color: 'rgba(255,255,255,0.7)', fontSize: '11px' }}>
                              {u.birthdate || '—'} {u.age ? `(${u.age} yrs)` : ''} {u.gender ? `• ${u.gender}` : ''}
                            </td>
                            <td style={{ padding: '12px 12px', color: 'rgba(255,255,255,0.7)', fontSize: '11px' }}>
                              {u.address || '—'}
                            </td>
                            <td style={{ padding: '12px 12px' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', alignItems: 'flex-start' }}>
                                <span
                                  style={{
                                    padding: '3px 9px',
                                    borderRadius: '4px',
                                    background:
                                      u.role === 'admin' ? '#ffffff' : 'rgba(255,255,255,0.08)',
                                    color: u.role === 'admin' ? '#000000' : '#ffffff',
                                    fontSize: '9.5px',
                                    fontWeight: 800,
                                    letterSpacing: '1px',
                                    textTransform: 'uppercase'
                                  }}
                                >
                                  {u.role === 'admin' ? 'ADMIN' : 'CUSTOMER'}
                                </span>
                                <span
                                  style={{
                                    fontSize: '9.5px',
                                    fontWeight: 800,
                                    letterSpacing: '0.8px',
                                    color: isSuspended ? '#fbbf24' : '#4ade80'
                                  }}
                                >
                                  ● {isSuspended ? 'SUSPENDED' : 'ACTIVE'}
                                </span>
                              </div>
                            </td>
                            <td style={{ padding: '12px 12px' }}>
                              <div style={{ display: 'flex', gap: '6px', flexWrap: 'nowrap' }}>
                                <button
                                  type="button"
                                  disabled={isSelf}
                                  title={isSelf ? 'Cannot suspend your own active admin account' : ''}
                                  onClick={() => {
                                    setSuspendTarget(u);
                                    setSuspendReason('');
                                  }}
                                  style={{
                                    padding: '6px 11px',
                                    background: isSuspended
                                      ? 'rgba(34, 197, 94, 0.16)'
                                      : 'rgba(245, 158, 11, 0.16)',
                                    color: isSuspended ? '#86efac' : '#fcd34d',
                                    border: isSuspended
                                      ? '1px solid rgba(34, 197, 94, 0.45)'
                                      : '1px solid rgba(245, 158, 11, 0.45)',
                                    borderRadius: '5px',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    cursor: isSelf ? 'not-allowed' : 'pointer',
                                    opacity: isSelf ? 0.4 : 1,
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  {isSuspended ? 'Unsuspend' : 'Suspend'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isSelf}
                                  title={isSelf ? 'Cannot delete your own active admin account' : ''}
                                  onClick={() => {
                                    setDeleteTarget(u);
                                    setDeleteConfirmEmail('');
                                    setDeleteReason('');
                                  }}
                                  style={{
                                    padding: '6px 11px',
                                    background: 'rgba(239, 68, 68, 0.16)',
                                    color: '#fca5a5',
                                    border: '1px solid rgba(239, 68, 68, 0.45)',
                                    borderRadius: '5px',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    cursor: isSelf ? 'not-allowed' : 'pointer',
                                    opacity: isSelf ? 0.4 : 1,
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Quick Create User / Admin Card */}
                <div
                  style={{
                    background: 'rgba(10, 10, 12, 0.84)',
                    backdropFilter: 'blur(22px)',
                    border: '1px solid rgba(255,255,255,0.16)',
                    borderRadius: '12px',
                    padding: '20px 22px'
                  }}
                >
                  <h4 style={{ margin: '0 0 14px', fontSize: '13px', letterSpacing: '1.5px' }}>
                    CREATE USER / ADMIN
                  </h4>

                  {userActionMsg && (
                    <div
                      style={{
                        padding: '8px 10px',
                        background: 'rgba(255,255,255,0.08)',
                        border: '1px solid rgba(255,255,255,0.2)',
                        borderRadius: '6px',
                        fontSize: '11px',
                        marginBottom: '12px'
                      }}
                    >
                      {userActionMsg}
                    </div>
                  )}

                  <form
                    onSubmit={handleCreateUserFromAdmin}
                    style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
                  >
                    <input
                      type="text"
                      required
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                      placeholder="Full Name"
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        background: 'rgba(255,255,255,0.06)',
                        border: '1px solid rgba(255,255,255,0.2)',
                        borderRadius: '6px',
                        color: '#ffffff',
                        fontSize: '12px',
                        boxSizing: 'border-box'
                      }}
                    />
                    <input
                      type="email"
                      required
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      placeholder="Email Address"
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        background: 'rgba(255,255,255,0.06)',
                        border: '1px solid rgba(255,255,255,0.2)',
                        borderRadius: '6px',
                        color: '#ffffff',
                        fontSize: '12px',
                        boxSizing: 'border-box'
                      }}
                    />
                    <PasswordInput
                      required
                      minLength={8}
                      height="38px"
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                      placeholder="Password (min. 8 chars)"
                      autoComplete="new-password"
                      status={
                        !newUserPassword
                          ? 'neutral'
                          : newUserPassword.length < 8
                            ? 'invalid'
                            : 'valid'
                      }
                      helperText={
                        !newUserPassword
                          ? ''
                          : newUserPassword.length < 8
                            ? `Min. 8 chars (${newUserPassword.length}/8)`
                            : 'Valid length (8+ chars)'
                      }
                      style={{ fontSize: '12px' }}
                    />
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {['customer', 'admin'].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setNewUserRole(r)}
                          style={{
                            flex: 1,
                            padding: '8px',
                            borderRadius: '5px',
                            border:
                              newUserRole === r
                                ? '1px solid #ffffff'
                                : '1px solid rgba(255,255,255,0.2)',
                            background: newUserRole === r ? '#ffffff' : 'transparent',
                            color: newUserRole === r ? '#000000' : '#ffffff',
                            fontSize: '11px',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            cursor: 'pointer'
                          }}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                    <button
                      type="submit"
                      style={{
                        marginTop: '4px',
                        padding: '11px',
                        background: '#ffffff',
                        color: '#000000',
                        border: 'none',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 800,
                        letterSpacing: '1.5px',
                        textTransform: 'uppercase',
                        cursor: 'pointer'
                      }}
                    >
                      + ADD ACCOUNT
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* TAB 4: REAL-TIME AUDIT LOGS */}
            {activeTab === 'audit' && (() => {
              const filteredAuditLogs = auditLogs.filter((log) => {
                if (
                  auditCategoryFilter !== 'all' &&
                  String(log.category || '').toLowerCase() !== auditCategoryFilter
                ) {
                  return false;
                }
                if (
                  auditRoleFilter !== 'all' &&
                  String(log.actor_role || '').toLowerCase() !== auditRoleFilter
                ) {
                  return false;
                }
                if (auditTimeFilter !== 'all' && log.created_at) {
                  const d = new Date(log.created_at);
                  const now = new Date();
                  if (!isNaN(d.getTime())) {
                    if (
                      auditTimeFilter === 'today' &&
                      (d.getFullYear() !== now.getFullYear() ||
                        d.getMonth() !== now.getMonth() ||
                        d.getDate() !== now.getDate())
                    ) {
                      return false;
                    }
                    if (
                      auditTimeFilter === 'week' &&
                      now.getTime() - d.getTime() > 7 * 24 * 60 * 60 * 1000
                    ) {
                      return false;
                    }
                    if (
                      auditTimeFilter === 'month' &&
                      (d.getFullYear() !== now.getFullYear() || d.getMonth() !== now.getMonth())
                    ) {
                      return false;
                    }
                  }
                }
                if (auditSearch.trim()) {
                  const q = auditSearch.trim().toLowerCase();
                  return (
                    String(log.actor_name || '').toLowerCase().includes(q) ||
                    String(log.actor_email || '').toLowerCase().includes(q) ||
                    String(log.action || '').toLowerCase().includes(q) ||
                    String(log.target || '').toLowerCase().includes(q) ||
                    String(log.details || '').toLowerCase().includes(q)
                  );
                }
                return true;
              });

              const categoryStyle = (cat) => {
                switch (String(cat || '').toLowerCase()) {
                  case 'auth':
                    return { bg: 'rgba(59, 130, 246, 0.16)', color: '#93c5fd', border: 'rgba(59, 130, 246, 0.35)' };
                  case 'profile':
                    return { bg: 'rgba(6, 182, 212, 0.16)', color: '#67e8f9', border: 'rgba(6, 182, 212, 0.35)' };
                  case 'orders':
                    return { bg: 'rgba(245, 158, 11, 0.16)', color: '#fcd34d', border: 'rgba(245, 158, 11, 0.35)' };
                  case 'inventory':
                    return { bg: 'rgba(168, 85, 247, 0.16)', color: '#d8b4fe', border: 'rgba(168, 85, 247, 0.35)' };
                  case 'users':
                    return { bg: 'rgba(34, 197, 94, 0.16)', color: '#86efac', border: 'rgba(34, 197, 94, 0.35)' };
                  default:
                    return { bg: 'rgba(255, 255, 255, 0.1)', color: '#e5e7eb', border: 'rgba(255, 255, 255, 0.2)' };
                }
              };

              const authProfileCount = auditLogs.filter((l) =>
                ['auth', 'profile'].includes(String(l.category || '').toLowerCase())
              ).length;
              const orderEventsCount = auditLogs.filter(
                (l) => String(l.category || '').toLowerCase() === 'orders'
              ).length;
              const invUserEventsCount = auditLogs.filter((l) =>
                ['inventory', 'users'].includes(String(l.category || '').toLowerCase())
              ).length;

              return (
                <div
                  style={{
                    background: 'rgba(10, 10, 12, 0.84)',
                    backdropFilter: 'blur(22px)',
                    border: '1px solid rgba(255,255,255,0.16)',
                    borderRadius: '12px',
                    padding: '20px 24px'
                  }}
                >
                  {/* Audit Summary Strip */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                      gap: '12px',
                      marginBottom: '18px'
                    }}
                  >
                    {[
                      { label: 'TOTAL LOGGED EVENTS', value: auditLogs.length, color: '#ffffff' },
                      { label: 'AUTH & PROFILE', value: authProfileCount, color: '#67e8f9' },
                      { label: 'ORDER ACTIVITY', value: orderEventsCount, color: '#fcd34d' },
                      { label: 'INVENTORY & ROLES', value: invUserEventsCount, color: '#d8b4fe' }
                    ].map((s) => (
                      <div
                        key={s.label}
                        style={{
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid rgba(255,255,255,0.1)',
                          borderRadius: '8px',
                          padding: '12px 14px'
                        }}
                      >
                        <div style={{ fontSize: '9.5px', letterSpacing: '1.4px', color: 'rgba(255,255,255,0.5)' }}>
                          {s.label}
                        </div>
                        <div style={{ fontSize: '20px', fontWeight: 800, color: s.color, marginTop: '4px' }}>
                          {s.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Audit Controls Bar */}
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      marginBottom: '16px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <CustomDropdown
                        size="sm"
                        value={auditCategoryFilter}
                        onChange={(val) => setAuditCategoryFilter(val)}
                        options={[
                          { value: 'all', label: 'All Categories', dotColor: '#ffffff' },
                          { value: 'auth', label: 'Authentication', dotColor: '#60a5fa' },
                          { value: 'profile', label: 'Profile Changes', dotColor: '#22d3ee' },
                          { value: 'orders', label: 'Orders', dotColor: '#f59e0b' },
                          { value: 'inventory', label: 'Inventory & Stock', dotColor: '#c084fc' },
                          { value: 'users', label: 'Users & Roles', dotColor: '#4ade80' }
                        ]}
                        style={{
                          background: '#121215',
                          height: '36px',
                          minWidth: '175px'
                        }}
                      />

                      {/* Audit Search Bar with Working Filter Icon Popover */}
                      <div style={{ position: 'relative' }}>
                        <input
                          type="text"
                          value={auditSearch}
                          onChange={(e) => setAuditSearch(e.target.value)}
                          placeholder="Search user, action, order ref, or details..."
                          style={{
                            width: '305px',
                            height: '36px',
                            padding: '0 38px 0 12px',
                            background: 'rgba(255,255,255,0.06)',
                            border:
                              auditTimeFilter !== 'all' || auditRoleFilter !== 'all'
                                ? '1px solid #4ade80'
                                : '1px solid rgba(255,255,255,0.2)',
                            borderRadius: '6px',
                            color: '#ffffff',
                            fontSize: '12px',
                            boxSizing: 'border-box'
                          }}
                        />
                        <button
                          type="button"
                          title="Filter Audit Logs by Timeframe & Actor Role"
                          onClick={() => setShowAuditFilterMenu((prev) => !prev)}
                          style={{
                            position: 'absolute',
                            right: '6px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            width: '26px',
                            height: '26px',
                            borderRadius: '5px',
                            border: 'none',
                            background:
                              showAuditFilterMenu ||
                              auditTimeFilter !== 'all' ||
                              auditRoleFilter !== 'all'
                                ? 'rgba(74, 222, 128, 0.22)'
                                : 'transparent',
                            color:
                              auditTimeFilter !== 'all' || auditRoleFilter !== 'all'
                                ? '#4ade80'
                                : 'rgba(255,255,255,0.72)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer'
                          }}
                        >
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                          </svg>
                        </button>

                        {showAuditFilterMenu && (
                          <div
                            style={{
                              position: 'absolute',
                              right: 0,
                              top: '42px',
                              width: '240px',
                              zIndex: 80,
                              background: 'rgba(14, 14, 18, 0.98)',
                              backdropFilter: 'blur(18px)',
                              border: '1px solid rgba(255,255,255,0.2)',
                              borderRadius: '9px',
                              padding: '12px',
                              boxShadow: '0 16px 36px rgba(0,0,0,0.85)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '10px'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '1.2px', color: 'rgba(255,255,255,0.6)' }}>
                                AUDIT FILTERS
                              </span>
                              {(auditTimeFilter !== 'all' || auditRoleFilter !== 'all') && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAuditTimeFilter('all');
                                    setAuditRoleFilter('all');
                                  }}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#f87171',
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    cursor: 'pointer'
                                  }}
                                >
                                  Reset
                                </button>
                              )}
                            </div>

                            <div>
                              <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.55)', marginBottom: '5px' }}>
                                TIMEFRAME
                              </div>
                              <CustomDropdown
                                size="sm"
                                value={auditTimeFilter}
                                onChange={(val) => setAuditTimeFilter(val)}
                                options={[
                                  { value: 'all', label: 'All Time' },
                                  { value: 'today', label: 'Today' },
                                  { value: 'week', label: 'Last 7 Days' },
                                  { value: 'month', label: 'This Month' }
                                ]}
                                style={{ width: '100%', background: '#121216' }}
                              />
                            </div>

                            <div>
                              <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.55)', marginBottom: '5px' }}>
                                ACTOR ROLE
                              </div>
                              <CustomDropdown
                                size="sm"
                                value={auditRoleFilter}
                                onChange={(val) => setAuditRoleFilter(val)}
                                options={[
                                  { value: 'all', label: 'All Actors', dotColor: '#ffffff' },
                                  { value: 'admin', label: 'Admins Only', dotColor: '#fcd34d' },
                                  { value: 'customer', label: 'Customers Only', dotColor: '#60a5fa' }
                                ]}
                                style={{ width: '100%', background: '#121216' }}
                              />
                            </div>

                            <button
                              type="button"
                              onClick={() => setShowAuditFilterMenu(false)}
                              style={{
                                padding: '7px',
                                borderRadius: '6px',
                                border: 'none',
                                background: '#ffffff',
                                color: '#000000',
                                fontSize: '10.5px',
                                fontWeight: 800,
                                cursor: 'pointer'
                              }}
                            >
                              DONE
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={loadAdminData}
                      style={{
                        padding: '8px 14px',
                        background: 'rgba(255,255,255,0.08)',
                        color: '#ffffff',
                        border: '1px solid rgba(255,255,255,0.22)',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        letterSpacing: '1px',
                        cursor: 'pointer'
                      }}
                    >
                      REFRESH LOGS
                    </button>
                  </div>

                  {/* Audit Logs Table */}
                  {filteredAuditLogs.length === 0 ? (
                    <div
                      style={{
                        padding: '44px 16px',
                        textAlign: 'center',
                        color: 'rgba(255,255,255,0.55)',
                        fontSize: '13px',
                        border: '1px dashed rgba(255,255,255,0.14)',
                        borderRadius: '8px'
                      }}
                    >
                      No audit events match your current filter. Actions like logins, profile edits, orders, and stock changes are recorded automatically here.
                    </div>
                  ) : (
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                        <thead>
                          <tr
                            style={{
                              borderBottom: '1px solid rgba(255,255,255,0.14)',
                              color: 'rgba(255,255,255,0.55)',
                              fontSize: '10px',
                              letterSpacing: '1.2px',
                              textAlign: 'left'
                            }}
                          >
                            <th style={{ padding: '10px 8px' }}>TIMESTAMP</th>
                            <th style={{ padding: '10px 8px' }}>CATEGORY</th>
                            <th style={{ padding: '10px 8px' }}>ACTION</th>
                            <th style={{ padding: '10px 8px' }}>ACTOR</th>
                            <th style={{ padding: '10px 8px' }}>TARGET &amp; DETAILS</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredAuditLogs.map((log) => {
                            const cs = categoryStyle(log.category);
                            return (
                              <tr
                                key={log.id}
                                style={{
                                  borderBottom: '1px solid rgba(255,255,255,0.07)',
                                  verticalAlign: 'top'
                                }}
                              >
                                <td
                                  style={{
                                    padding: '11px 8px',
                                    color: 'rgba(255,255,255,0.55)',
                                    whiteSpace: 'nowrap',
                                    fontSize: '11px'
                                  }}
                                >
                                  {log.created_at
                                    ? new Date(log.created_at).toLocaleString()
                                    : '—'}
                                </td>
                                <td style={{ padding: '11px 8px', whiteSpace: 'nowrap' }}>
                                  <span
                                    style={{
                                      display: 'inline-block',
                                      padding: '3px 8px',
                                      borderRadius: '4px',
                                      background: cs.bg,
                                      color: cs.color,
                                      border: `1px solid ${cs.border}`,
                                      fontSize: '10px',
                                      fontWeight: 800,
                                      letterSpacing: '0.8px',
                                      textTransform: 'uppercase'
                                    }}
                                  >
                                    {log.category || 'system'}
                                  </span>
                                </td>
                                <td
                                  style={{
                                    padding: '11px 8px',
                                    fontWeight: 700,
                                    letterSpacing: '0.4px',
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  {log.action}
                                </td>
                                <td style={{ padding: '11px 8px' }}>
                                  <div style={{ fontWeight: 600 }}>{log.actor_name || 'System'}</div>
                                  {log.actor_email && (
                                    <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)' }}>
                                      {log.actor_email}{' '}
                                      <span
                                        style={{
                                          textTransform: 'uppercase',
                                          fontSize: '9.5px',
                                          color:
                                            log.actor_role === 'admin'
                                              ? '#fcd34d'
                                              : 'rgba(255,255,255,0.45)'
                                        }}
                                      >
                                        ({log.actor_role || 'user'})
                                      </span>
                                    </div>
                                  )}
                                </td>
                                <td style={{ padding: '11px 8px' }}>
                                  {log.target && (
                                    <div style={{ fontWeight: 600, color: '#ffffff' }}>
                                      {log.target}
                                    </div>
                                  )}
                                  {log.details && (
                                    <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.68)', marginTop: '2px' }}>
                                      {log.details}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })()}
          </>
        )}
      </div>

      {/* SUSPEND / UNSUSPEND ACCOUNT MODAL */}
      {suspendTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(0, 0, 0, 0.78)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <form
            onSubmit={handleConfirmSuspend}
            style={{
              width: '100%',
              maxWidth: '460px',
              background: '#111115',
              border:
                String(suspendTarget.status || 'active') === 'suspended'
                  ? '1px solid rgba(34, 197, 94, 0.45)'
                  : '1px solid rgba(245, 158, 11, 0.45)',
              borderRadius: '12px',
              padding: '24px 26px',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.85)',
              color: '#ffffff'
            }}
          >
            <div
              style={{
                fontSize: '10px',
                fontWeight: 800,
                letterSpacing: '2px',
                color:
                  String(suspendTarget.status || 'active') === 'suspended'
                    ? '#4ade80'
                    : '#fbbf24',
                marginBottom: '6px'
              }}
            >
              {String(suspendTarget.status || 'active') === 'suspended'
                ? 'REACTIVATE ACCOUNT'
                : 'SUSPEND ACCOUNT'}
            </div>
            <h3 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 800 }}>
              {String(suspendTarget.status || 'active') === 'suspended'
                ? `Unsuspend ${suspendTarget.name}?`
                : `Suspend ${suspendTarget.name}?`}
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: '12.5px', color: 'rgba(255,255,255,0.68)', lineHeight: 1.5 }}>
              {String(suspendTarget.status || 'active') === 'suspended'
                ? `Restoring this account will re-enable login access and send a reactivation email to `
                : `Suspending this account will immediately block sign-in access and send a suspension notice email to `}
              <strong style={{ color: '#ffffff' }}>{suspendTarget.email}</strong>.
            </p>

            {String(suspendTarget.status || 'active') !== 'suspended' && (
              <div style={{ marginBottom: '16px' }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '1.2px',
                    color: 'rgba(255,255,255,0.7)',
                    marginBottom: '6px'
                  }}
                >
                  REASON FOR SUSPENSION (INCLUDED IN EMAIL)
                </label>
                <input
                  type="text"
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder="e.g. Suspicious order activity / Policy violation"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.22)',
                    borderRadius: '6px',
                    color: '#ffffff',
                    fontSize: '12.5px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                disabled={userActionBusy}
                onClick={() => setSuspendTarget(null)}
                style={{
                  padding: '9px 16px',
                  borderRadius: '6px',
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: 'transparent',
                  color: '#ffffff',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                CANCEL
              </button>
              <button
                type="submit"
                disabled={userActionBusy}
                style={{
                  padding: '9px 18px',
                  borderRadius: '6px',
                  border: 'none',
                  background:
                    String(suspendTarget.status || 'active') === 'suspended'
                      ? '#22c55e'
                      : '#f59e0b',
                  color: '#000000',
                  fontSize: '11px',
                  fontWeight: 800,
                  letterSpacing: '0.8px',
                  cursor: userActionBusy ? 'wait' : 'pointer'
                }}
              >
                {userActionBusy
                  ? 'PROCESSING...'
                  : String(suspendTarget.status || 'active') === 'suspended'
                    ? 'CONFIRM UNSUSPEND & EMAIL'
                    : 'CONFIRM SUSPEND & EMAIL'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE ACCOUNT MODAL (REQUIRES TYPING EXACT USER EMAIL TO CONFIRM) */}
      {deleteTarget && (() => {
        const emailMatches =
          deleteConfirmEmail.trim().toLowerCase() ===
          String(deleteTarget.email || '').trim().toLowerCase();
        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              background: 'rgba(0, 0, 0, 0.82)',
              backdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px'
            }}
          >
            <form
              onSubmit={handleConfirmDeleteUser}
              style={{
                width: '100%',
                maxWidth: '480px',
                background: '#111115',
                border: '1px solid rgba(239, 68, 68, 0.5)',
                borderRadius: '12px',
                padding: '24px 26px',
                boxShadow: '0 24px 60px rgba(0, 0, 0, 0.9)',
                color: '#ffffff'
              }}
            >
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 800,
                  letterSpacing: '2px',
                  color: '#f87171',
                  marginBottom: '6px'
                }}
              >
                PERMANENT ACCOUNT DELETION
              </div>
              <h3 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 800 }}>
                Delete {deleteTarget.name}?
              </h3>
              <p style={{ margin: '0 0 14px', fontSize: '12.5px', color: 'rgba(255,255,255,0.68)', lineHeight: 1.5 }}>
                This permanently removes the account from Turso &amp; Supabase Auth and sends a deletion notice email to{' '}
                <strong style={{ color: '#fca5a5' }}>{deleteTarget.email}</strong>. This action cannot be undone.
              </p>

              <div style={{ marginBottom: '12px' }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '1.1px',
                    color: 'rgba(255,255,255,0.7)',
                    marginBottom: '6px'
                  }}
                >
                  REASON (OPTIONAL — INCLUDED IN EMAIL)
                </label>
                <input
                  type="text"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="e.g. User requested deletion / Duplicate account"
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    borderRadius: '6px',
                    color: '#ffffff',
                    fontSize: '12px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '1px',
                    color: 'rgba(255,255,255,0.8)',
                    marginBottom: '6px'
                  }}
                >
                  TYPE <span style={{ color: '#fca5a5', userSelect: 'all' }}>{deleteTarget.email}</span> TO CONFIRM *
                </label>
                <input
                  type="email"
                  required
                  value={deleteConfirmEmail}
                  onChange={(e) => setDeleteConfirmEmail(e.target.value)}
                  placeholder={deleteTarget.email}
                  autoComplete="off"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: 'rgba(255,255,255,0.06)',
                    border: !deleteConfirmEmail
                      ? '1.5px solid rgba(255,255,255,0.22)'
                      : emailMatches
                        ? '1.5px solid #22c55e'
                        : '1.5px solid #ef4444',
                    borderRadius: '6px',
                    color: '#ffffff',
                    fontSize: '12.5px',
                    boxSizing: 'border-box'
                  }}
                />
                {deleteConfirmEmail && (
                  <div
                    style={{
                      marginTop: '5px',
                      fontSize: '10.5px',
                      fontWeight: 600,
                      color: emailMatches ? '#4ade80' : '#f87171'
                    }}
                  >
                    {emailMatches ? '● Email confirmed — ready to delete' : '● Email does not match'}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  disabled={userActionBusy}
                  onClick={() => setDeleteTarget(null)}
                  style={{
                    padding: '9px 16px',
                    borderRadius: '6px',
                    border: '1px solid rgba(255,255,255,0.2)',
                    background: 'transparent',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={!emailMatches || userActionBusy}
                  style={{
                    padding: '9px 18px',
                    borderRadius: '6px',
                    border: 'none',
                    background: emailMatches ? '#ef4444' : 'rgba(239, 68, 68, 0.25)',
                    color: emailMatches ? '#ffffff' : 'rgba(255,255,255,0.45)',
                    fontSize: '11px',
                    fontWeight: 800,
                    letterSpacing: '0.8px',
                    cursor: emailMatches && !userActionBusy ? 'pointer' : 'not-allowed'
                  }}
                >
                  {userActionBusy ? 'DELETING...' : 'PERMANENTLY DELETE & EMAIL'}
                </button>
              </div>
            </form>
          </div>
        );
      })()}
    </div>
  );
}
