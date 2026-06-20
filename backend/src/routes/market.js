const router = require('express').Router();
const marketService = require('../services/marketService');
const caseInstallService = require('../services/caseInstallService');
const wechatAuth = require('../middleware/wechatAuth');

router.get('/cases', async (req, res, next) => {
  try {
    const result = await marketService.listCases(req.query, req.headers.authorization);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/cases/:slug', async (req, res, next) => {
  try {
    const result = await marketService.getCaseDetail(req.params.slug, req.headers.authorization);
    if (!result) return res.status(404).json({ detail: 'case not found' });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/install', wechatAuth, async (req, res, next) => {
  try {
    res.status(201).json(await caseInstallService.requestInstall(req.wechatUser.userId, req.body));
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ detail: err.message });
    next(err);
  }
});

router.get('/install-requests', wechatAuth, async (req, res, next) => {
  try {
    res.json({ list: await caseInstallService.listInstallRequests(req.wechatUser.userId) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
