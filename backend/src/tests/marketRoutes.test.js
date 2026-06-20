const express = require('express');
const request = require('supertest');

jest.mock('../services/marketService', () => ({
  listCases: jest.fn(),
  getCaseDetail: jest.fn(),
}));

jest.mock('../services/caseInstallService', () => ({
  requestInstall: jest.fn(),
  listInstallRequests: jest.fn(),
}));

jest.mock('../middleware/wechatAuth', () => (req, _res, next) => {
  req.wechatUser = { userId: 42 };
  next();
});

const marketService = require('../services/marketService');
const caseInstallService = require('../services/caseInstallService');
const marketRoutes = require('../routes/market');

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/market', marketRoutes);
  app.use((err, _req, res, _next) => {
    res.status(500).json({ detail: err.message });
  });
  return app;
}

describe('market routes', () => {
  const app = makeApp();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('lists public cases with query and optional auth header', async () => {
    marketService.listCases.mockResolvedValue({ list: [{ slug: 'hello' }], next_cursor: null });

    const res = await request(app)
      .get('/api/market/cases')
      .set('Authorization', 'Bearer bad-token')
      .query({ board_type: 'esplink-v1', limit: '5' });

    expect(res.status).toBe(200);
    expect(marketService.listCases).toHaveBeenCalledWith(
      expect.objectContaining({ board_type: 'esplink-v1', limit: '5' }),
      'Bearer bad-token'
    );
    expect(res.body.list).toEqual([{ slug: 'hello' }]);
  });

  test('returns case detail or 404', async () => {
    marketService.getCaseDetail.mockResolvedValueOnce({ slug: 'hello' });
    let res = await request(app).get('/api/market/cases/hello');
    expect(res.status).toBe(200);
    expect(res.body.slug).toBe('hello');

    marketService.getCaseDetail.mockResolvedValueOnce(null);
    res = await request(app).get('/api/market/cases/missing');
    expect(res.status).toBe(404);
  });

  test('creates and lists current-user install requests', async () => {
    caseInstallService.requestInstall.mockResolvedValue({ status: 'requested', request_id: 1 });
    caseInstallService.listInstallRequests.mockResolvedValue([{ id: 1, status: 'requested' }]);

    let res = await request(app)
      .post('/api/market/install')
      .send({ case_id: 1, device_id: 'AA-BB-CC-DD-EE-FF', artifact_url: 'bad' });

    expect(res.status).toBe(201);
    expect(caseInstallService.requestInstall).toHaveBeenCalledWith(42, {
      case_id: 1,
      device_id: 'AA-BB-CC-DD-EE-FF',
      artifact_url: 'bad',
    });

    res = await request(app).get('/api/market/install-requests');
    expect(res.body.list).toEqual([{ id: 1, status: 'requested' }]);
    expect(caseInstallService.listInstallRequests).toHaveBeenCalledWith(42);
  });
});
