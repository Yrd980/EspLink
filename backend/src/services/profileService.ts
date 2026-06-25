import { and, desc, eq } from 'drizzle-orm';
import { db } from '../config/database';
import { boardOrders, devices, userAddresses, wechatUsers } from '../db/schema';

const ADDRESS_FIELDS = ['name', 'phone', 'province', 'city', 'district', 'detail', 'is_default'] as const;

function profilePatch(input: Record<string, unknown> = {}) {
  return {
    ...(typeof input.nickname === 'string' && { nickname: input.nickname.trim() || null }),
  };
}

function addressData(input: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = {};
  for (const field of ADDRESS_FIELDS) {
    if (input[field] !== undefined) data[field] = input[field];
  }
  return data;
}

function addressResponse(row: any) {
  if (!row) return row;
  return {
    id: row.id,
    wechat_user_id: row.wechatUserId,
    name: row.name,
    phone: row.phone,
    province: row.province,
    city: row.city,
    district: row.district,
    detail: row.detail,
    is_default: row.isDefault,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

function requireAddressFields(data: Record<string, unknown>) {
  for (const field of ['name', 'phone', 'detail']) {
    if (!data[field]) {
      const error = new Error(`${field} is required`) as Error & { statusCode: number };
      error.statusCode = 400;
      throw error;
    }
  }
}

async function getMe(userId: number) {
  const [user, defaultAddress, deviceCountRows, orderCountRows] = await Promise.all([
    db
      .select({
        id: wechatUsers.id,
        nickname: wechatUsers.nickname,
        created_at: wechatUsers.createdAt,
      })
      .from(wechatUsers)
      .where(eq(wechatUsers.id, userId))
      .limit(1)
      .then((rows) => rows[0] || null),
    db
      .select()
      .from(userAddresses)
      .where(and(eq(userAddresses.wechatUserId, userId), eq(userAddresses.isDefault, true)))
      .limit(1)
      .then((rows) => addressResponse(rows[0] || null)),
    db.select({ id: devices.macAddress }).from(devices).where(eq(devices.wechatUserId, userId)).then((rows) => rows.length),
    db.select({ id: boardOrders.id }).from(boardOrders).where(eq(boardOrders.wechatUserId, userId)).then((rows) => rows.length),
  ]);

  return {
    user,
    default_address: defaultAddress,
    device_count: deviceCountRows,
    order_count: orderCountRows,
  };
}

async function updateMe(userId: number, input: Record<string, unknown>) {
  const [row] = await db
    .update(wechatUsers)
    .set(profilePatch(input))
    .where(eq(wechatUsers.id, userId))
    .returning({
      id: wechatUsers.id,
      nickname: wechatUsers.nickname,
      created_at: wechatUsers.createdAt,
    });
  return row;
}

async function listAddresses(userId: number) {
  const rows = await db
    .select()
    .from(userAddresses)
    .where(eq(userAddresses.wechatUserId, userId))
    .orderBy(desc(userAddresses.isDefault), desc(userAddresses.id));
  return rows.map(addressResponse);
}

async function createAddress(userId: number, input: Record<string, unknown>) {
  const data = addressData(input);
  requireAddressFields(data);
  const [row] = await db.insert(userAddresses).values({ ...(data as any), wechatUserId: userId }).returning();
  return addressResponse(row);
}

async function updateAddress(userId: number, id: number, input: Record<string, unknown>) {
  const address = await db
    .select()
    .from(userAddresses)
    .where(and(eq(userAddresses.id, id), eq(userAddresses.wechatUserId, userId)))
    .limit(1)
    .then((rows) => rows[0] || null);
  if (!address) return null;

  const [row] = await db.update(userAddresses).set(addressData(input) as any).where(eq(userAddresses.id, id)).returning();
  return addressResponse(row);
}

export { profilePatch, addressData, getMe, updateMe, listAddresses, createAddress, updateAddress };
