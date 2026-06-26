import { createOpenApiDocument } from './openapi';

const document = createOpenApiDocument();

if (document.openapi !== '3.1.0') {
  throw new Error('OpenAPI document must be 3.1.0');
}

console.log('OpenAPI contract generated');

