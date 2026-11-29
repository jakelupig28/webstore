import { NextResponse } from 'next/server';
import {
  getCatalogProducts,
  updateProductInventory,
  addCustomProduct,
  deleteCustomProduct,
  createAuditLog
} from '../db/db';
import { getUserFromRequest } from '../auth/auth';

export async function getProductsHandler() {
  try {
    const products = await getCatalogProducts();
    return NextResponse.json({ products });
  } catch (err) {
    console.error('Get products error:', err);
    return NextResponse.json({ error: 'Failed to load products.' }, { status: 500 });
  }
}

export async function updateProductHandler(request) {
  try {
    const actor = getUserFromRequest(request);
    const body = await request.json();
    const { productId, title, category, color, price, variants } = body || {};

    if (!productId) {
      return NextResponse.json({ error: 'productId is required.' }, { status: 400 });
    }

    await updateProductInventory({
      productId,
      title,
      category,
      color,
      price,
      variants
    });

    const totalStock = Array.isArray(variants)
      ? variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0)
      : null;

    await createAuditLog({
      actorId: actor?.id || null,
      actorName: actor?.name || 'Admin',
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'admin',
      action: 'INVENTORY_UPDATED',
      category: 'inventory',
      target: title || productId,
      details: [
        price !== undefined ? `Price: ₱${price}` : null,
        totalStock !== null ? `Total Stock: ${totalStock} units` : null
      ]
        .filter(Boolean)
        .join(' • ') || 'Updated product inventory'
    });

    const products = await getCatalogProducts();
    return NextResponse.json({ success: true, products });
  } catch (err) {
    console.error('Update product error:', err);
    return NextResponse.json({ error: 'Failed to update product inventory.' }, { status: 500 });
  }
}

export async function createProductHandler(request) {
  try {
    const actor = getUserFromRequest(request);
    const body = await request.json();
    const { title, category, color, price, imageUrl, description, stockPerSize } = body || {};

    if (!title) {
      return NextResponse.json({ error: 'Product title is required.' }, { status: 400 });
    }

    const created = await addCustomProduct({
      title,
      category,
      color,
      price,
      imageUrl,
      description,
      stockPerSize
    });

    await createAuditLog({
      actorId: actor?.id || null,
      actorName: actor?.name || 'Admin',
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'admin',
      action: 'PRODUCT_CREATED',
      category: 'inventory',
      target: title,
      details: `Added ${category || 'T-Shirts'} drop at ₱${price || 400}`
    });

    const products = await getCatalogProducts();
    return NextResponse.json({ success: true, created, products });
  } catch (err) {
    console.error('Create product error:', err);
    return NextResponse.json({ error: 'Failed to add product.' }, { status: 500 });
  }
}

export async function deleteProductHandler(request) {
  try {
    const actor = getUserFromRequest(request);
    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('productId');
    if (!productId) {
      return NextResponse.json({ error: 'productId is required.' }, { status: 400 });
    }
    await deleteCustomProduct(productId);

    await createAuditLog({
      actorId: actor?.id || null,
      actorName: actor?.name || 'Admin',
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'admin',
      action: 'PRODUCT_DELETED',
      category: 'inventory',
      target: productId,
      details: `Removed custom product (${productId})`
    });

    const products = await getCatalogProducts();
    return NextResponse.json({ success: true, products });
  } catch (err) {
    console.error('Delete product error:', err);
    return NextResponse.json({ error: 'Failed to delete product.' }, { status: 500 });
  }
}
