const express = require('express');
const request = require('supertest');

jest.mock('../middleware/wechatAuth', () => (req, _res, next) => {
  req.wechatUser = { userId: 42 };
  next();
});

jest.mock('../services/profileService', () => ({
  getMe: jest.fn(),
  updateMe: jest.fn(),
  listAddresses: jest.fn(),
  createAddress: jest.fn(),
  updateAddress: jest.fn(),
}));

const profileService = require('../services/profileService');
const profileRoutes = require('../routes/profile');

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/profile', profileRoutes);
  app.use((err, _req, res, _next) => {
    res.status(500).json({ detail: err.message });
  });
  return app;
}

describe('profile routes', () => {
  const app = makeApp();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('reads and updates current user through auth identity', async () => {
    profileService.getMe.mockResolvedValue({ user: { id: 42 } });
    profileService.updateMe.mockResolvedValue({ id: 42, nickname: 'Maker' });

    let res = await request(app).get('/api/profile/me');
    expect(res.status).toBe(200);
    expect(profileService.getMe).toHaveBeenCalledWith(42);

    res = await request(app).patch('/api/profile/me').send({ nickname: 'Maker', user_id: 1 });
    expect(res.status).toBe(200);
    expect(profileService.updateMe).toHaveBeenCalledWith(42, { nickname: 'Maker', user_id: 1 });
  });

  test('creates and updates only current-user addresses', async () => {
    profileService.listAddresses.mockResolvedValue([{ id: 1 }]);
    profileService.createAddress.mockResolvedValue({ id: 2 });
    profileService.updateAddress.mockResolvedValue({ id: 2, name: 'Ada' });

    let res = await request(app).get('/api/profile/addresses');
    expect(res.body.list).toEqual([{ id: 1 }]);

    res = await request(app).post('/api/profile/addresses').send({ name: 'Ada', user_id: 99 });
    expect(res.status).toBe(201);
    expect(profileService.createAddress).toHaveBeenCalledWith(42, { name: 'Ada', user_id: 99 });

    res = await request(app).patch('/api/profile/addresses/2').send({ name: 'Ada' });
    expect(res.status).toBe(200);
    expect(profileService.updateAddress).toHaveBeenCalledWith(42, 2, { name: 'Ada' });
  });

  test('returns 404 for another user address', async () => {
    profileService.updateAddress.mockResolvedValue(null);
    const res = await request(app).patch('/api/profile/addresses/99').send({ name: 'Bad' });
    expect(res.status).toBe(404);
  });
});
