const express = require('express');
const request = require('supertest');

jest.mock('../services/mallService', () => ({
  listProducts: jest.fn(),
  getProductDetail: jest.fn(),
  createOrderIntent: jest.fn(),
  listOrders: jest.fn(),
  getOrder: jest.fn(),
}));

jest.mock('../middleware/wechatAuth', () => (req, _res, next) => {
  req.wechatUser = { userId: 42 };
  next();
});

const mallService = require('../services/mallService');
const mallRoutes = require('../routes/mall');

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/mall', mallRoutes);
  app.use((err, _req, res, _next) => {
    res.status(500).json({ detail: err.message });
  });
  return app;
}

describe('mall routes', () => {
  const app = makeApp();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('lists public products', async () => {
    mallService.listProducts.mockResolvedValue({ list: [{ slug: 'board' }], next_cursor: null });

    const res = await request(app).get('/api/mall/products').query({ limit: '10' });

    expect(res.status).toBe(200);
    expect(mallService.listProducts).toHaveBeenCalledWith(expect.objectContaining({ limit: '10' }));
    expect(res.body.list).toEqual([{ slug: 'board' }]);
  });

  test('returns product detail or 404', async () => {
    mallService.getProductDetail.mockResolvedValueOnce({ slug: 'board' });
    let res = await request(app).get('/api/mall/products/board');
    expect(res.status).toBe(200);
    expect(res.body.slug).toBe('board');

    mallService.getProductDetail.mockResolvedValueOnce(null);
    res = await request(app).get('/api/mall/products/missing');
    expect(res.status).toBe(404);
  });

  test('creates and reads current-user order intents', async () => {
    mallService.createOrderIntent.mockResolvedValue({ order_no: 'BO1', status: 'submitted' });
    mallService.listOrders.mockResolvedValue([{ order_no: 'BO1' }]);
    mallService.getOrder.mockResolvedValue({ order_no: 'BO1' });

    let res = await request(app).post('/api/mall/orders').send({ product_id: 1, user_id: 99, status: 'paid' });
    expect(res.status).toBe(201);
    expect(mallService.createOrderIntent).toHaveBeenCalledWith(42, { product_id: 1, user_id: 99, status: 'paid' });

    res = await request(app).get('/api/mall/orders');
    expect(res.body.list).toEqual([{ order_no: 'BO1' }]);
    expect(mallService.listOrders).toHaveBeenCalledWith(42);

    res = await request(app).get('/api/mall/orders/BO1');
    expect(res.body.order_no).toBe('BO1');
    expect(mallService.getOrder).toHaveBeenCalledWith(42, 'BO1');
  });
});
