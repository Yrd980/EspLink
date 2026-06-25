import type { Request, Response, NextFunction } from 'express';
import { generateRequestId } from '../utils/uuid';

export default function requestId(req: Request, res: Response, next: NextFunction) {
  req.requestId = generateRequestId();
  res.setHeader('X-Request-ID', req.requestId);

  const originalJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      return originalJson({ ...(body as Record<string, unknown>), requestId: req.requestId });
    }
    return originalJson(body);
  }) as Response['json'];

  next();
}
