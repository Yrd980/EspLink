import express from 'express';
import * as mallService from '../services/mallService';
import wechatAuth from '../middleware/wechatAuth';

const router = express.Router();

router.get('/products', async (req, res, next) => {
  try {
    const result = await mallService.listProducts(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/products/:slug', async (req, res, next) => {
  try {
    const result = await mallService.getProductDetail(req.params.slug);
    if (!result) return res.status(404).json({ detail: 'product not found' });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/orders', wechatAuth, async (req, res, next) => {
  try {
    res.status(201).json(await mallService.createOrderIntent(req.wechatUser.userId, req.body));
  } catch (err: any) {
    if (err.statusCode) return res.status(err.statusCode).json({ detail: err.message });
    next(err);
  }
});

router.get('/orders', wechatAuth, async (req, res, next) => {
  try {
    res.json({ list: await mallService.listOrders(req.wechatUser.userId) });
  } catch (err) {
    next(err);
  }
});

router.get('/orders/:orderNo', wechatAuth, async (req, res, next) => {
  try {
    const result = await mallService.getOrder(req.wechatUser.userId, String(req.params.orderNo));
    if (!result) return res.status(404).json({ detail: 'order not found' });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
