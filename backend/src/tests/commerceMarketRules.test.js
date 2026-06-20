jest.mock('../config/database', () => ({
  appCase: { findMany: jest.fn(), findFirst: jest.fn() },
  appInstallRequest: { create: jest.fn() },
  boardOrder: { create: jest.fn() },
  boardProduct: { findFirst: jest.fn() },
  device: { findMany: jest.fn(), findFirst: jest.fn() },
  userAddress: { findFirst: jest.fn() },
}));

const prisma = require('../config/database');
const { requestInstall } = require('../services/caseInstallService');
const { createOrderIntent } = require('../services/mallService');
const { listCases, releaseSummary } = require('../services/marketService');

describe('commerce and market product rules', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = 'test-secret';
  });

  test('order intent stores server-side submitted/unpaid snapshots', async () => {
    prisma.boardProduct.findFirst.mockResolvedValue({
      id: 7,
      is_active: true,
      stock_status: 'in_stock',
      price_cents: 19900,
      price_label: '¥199',
    });
    prisma.userAddress.findFirst.mockResolvedValue({ id: 3, wechat_user_id: 42 });
    prisma.boardOrder.create.mockResolvedValue({ order_no: 'BO1' });

    await createOrderIntent(42, {
      product_id: 7,
      address_id: 3,
      quantity: 2,
      status: 'paid',
      payment_status: 'paid',
      user_id: 99,
    });

    expect(prisma.boardOrder.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        wechat_user_id: 42,
        product_id: 7,
        address_id: 3,
        quantity: 2,
        unit_price_cents: 19900,
        price_label_snapshot: '¥199',
        status: 'submitted',
        payment_status: 'unpaid',
      }),
    }));
  });

  test('order intent rejects out-of-stock products and cross-user addresses', async () => {
    prisma.boardProduct.findFirst.mockResolvedValueOnce({ id: 1, stock_status: 'out_of_stock' });
    await expect(createOrderIntent(42, { product_id: 1 })).rejects.toThrow('product out of stock');

    prisma.boardProduct.findFirst.mockResolvedValueOnce({ id: 1, stock_status: 'in_stock' });
    prisma.userAddress.findFirst.mockResolvedValueOnce(null);
    await expect(createOrderIntent(42, { product_id: 1, address_id: 99 })).rejects.toThrow('address not found');
  });

  test('install rejects client-controlled firmware and returns stable inactive status', async () => {
    await expect(requestInstall(42, {
      case_id: 1,
      device_id: 'AA-BB-CC-DD-EE-FF',
      artifact_url: 'https://bad',
    })).rejects.toThrow('server-controlled');

    prisma.appCase.findFirst.mockResolvedValue({
      id: 1,
      is_active: true,
      board_types: [{ board_type: 'esplink-v1' }],
      firmware_links: [{ board_type: 'esplink-v1', channel: 'stable', firmware_release: { id: 3, is_active: false } }],
    });
    prisma.device.findFirst.mockResolvedValue({
      mac_address: 'AA:BB:CC:DD:EE:FF',
      wechat_user_id: 42,
      board_type: 'esplink-v1',
      is_online: true,
    });

    await expect(requestInstall(42, { case_id: 1, device_id: 'AA-BB-CC-DD-EE-FF' }))
      .resolves.toEqual({ status: 'release_inactive' });
    expect(prisma.appInstallRequest.create).not.toHaveBeenCalled();
  });

  test('install verifies device ownership and compatibility before creating request', async () => {
    prisma.appCase.findFirst.mockResolvedValue({
      id: 1,
      is_active: true,
      board_types: [{ board_type: 'esplink-v1' }],
      firmware_links: [],
    });
    prisma.device.findFirst.mockResolvedValueOnce(null);
    await expect(requestInstall(42, { case_id: 1, device_id: 'AA-BB-CC-DD-EE-FF' }))
      .rejects.toThrow('device not found');

    prisma.device.findFirst.mockResolvedValueOnce({ mac_address: 'AA:BB:CC:DD:EE:FF', board_type: 'unknown' });
    await expect(requestInstall(42, { case_id: 1, device_id: 'AA-BB-CC-DD-EE-FF' }))
      .resolves.toEqual({ status: 'not_compatible' });
  });

  test('public market browse falls back to anonymous on invalid optional token', async () => {
    prisma.appCase.findMany.mockResolvedValue([
      { id: 1, slug: 'hello', name: 'Hello', summary: 's', cover_url: null, difficulty: 'starter', board_types: [{ board_type: 'esplink-v1' }] },
    ]);

    const result = await listCases({ limit: '10' }, 'Bearer invalid-token');

    expect(prisma.device.findMany).not.toHaveBeenCalled();
    expect(result.list[0]).toEqual({
      id: 1,
      slug: 'hello',
      name: 'Hello',
      summary: 's',
      cover_url: null,
      difficulty: 'starter',
      supported_board_types: ['esplink-v1'],
    });
  });

  test('case release summaries do not duplicate artifact metadata', () => {
    expect(releaseSummary({
      firmware_release: {
        id: 3,
        board_type: 'esplink-v1',
        version: '1.0.6',
        channel: 'stable',
        is_active: true,
        artifact_url: 'hidden',
        sha256: 'hidden',
        size_bytes: 100,
      },
    })).toEqual({
      id: 3,
      board_type: 'esplink-v1',
      version: '1.0.6',
      channel: 'stable',
    });
  });
});
