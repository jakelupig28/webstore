import { NextResponse } from 'next/server';
import {
  createOrder,
  getOrders,
  updateOrderStatus,
  deleteOrder,
  createAuditLog,
  getDatabaseStatus
} from '../db/db';
import { getUserFromRequest } from '../auth/auth';

export async function getOrdersHandler(request) {
  try {
    const user = getUserFromRequest(request);
    const { searchParams } = new URL(request.url);
    const queryEmail = searchParams.get('email');
    const queryUserId = searchParams.get('userId');

    const isAdmin = user?.role === 'admin' || searchParams.get('role') === 'admin';
    const userId = user?.id || queryUserId || null;
    const email = user?.email || queryEmail || null;

    const orders = await getOrders({ userId, email, isAdmin });
    const dbStatus = await getDatabaseStatus();

    return NextResponse.json({ orders, dbStatus });
  } catch (err) {
    console.error('Get orders error:', err);
    return NextResponse.json({ error: 'Failed to load orders.' }, { status: 500 });
  }
}

export async function createOrderHandler(request) {
  try {
    const sessionUser = getUserFromRequest(request);
    const body = await request.json();

    const {
      userId,
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      city,
      province,
      postalCode,
      paymentMethod,
      notes,
      totalAmount,
      items
    } = body || {};

    if (!customerName || !customerEmail || !customerPhone || !shippingAddress || !city || !postalCode) {
      return NextResponse.json(
        { error: 'Please fill in all required shipping and contact fields.' },
        { status: 400 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: 'Cannot place an order with an empty cart.' },
        { status: 400 }
      );
    }

    const orderNumber = `LS-${Date.now().toString().slice(-6)}-${Math.random()
      .toString(36)
      .substring(2, 5)
      .toUpperCase()}`;

    const created = await createOrder({
      orderNumber,
      userId: sessionUser?.id || userId || null,
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      city,
      province: province || '',
      postalCode,
      paymentMethod: paymentMethod || 'COD',
      notes: notes || '',
      totalAmount: Number(totalAmount) || 0,
      items
    });

    await createAuditLog({
      actorId: sessionUser?.id || userId || null,
      actorName: sessionUser?.name || customerName,
      actorEmail: sessionUser?.email || customerEmail,
      actorRole: sessionUser?.role || 'customer',
      action: 'ORDER_CREATED',
      category: 'orders',
      target: created.orderNumber,
      details: `${items.length} item(s) • Total ₱${Number(totalAmount || 0).toFixed(2)} • ${paymentMethod || 'COD'}`
    });

    return NextResponse.json({
      success: true,
      orderId: created.id,
      orderNumber: created.orderNumber,
      engine: created.engine
    });
  } catch (err) {
    console.error('Create order error:', err);
    return NextResponse.json(
      { error: 'Failed to create order. Please try again.' },
      { status: 500 }
    );
  }
}

export async function updateOrderHandler(request, { params }) {
  try {
    const actor = getUserFromRequest(request);
    const orderId = params?.id;
    const body = await request.json();
    const { status } = body || {};

    if (!orderId || !status) {
      return NextResponse.json({ error: 'Order ID and status are required.' }, { status: 400 });
    }

    await updateOrderStatus(orderId, status);

    await createAuditLog({
      actorId: actor?.id || null,
      actorName: actor?.name || 'Admin',
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'admin',
      action: 'ORDER_STATUS_UPDATED',
      category: 'orders',
      target: `Order #${orderId}`,
      details: `Order status changed to "${status}"`
    });

    return NextResponse.json({ success: true, status });
  } catch (err) {
    console.error('Update order error:', err);
    return NextResponse.json({ error: 'Failed to update order status.' }, { status: 500 });
  }
}

export async function deleteOrderHandler(request, { params }) {
  try {
    const actor = getUserFromRequest(request);
    const orderId = params?.id;
    if (!orderId) {
      return NextResponse.json({ error: 'Order ID is required.' }, { status: 400 });
    }
    await deleteOrder(orderId);

    await createAuditLog({
      actorId: actor?.id || null,
      actorName: actor?.name || 'Admin',
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'admin',
      action: 'ORDER_DELETED',
      category: 'orders',
      target: `Order #${orderId}`,
      details: `Deleted order record #${orderId}`
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Delete order error:', err);
    return NextResponse.json({ error: 'Failed to delete order.' }, { status: 500 });
  }
}
