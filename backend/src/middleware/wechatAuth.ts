import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

export default function wechatAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') && authHeader.slice(7);

  if (!token) {
    return res.status(401).json({ code: 40100, message: '未登录或登录已过期' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'xiaozhi-secret') as { type?: string; userId?: number };
    if (payload.type !== 'wechat') {
      throw new Error('invalid wechat token');
    }
    req.wechatUser = payload;
    next();
  } catch {
    res.status(401).json({ code: 40101, message: '登录令牌无效' });
  }
}
