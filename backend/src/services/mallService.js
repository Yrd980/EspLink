const prisma = require('../config/database');
const { normalizeBoardType } = require('./boardCompatibilityService');
const { caseCard, parsePage } = require('./marketService');

function productCard(row) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    board_type: row.board_type,
    summary: row.summary,
    cover_url: row.cover_url,
    price_cents: row.price_cents,
    price_label: row.price_label,
    stock_status: row.stock_status,
  };
}

async function listProducts(query = {}) {
  const { limit, cursor } = parsePage(query);
  const boardType = normalizeBoardType(query.board_type);
  const rows = await prisma.boardProduct.findMany({
    where: {
      is_active: true,
      ...(cursor && { id: { gt: cursor } }),
      ...(boardType && { board_type: boardType }),
    },
    orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
    take: limit + 1,
  });
  const pageRows = rows.slice(0, limit);
  return {
    list: pageRows.map(productCard),
    next_cursor: rows.length > limit ? pageRows[pageRows.length - 1].id : null,
  };
}

async function getProductDetail(slug) {
  const product = await prisma.boardProduct.findFirst({
    where: { slug, is_active: true },
  });
  if (!product) return null;

  const appCases = await prisma.appCase.findMany({
    where: {
      is_active: true,
      board_types: { some: { board_type: product.board_type } },
    },
    orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
    take: 12,
    include: { board_types: true },
  });

  return {
    ...productCard(product),
    description: product.description,
    supported_cases: appCases.map((row) => caseCard(row, row.board_types.map((item) => item.board_type))),
  };
}

function createOrderNo(now = new Date()) {
  return `BO${now.toISOString().replace(/\D/g, '').slice(0, 14)}${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

function normalizeQuantity(quantity) {
  const value = Number.parseInt(quantity, 10) || 1;
  return Math.max(1, Math.min(99, value));
}

async function createOrderIntent(userId, input = {}) {
  const productId = Number(input.product_id);
  if (!Number.isInteger(productId) || productId <= 0) {
    const error = new Error('invalid product_id');
    error.statusCode = 400;
    throw error;
  }

  const product = await prisma.boardProduct.findFirst({ where: { id: productId, is_active: true } });
  if (!product) {
    const error = new Error('product not found');
    error.statusCode = 404;
    throw error;
  }
  if (product.stock_status === 'out_of_stock') {
    const error = new Error('product out of stock');
    error.statusCode = 409;
    throw error;
  }

  const addressId = input.address_id == null ? null : Number(input.address_id);
  if (addressId) {
    const address = await prisma.userAddress.findFirst({ where: { id: addressId, wechat_user_id: userId } });
    if (!address) {
      const error = new Error('address not found');
      error.statusCode = 404;
      throw error;
    }
  }

  return prisma.boardOrder.create({
    data: {
      order_no: createOrderNo(),
      wechat_user_id: userId,
      product_id: product.id,
      address_id: addressId || null,
      quantity: normalizeQuantity(input.quantity),
      unit_price_cents: product.price_cents,
      price_label_snapshot: product.price_label,
      status: 'submitted',
      payment_status: 'unpaid',
      remark: typeof input.remark === 'string' ? input.remark.slice(0, 500) : null,
    },
    include: { product: true, address: true },
  });
}

async function listOrders(userId) {
  return prisma.boardOrder.findMany({
    where: { wechat_user_id: userId },
    orderBy: { created_at: 'desc' },
    include: { product: true },
  });
}

async function getOrder(userId, orderNo) {
  return prisma.boardOrder.findFirst({
    where: { wechat_user_id: userId, order_no: orderNo },
    include: { product: true, address: true },
  });
}

module.exports = {
  productCard,
  listProducts,
  getProductDetail,
  createOrderNo,
  normalizeQuantity,
  createOrderIntent,
  listOrders,
  getOrder,
};
