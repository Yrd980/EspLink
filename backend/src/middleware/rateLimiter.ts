import type { NextFunction, Request, Response } from 'express';
import { consume } from '../services/rateLimiter';

export default function rateLimiter(limit = 60, windowSec = 60) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const identifier = req.apiKey?.id || req.ip;
    const allowed = await consume(identifier, { limit, windowSeconds: windowSec });
    if (!allowed) {
      return res.status(429).json({ code: 42900, message: '请求过于频繁' });
    }
    next();
  };
}
