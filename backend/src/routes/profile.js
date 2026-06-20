const router = require('express').Router();
const wechatAuth = require('../middleware/wechatAuth');
const profileService = require('../services/profileService');

router.use(wechatAuth);

router.get('/me', async (req, res, next) => {
  try {
    res.json(await profileService.getMe(req.wechatUser.userId));
  } catch (err) {
    next(err);
  }
});

router.patch('/me', async (req, res, next) => {
  try {
    res.json(await profileService.updateMe(req.wechatUser.userId, req.body));
  } catch (err) {
    next(err);
  }
});

router.get('/addresses', async (req, res, next) => {
  try {
    res.json({ list: await profileService.listAddresses(req.wechatUser.userId) });
  } catch (err) {
    next(err);
  }
});

router.post('/addresses', async (req, res, next) => {
  try {
    res.status(201).json(await profileService.createAddress(req.wechatUser.userId, req.body));
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ detail: err.message });
    next(err);
  }
});

router.patch('/addresses/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ detail: 'invalid address id' });
    const result = await profileService.updateAddress(req.wechatUser.userId, id, req.body);
    if (!result) return res.status(404).json({ detail: 'address not found' });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
