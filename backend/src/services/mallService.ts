import { and, asc, desc, eq, gt, inArray } from 'drizzle-orm';
import { db } from '../config/database';
import { appCases, appCaseBoardTypes, boardOrders, boardProducts, userAddresses } from '../db/schema';
import { caseCard, parsePage } from './marketService';

import boardCompatibilityService from './boardCompatibilityService';

type ProductRow = {
  id: number;
  slug: string;
  name: string;
  board_type: string;
  summary: string | null;
  description: string | null;
  cover_url: string | null;
  price_cents: number | null;
  price_label: string | null;
  stock_status: string;
  is_active: boolean;
};

function productCard(row: ProductRow) {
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

function orderResponse(order: any, product: any, address: any) {
  return {
    id: order.id,
    order_no: order.orderNo,
    wechat_user_id: order.wechatUserId,
    product_id: order.productId,
    address_id: order.addressId,
    quantity: order.quantity,
    unit_price_cents: order.unitPriceCents,
    price_label_snapshot: order.priceLabelSnapshot,
    currency: order.currency,
    status: order.status,
    payment_status: order.paymentStatus,
    pay_provider: order.payProvider,
    pay_trade_no: order.payTradeNo,
    remark: order.remark,
    created_at: order.createdAt,
    updated_at: order.updatedAt,
    product,
    address,
  };
}

async function listProducts(query: Record<string, unknown> = {}) {
  const { limit, cursor } = parsePage(query);
  const boardType = boardCompatibilityService.normalizeBoardType(query.board_type as string | undefined);
  const rows = await db
    .select({
      id: boardProducts.id,
      slug: boardProducts.slug,
      name: boardProducts.name,
      board_type: boardProducts.boardType,
      summary: boardProducts.summary,
      cover_url: boardProducts.coverUrl,
      price_cents: boardProducts.priceCents,
      price_label: boardProducts.priceLabel,
      stock_status: boardProducts.stockStatus,
      description: boardProducts.description,
      is_active: boardProducts.isActive,
    })
    .from(boardProducts)
    .where(
      and(
        eq(boardProducts.isActive, true),
        cursor ? gt(boardProducts.id, cursor) : undefined,
        boardType ? eq(boardProducts.boardType, boardType) : undefined
      )
    )
    .orderBy(asc(boardProducts.sortOrder), asc(boardProducts.id))
    .limit(limit + 1);

  const pageRows = rows.slice(0, limit);
  return {
    list: pageRows.map(productCard),
    next_cursor: rows.length > limit ? pageRows[pageRows.length - 1]?.id || null : null,
  };
}

async function getProductDetail(slug: string) {
  const [product] = await db
    .select({
      id: boardProducts.id,
      slug: boardProducts.slug,
      name: boardProducts.name,
      board_type: boardProducts.boardType,
      summary: boardProducts.summary,
      description: boardProducts.description,
      cover_url: boardProducts.coverUrl,
      price_cents: boardProducts.priceCents,
      price_label: boardProducts.priceLabel,
      stock_status: boardProducts.stockStatus,
      is_active: boardProducts.isActive,
    })
    .from(boardProducts)
    .where(and(eq(boardProducts.slug, slug), eq(boardProducts.isActive, true)))
    .limit(1);
  if (!product) return null;

  const appCasesRows = await db
    .select({
      id: appCases.id,
      slug: appCases.slug,
      name: appCases.name,
      summary: appCases.summary,
      cover_url: appCases.coverUrl,
      difficulty: appCases.difficulty,
      board_type: appCaseBoardTypes.boardType,
    })
    .from(appCases)
    .innerJoin(appCaseBoardTypes, eq(appCaseBoardTypes.appCaseId, appCases.id))
    .where(and(eq(appCases.isActive, true), eq(appCaseBoardTypes.boardType, product.board_type)))
    .orderBy(asc(appCases.sortOrder), asc(appCases.id))
    .limit(12);

  const supportedMap = new Map<number, string[]>();
  for (const row of appCasesRows) {
    const current = supportedMap.get(row.id) || [];
    current.push(row.board_type);
    supportedMap.set(row.id, current);
  }

  return {
    ...productCard(product),
    description: product.description,
    supported_cases: appCasesRows.map((row) => caseCard(row, supportedMap.get(row.id) || [])),
  };
}

function createOrderNo(now = new Date()) {
  return `BO${now.toISOString().replace(/\D/g, '').slice(0, 14)}${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

function normalizeQuantity(quantity: unknown) {
  const value = Number.parseInt(String(quantity), 10) || 1;
  return Math.max(1, Math.min(99, value));
}

async function createOrderIntent(userId: number, input: Record<string, unknown> = {}) {
  const productId = Number(input.product_id);
  if (!Number.isInteger(productId) || productId <= 0) {
    const error = new Error('invalid product_id') as Error & { statusCode: number };
    error.statusCode = 400;
    throw error;
  }

  const [product] = await db
    .select({
      id: boardProducts.id,
      slug: boardProducts.slug,
      name: boardProducts.name,
      board_type: boardProducts.boardType,
      summary: boardProducts.summary,
      description: boardProducts.description,
      cover_url: boardProducts.coverUrl,
      price_cents: boardProducts.priceCents,
      price_label: boardProducts.priceLabel,
      stock_status: boardProducts.stockStatus,
      is_active: boardProducts.isActive,
    })
    .from(boardProducts)
    .where(and(eq(boardProducts.id, productId), eq(boardProducts.isActive, true)))
    .limit(1);
  if (!product) {
    const error = new Error('product not found') as Error & { statusCode: number };
    error.statusCode = 404;
    throw error;
  }
  if (product.stock_status === 'out_of_stock') {
    const error = new Error('product out of stock') as Error & { statusCode: number };
    error.statusCode = 409;
    throw error;
  }

  const addressId = input.address_id == null ? null : Number(input.address_id);
  if (addressId) {
    const [address] = await db
      .select()
      .from(userAddresses)
      .where(and(eq(userAddresses.id, addressId), eq(userAddresses.wechatUserId, userId)))
      .limit(1);
    if (!address) {
      const error = new Error('address not found') as Error & { statusCode: number };
      error.statusCode = 404;
      throw error;
    }
  }

  const [order] = await db
    .insert(boardOrders)
    .values({
      orderNo: createOrderNo(),
      wechatUserId: userId,
      productId: product.id,
      addressId: addressId || null,
      quantity: normalizeQuantity(input.quantity),
      unitPriceCents: product.price_cents,
      priceLabelSnapshot: product.price_label,
      status: 'submitted',
      paymentStatus: 'unpaid',
      remark: typeof input.remark === 'string' ? input.remark.slice(0, 500) : null,
    })
    .returning();

  const [productRow, addressRow] = await Promise.all([
    db
      .select()
      .from(boardProducts)
      .where(eq(boardProducts.id, order.productId))
      .limit(1)
      .then((rows) => rows[0] || null),
    order.addressId
      ? db
          .select()
          .from(userAddresses)
          .where(eq(userAddresses.id, order.addressId))
          .limit(1)
          .then((rows) => rows[0] || null)
      : Promise.resolve(null),
  ]);

  const mappedProduct = productRow
    ? {
        id: productRow.id,
        slug: productRow.slug,
        name: productRow.name,
        board_type: productRow.boardType,
        summary: productRow.summary,
        description: productRow.description,
        cover_url: productRow.coverUrl,
        price_cents: productRow.priceCents,
        price_label: productRow.priceLabel,
        stock_status: productRow.stockStatus,
        is_active: productRow.isActive,
      }
    : null;
  const mappedAddress = addressRow
    ? {
        id: addressRow.id,
        wechat_user_id: addressRow.wechatUserId,
        name: addressRow.name,
        phone: addressRow.phone,
        province: addressRow.province,
        city: addressRow.city,
        district: addressRow.district,
        detail: addressRow.detail,
        is_default: addressRow.isDefault,
        created_at: addressRow.createdAt,
        updated_at: addressRow.updatedAt,
      }
    : null;

  return orderResponse(order, mappedProduct, mappedAddress);
}

async function listOrders(userId: number) {
  const rows = await db
    .select()
    .from(boardOrders)
    .where(eq(boardOrders.wechatUserId, userId))
    .orderBy(desc(boardOrders.createdAt));

  const productIds = [...new Set(rows.map((row) => row.productId))];
  const addressIds = [...new Set(rows.map((row) => row.addressId).filter((id): id is number => id != null))];

  const [products, addresses] = await Promise.all([
    productIds.length ? db.select().from(boardProducts).where(inArray(boardProducts.id, productIds)) : Promise.resolve([]),
    addressIds.length ? db.select().from(userAddresses).where(inArray(userAddresses.id, addressIds)) : Promise.resolve([]),
  ]);

  const productMap = new Map(products.map((item: any) => [item.id, item]));
  const addressMap = new Map(addresses.map((item: any) => [item.id, item]));

  return rows.map((row) =>
    orderResponse(
      row,
      productMap.get(row.productId)
        ? {
            id: productMap.get(row.productId).id,
            slug: productMap.get(row.productId).slug,
            name: productMap.get(row.productId).name,
            board_type: productMap.get(row.productId).boardType,
            summary: productMap.get(row.productId).summary,
            description: productMap.get(row.productId).description,
            cover_url: productMap.get(row.productId).coverUrl,
            price_cents: productMap.get(row.productId).priceCents,
            price_label: productMap.get(row.productId).priceLabel,
            stock_status: productMap.get(row.productId).stockStatus,
            is_active: productMap.get(row.productId).isActive,
          }
        : null,
      row.addressId && addressMap.get(row.addressId)
        ? {
            id: addressMap.get(row.addressId).id,
            wechat_user_id: addressMap.get(row.addressId).wechatUserId,
            name: addressMap.get(row.addressId).name,
            phone: addressMap.get(row.addressId).phone,
            province: addressMap.get(row.addressId).province,
            city: addressMap.get(row.addressId).city,
            district: addressMap.get(row.addressId).district,
            detail: addressMap.get(row.addressId).detail,
            is_default: addressMap.get(row.addressId).isDefault,
            created_at: addressMap.get(row.addressId).createdAt,
            updated_at: addressMap.get(row.addressId).updatedAt,
          }
        : null
    )
  );
}

async function getOrder(userId: number, orderNo: string) {
  const [row] = await db
    .select()
    .from(boardOrders)
    .where(and(eq(boardOrders.wechatUserId, userId), eq(boardOrders.orderNo, orderNo)))
    .limit(1);
  if (!row) return null;

  const [productRow, addressRow] = await Promise.all([
    db
      .select()
      .from(boardProducts)
      .where(eq(boardProducts.id, row.productId))
      .limit(1)
      .then((rows) => rows[0] || null),
    row.addressId
      ? db
          .select()
          .from(userAddresses)
          .where(eq(userAddresses.id, row.addressId))
          .limit(1)
          .then((rows) => rows[0] || null)
      : Promise.resolve(null),
  ]);

  const mappedProduct = productRow
    ? {
        id: productRow.id,
        slug: productRow.slug,
        name: productRow.name,
        board_type: productRow.boardType,
        summary: productRow.summary,
        description: productRow.description,
        cover_url: productRow.coverUrl,
        price_cents: productRow.priceCents,
        price_label: productRow.priceLabel,
        stock_status: productRow.stockStatus,
        is_active: productRow.isActive,
      }
    : null;
  const mappedAddress = addressRow
    ? {
        id: addressRow.id,
        wechat_user_id: addressRow.wechatUserId,
        name: addressRow.name,
        phone: addressRow.phone,
        province: addressRow.province,
        city: addressRow.city,
        district: addressRow.district,
        detail: addressRow.detail,
        is_default: addressRow.isDefault,
        created_at: addressRow.createdAt,
        updated_at: addressRow.updatedAt,
      }
    : null;

  return orderResponse(row, mappedProduct, mappedAddress);
}

export { productCard, listProducts, getProductDetail, createOrderNo, normalizeQuantity, createOrderIntent, listOrders, getOrder };
