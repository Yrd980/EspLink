import type { NextFunction, Request, Response } from 'express';

type DatabaseError = Error & {
  code?: string;
  statusCode?: number;
};

function resolveErrorResponse(err: DatabaseError) {
  switch (err.code) {
    case '23505':
      return { status: 409, code: 40900, message: '数据已存在，请勿重复创建' };
    case '23503':
      return { status: 400, code: 40000, message: '关联数据不存在或无法修改' };
    case '23502':
      return { status: 400, code: 40000, message: '必填字段缺失' };
    default:
      return {
        status: err.statusCode || 500,
        code: err.statusCode || 50000,
        message: process.env.NODE_ENV === 'production' ? '服务器内部错误' : err.message,
      };
  }
}

export default function errorHandler(err: DatabaseError, req: Request, res: Response, _next: NextFunction) {
  const requestId = (req as Request & { requestId?: string }).requestId;
  console.error(`[${requestId || 'unknown'}]`, err.message, err.stack);

  const response = resolveErrorResponse(err);
  res.status(response.status).json({
    code: response.code,
    message: response.message,
  });
}
