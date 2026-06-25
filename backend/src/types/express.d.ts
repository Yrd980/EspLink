import 'express-serve-static-core';

declare module 'express-serve-static-core' {
  interface Request {
    requestId?: string;
    apiKey?: any;
    admin?: any;
    wechatUser?: any;
  }
}
