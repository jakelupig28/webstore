import { createClient } from '@libsql/client';
import { PRODUCTS } from '../data/products';

const DEFAULT_ADMIN_HASH =
  'larosalt2025:58518420f55c65cfbd4acbf93dbecdc3c904d433dc5c36ee75faa6f3e6792b19b04901c987ed7716c972d31330aedbf4403dbf058f8550b2030a2b0037a07053';
const DEFAULT_CUSTOMER_HASH =
  'larosalt2025:160678ec17b3984817dd09c1336f36565b01dbc6002cbd5029da0e4a4c90bfb05def29aea641fce5851743818cdc6bdc848288e05fbf01e8a228051b3d9b0638';

let client = null;
let initialized = false;

export function isTursoConfigured() {
  return Boolean(
    process.env.TURSO_DATABASE_URL &&
    process.env.TURSO_AUTH_TOKEN &&
    !process.env.TURSO_DATABASE_URL.includes('your-db-name')
  );
}

export async function getTursoClient() {
  if (!isTursoConfigured()) return null;

  if (client && initialized) {
    return client;
  }

  try {
    client = createClient({
      url: process.env.TURSO_DATABASE_URL,
      authToken: process.env.TURSO_AUTH_TOKEN
    });

    // Auto-bootstrap tables if they do not exist
    await client.batch([
      `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'customer',
        birthdate TEXT DEFAULT '',
        age INTEGER NULL,
        gender TEXT DEFAULT '',
        address TEXT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );`,
      `CREATE TABLE IF NOT EXISTS products_inventory (
        product_id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        handle TEXT NOT NULL,
        category TEXT NOT NULL,
        price REAL NOT NULL,
        image_url TEXT DEFAULT '',
        description TEXT NULL,
        variants_json TEXT NOT NULL,
        is_custom INTEGER DEFAULT 0,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );`,
      `CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_number TEXT NOT NULL UNIQUE,
        user_id INTEGER NULL,
        customer_name TEXT NOT NULL,
        customer_email TEXT NOT NULL,
        customer_phone TEXT NOT NULL,
        shipping_address TEXT NOT NULL,
        city TEXT NOT NULL,
        province TEXT NOT NULL DEFAULT '',
        postal_code TEXT NOT NULL,
        payment_method TEXT NOT NULL DEFAULT 'COD',
        notes TEXT NULL,
        total_amount REAL NOT NULL,
        status TEXT NOT NULL DEFAULT 'Pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );`,
      `CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        product_id TEXT NOT NULL,
        product_title TEXT NOT NULL,
        variant_title TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        price REAL NOT NULL,
        image_url TEXT DEFAULT '',
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
      );`,
      `CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        actor_id INTEGER NULL,
        actor_name TEXT NOT NULL DEFAULT 'System',
        actor_email TEXT NOT NULL DEFAULT '',
        actor_role TEXT NOT NULL DEFAULT 'system',
        action TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'system',
        target TEXT DEFAULT '',
        details TEXT DEFAULT '',
        ip_address TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );`
    ]);

    // Seed default admin and customer accounts if users table is fresh
    await client.execute({
      sql: `INSERT OR IGNORE INTO users (id, name, email, password_hash, role, birthdate, age, gender, address) VALUES
        (1, 'LARO SPORTS Admin', 'admin@larosports.com', ?, 'admin', '2000-01-01', 26, 'Male', 'LARO SPORTS HQ, Metro Manila'),
        (2, 'Demo Customer', 'customer@larosports.com', ?, 'customer', '2002-05-15', 24, 'Male', '142 Katipunan Ave, Quezon City, Metro Manila');`,
      args: [DEFAULT_ADMIN_HASH, DEFAULT_CUSTOMER_HASH]
    });

    // Auto-migrate status column on users & color column on products_inventory
    for (const alterSql of [
      "ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active'",
      "ALTER TABLE products_inventory ADD COLUMN color TEXT DEFAULT 'Black'"
    ]) {
      try {
        await client.execute(alterSql);
      } catch {
        // Column already exists
      }
    }

    initialized = true;
    return client;
  } catch (err) {
    console.error('Turso connection/bootstrap error:', err);
    client = null;
    initialized = false;
    return null;
  }
}

// -----------------------------------------------------------------------------
// USER OPERATIONS
// -----------------------------------------------------------------------------
export async function findTursoUserByEmail(email) {
  const turso = await getTursoClient();
  if (!turso) return null;

  const normalized = String(email || '').trim().toLowerCase();
  const res = await turso.execute({
    sql: 'SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1',
    args: [normalized]
  });

  return res.rows[0] || null;
}

export async function findTursoUserById(id) {
  const turso = await getTursoClient();
  if (!turso) return null;

  const res = await turso.execute({
    sql: 'SELECT id, name, email, role, status, birthdate, age, gender, address, created_at FROM users WHERE id = ? LIMIT 1',
    args: [Number(id)]
  });

  return res.rows[0] || null;
}

export async function createTursoUser({
  name,
  email,
  passwordHash,
  role = 'customer',
  birthdate = '',
  age = null,
  gender = '',
  address = ''
}) {
  const turso = await getTursoClient();
  if (!turso) return null;

  const normalizedEmail = String(email || '').trim().toLowerCase();
  const validRole = role === 'admin' ? 'admin' : 'customer';
  const numericAge = age !== null && age !== '' ? Number(age) : null;

  const res = await turso.execute({
    sql: 'INSERT INTO users (name, email, password_hash, role, birthdate, age, gender, address) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    args: [name.trim(), normalizedEmail, passwordHash, validRole, birthdate || '', numericAge, gender || '', address || '']
  });

  return {
    id: Number(res.lastInsertRowid),
    name: name.trim(),
    email: normalizedEmail,
    role: validRole,
    birthdate: birthdate || '',
    age: numericAge,
    gender: gender || '',
    address: address || '',
    created_at: new Date().toISOString()
  };
}

export async function getAllTursoUsers() {
  const turso = await getTursoClient();
  if (!turso) return [];

  const res = await turso.execute(
    'SELECT id, name, email, role, status, birthdate, age, gender, address, created_at FROM users ORDER BY created_at DESC'
  );
  return res.rows || [];
}

export async function updateTursoUserRole(userId, role) {
  const turso = await getTursoClient();
  if (!turso) return false;

  const validRole = role === 'admin' ? 'admin' : 'customer';
  await turso.execute({
    sql: 'UPDATE users SET role = ? WHERE id = ?',
    args: [validRole, Number(userId)]
  });
  return true;
}

export async function updateTursoUserStatus(userId, status) {
  const turso = await getTursoClient();
  if (!turso) return false;

  const validStatus = status === 'suspended' ? 'suspended' : 'active';
  await turso.execute({
    sql: 'UPDATE users SET status = ? WHERE id = ?',
    args: [validStatus, Number(userId)]
  });
  return true;
}

export async function deleteTursoUser(userId) {
  const turso = await getTursoClient();
  if (!turso) return false;

  await turso.execute({
    sql: 'DELETE FROM users WHERE id = ?',
    args: [Number(userId)]
  });
  return true;
}

// -----------------------------------------------------------------------------
// INVENTORY & PRODUCT OPERATIONS
// -----------------------------------------------------------------------------
function enrichDefaultProducts() {
  return PRODUCTS.map((p) => ({
    ...p,
    variants: (p.variants || []).map((v) => ({
      ...v,
      stock: typeof v.stock === 'number' ? v.stock : v.availableForSale ? 15 : 0,
      availableForSale: typeof v.stock === 'number' ? v.stock > 0 : Boolean(v.availableForSale)
    }))
  }));
}

export async function getTursoCatalogProducts() {
  const turso = await getTursoClient();
  if (!turso) return null;

  const baseProducts = enrichDefaultProducts();
  const res = await turso.execute('SELECT * FROM products_inventory');
  const rows = res.rows || [];
  const rowMap = new Map(rows.map((r) => [r.product_id, r]));

  const merged = baseProducts.map((p) => {
    const override = rowMap.get(p.id);
    if (!override) return p;
    let parsedVariants = p.variants;
    try {
      parsedVariants = JSON.parse(override.variants_json);
    } catch {}
    return {
      ...p,
      title: override.title || p.title,
      category: override.category || p.category,
      color: override.color || p.color || 'Black',
      price: Number(override.price) || p.price,
      description: override.description || p.description,
      images: override.image_url ? [override.image_url] : p.images,
      variants: parsedVariants
    };
  });

  const customRows = rows.filter((r) => r.is_custom && !baseProducts.some((b) => b.id === r.product_id));
  const customProducts = customRows.map((r) => {
    let parsedVariants = [];
    try {
      parsedVariants = JSON.parse(r.variants_json);
    } catch {}
    return {
      id: r.product_id,
      numericId: String(Date.now()).slice(-4),
      title: r.title,
      handle: r.handle,
      color: r.color || 'Black',
      description: r.description || 'LARO SPORTS™ Official Streetwear Drop.',
      descriptionHtml: `<p><strong>LARO SPORTS™ — PAIN STAIN 2025</strong></p><p>${r.description || ''}</p>`,
      tags: [r.category, 'PAIN STAIN 2025'],
      price: Number(r.price) || 400,
      currencyCode: 'PHP',
      images: [r.image_url || '/brand/basiclogo_nobg.png'],
      variants: parsedVariants,
      category: r.category,
      isCustom: true
    };
  });

  return [...customProducts, ...merged];
}

export async function updateTursoProductInventory({ productId, title, category, color, price, variants }) {
  const turso = await getTursoClient();
  if (!turso) return false;

  const catalog = await getTursoCatalogProducts();
  const existing = catalog ? catalog.find((p) => p.id === productId) : null;
  if (!existing) return false;

  const updatedTitle = title !== undefined ? title : existing.title;
  const updatedCategory = category !== undefined ? category : existing.category;
  const updatedColor = color !== undefined ? color : (existing.color || 'Black');
  const updatedPrice = price !== undefined ? Number(price) : Number(existing.price);

  const updatedVariants = (variants || existing.variants).map((v) => {
    const stock = Math.max(0, Number(v.stock ?? (v.availableForSale ? 15 : 0)));
    return {
      ...v,
      price: updatedPrice,
      stock,
      availableForSale: stock > 0
    };
  });

  await turso.execute({
    sql: `INSERT INTO products_inventory (
      product_id, title, handle, category, color, price, image_url, description, variants_json, is_custom
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(product_id) DO UPDATE SET
      title = excluded.title,
      category = excluded.category,
      color = excluded.color,
      price = excluded.price,
      variants_json = excluded.variants_json`,
    args: [
      productId,
      updatedTitle,
      existing.handle,
      updatedCategory,
      updatedColor,
      updatedPrice,
      existing.images?.[0] || '',
      existing.description || '',
      JSON.stringify(updatedVariants),
      existing.isCustom ? 1 : 0
    ]
  });

  return true;
}

export async function addTursoCustomProduct({
  title,
  category = 'T-Shirts',
  color = 'Black',
  price = 400,
  imageUrl = '/brand/basiclogo_nobg.png',
  description = 'Product Details: Fabric: Premium Cotton 230-240 GSM. Oversized Boxy Fit.',
  stockPerSize = { S: 15, M: 15, L: 15, XL: 15 }
}) {
  const turso = await getTursoClient();
  if (!turso) return null;

  const cleanTitle = String(title || 'New Streetwear Item').trim();
  const handle = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') + '-' + Date.now().toString().slice(-4);
  const productId = `laro_custom_${Date.now()}`;
  const numPrice = Number(price) || 400;

  const sizeKeys = Object.keys(stockPerSize || { S: 15, M: 15, L: 15, XL: 15 });
  const variants = sizeKeys.map((sz) => {
    const st = Math.max(0, Number(stockPerSize[sz] ?? 15));
    return {
      id: `${handle}-${sz.toLowerCase()}`,
      title: sz,
      price: numPrice,
      stock: st,
      availableForSale: st > 0
    };
  });

  await turso.execute({
    sql: `INSERT INTO products_inventory (
      product_id, title, handle, category, color, price, image_url, description, variants_json, is_custom
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    args: [
      productId,
      cleanTitle,
      handle,
      category,
      color || 'Black',
      numPrice,
      imageUrl || '/brand/basiclogo_nobg.png',
      description,
      JSON.stringify(variants)
    ]
  });

  return { id: productId, handle };
}

export async function deleteTursoCustomProduct(productId) {
  const turso = await getTursoClient();
  if (!turso) return false;

  await turso.execute({
    sql: 'DELETE FROM products_inventory WHERE product_id = ?',
    args: [productId]
  });
  return true;
}

// -----------------------------------------------------------------------------
// ORDERS & CHECKOUT OPERATIONS
// -----------------------------------------------------------------------------
export async function createTursoOrder({
  orderNumber,
  userId = null,
  customerName,
  customerEmail,
  customerPhone,
  shippingAddress,
  city,
  province = '',
  postalCode,
  paymentMethod = 'COD',
  notes = '',
  totalAmount,
  items = []
}) {
  const turso = await getTursoClient();
  if (!turso) return null;

  // Deduct inventory stock for each ordered item
  try {
    const catalog = await getTursoCatalogProducts();
    if (catalog) {
      for (const item of items) {
        const prod = catalog.find((p) => p.id === item.productId || p.title === item.productTitle);
        if (prod && Array.isArray(prod.variants)) {
          const updatedVariants = prod.variants.map((v) => {
            if (v.title === item.variantTitle || v.id === item.productId) {
              const currentStock = typeof v.stock === 'number' ? v.stock : v.availableForSale ? 15 : 0;
              const nextStock = Math.max(0, currentStock - (Number(item.quantity) || 1));
              return { ...v, stock: nextStock, availableForSale: nextStock > 0 };
            }
            return v;
          });
          await updateTursoProductInventory({
            productId: prod.id,
            variants: updatedVariants
          });
        }
      }
    }
  } catch (err) {
    console.warn('Turso stock decrement warning:', err);
  }

  const orderRes = await turso.execute({
    sql: `INSERT INTO orders (
      order_number, user_id, customer_name, customer_email, customer_phone,
      shipping_address, city, province, postal_code, payment_method,
      notes, total_amount, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
    args: [
      orderNumber,
      userId || null,
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      city,
      province,
      postalCode,
      paymentMethod,
      notes,
      Number(totalAmount) || 0
    ]
  });

  const orderId = Number(orderRes.lastInsertRowid);

  if (items.length > 0) {
    const batchItems = items.map((item) => ({
      sql: `INSERT INTO order_items (
        order_id, product_id, product_title, variant_title, quantity, price, image_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        orderId,
        String(item.productId || 'item'),
        String(item.productTitle || 'Product'),
        String(item.variantTitle || 'Default'),
        Number(item.quantity) || 1,
        Number(item.price) || 0,
        String(item.imageUrl || '')
      ]
    }));
    await turso.batch(batchItems);
  }

  return { id: orderId, orderNumber, engine: 'turso' };
}

export async function getTursoOrders({ userId = null, email = null, isAdmin = false }) {
  const turso = await getTursoClient();
  if (!turso) return null;

  let orders = [];
  if (isAdmin) {
    const res = await turso.execute('SELECT * FROM orders ORDER BY created_at DESC');
    orders = res.rows || [];
  } else if (userId || email) {
    const res = await turso.execute({
      sql: 'SELECT * FROM orders WHERE user_id = ? OR LOWER(customer_email) = LOWER(?) ORDER BY created_at DESC',
      args: [userId || -1, email || '']
    });
    orders = res.rows || [];
  }

  if (orders.length === 0) return [];

  const orderIds = orders.map((o) => o.id);
  const placeholders = orderIds.map(() => '?').join(',');
  const itemsRes = await turso.execute({
    sql: `SELECT * FROM order_items WHERE order_id IN (${placeholders})`,
    args: orderIds
  });
  const items = itemsRes.rows || [];

  return orders.map((order) => ({
    ...order,
    items: items.filter((i) => Number(i.order_id) === Number(order.id))
  }));
}

export async function updateTursoOrderStatus(orderId, status) {
  const turso = await getTursoClient();
  if (!turso) return false;

  const allowed = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
  const validStatus = allowed.includes(status) ? status : 'Pending';

  await turso.execute({
    sql: 'UPDATE orders SET status = ? WHERE id = ?',
    args: [validStatus, Number(orderId)]
  });
  return true;
}

export async function deleteTursoOrder(orderId) {
  const turso = await getTursoClient();
  if (!turso) return false;

  await turso.batch([
    { sql: 'DELETE FROM order_items WHERE order_id = ?', args: [Number(orderId)] },
    { sql: 'DELETE FROM orders WHERE id = ?', args: [Number(orderId)] }
  ]);
  return true;
}

export async function getTursoStatus() {
  if (!isTursoConfigured()) return null;
  const client = await getTursoClient();
  if (!client) return null;

  const rawUrl = process.env.TURSO_DATABASE_URL || '';
  const dbName = rawUrl.replace(/^libsql:\/\//, '').split('.')[0] || 'turso-db';

  return {
    connected: true,
    engine: 'Turso Cloud (libSQL)',
    database: dbName,
    host: 'turso.tech',
    port: 443
  };
}

// -----------------------------------------------------------------------------
// USER PROFILE UPDATE & AUDIT LOGS
// -----------------------------------------------------------------------------
export async function updateTursoUserProfile({
  userId,
  name,
  birthdate,
  age,
  gender,
  address,
  passwordHash = null
}) {
  const turso = await getTursoClient();
  if (!turso) return null;

  const numericAge = age !== null && age !== '' && age !== undefined ? Number(age) : null;

  if (passwordHash) {
    await turso.execute({
      sql: `UPDATE users
            SET name = ?, birthdate = ?, age = ?, gender = ?, address = ?, password_hash = ?
            WHERE id = ?`,
      args: [
        String(name || '').trim(),
        birthdate || '',
        numericAge,
        gender || '',
        address || '',
        passwordHash,
        Number(userId)
      ]
    });
  } else {
    await turso.execute({
      sql: `UPDATE users
            SET name = ?, birthdate = ?, age = ?, gender = ?, address = ?
            WHERE id = ?`,
      args: [
        String(name || '').trim(),
        birthdate || '',
        numericAge,
        gender || '',
        address || '',
        Number(userId)
      ]
    });
  }

  return await findTursoUserById(userId);
}

export async function createTursoAuditLog({
  actorId = null,
  actorName = 'System',
  actorEmail = '',
  actorRole = 'system',
  action,
  category = 'system',
  target = '',
  details = '',
  ipAddress = ''
}) {
  const turso = await getTursoClient();
  if (!turso) return false;

  await turso.execute({
    sql: `INSERT INTO audit_logs (
      actor_id, actor_name, actor_email, actor_role, action, category, target, details, ip_address
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      actorId ? Number(actorId) : null,
      String(actorName || 'System'),
      String(actorEmail || ''),
      String(actorRole || 'system'),
      String(action || 'UNKNOWN_ACTION'),
      String(category || 'system'),
      String(target || ''),
      String(details || ''),
      String(ipAddress || '')
    ]
  });

  return true;
}

export async function getTursoAuditLogs({ limit = 200, category = 'all', search = '' } = {}) {
  const turso = await getTursoClient();
  if (!turso) return null;

  const conditions = [];
  const args = [];

  if (category && category !== 'all') {
    conditions.push('LOWER(category) = LOWER(?)');
    args.push(category);
  }

  if (search && search.trim()) {
    const q = `%${search.trim().toLowerCase()}%`;
    conditions.push(
      '(LOWER(actor_name) LIKE ? OR LOWER(actor_email) LIKE ? OR LOWER(action) LIKE ? OR LOWER(target) LIKE ? OR LOWER(details) LIKE ?)'
    );
    args.push(q, q, q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safeLimit = Math.min(Math.max(Number(limit) || 200, 1), 500);
  args.push(safeLimit);

  const res = await turso.execute({
    sql: `SELECT * FROM audit_logs ${whereClause} ORDER BY created_at DESC, id DESC LIMIT ?`,
    args
  });

  return res.rows || [];
}

