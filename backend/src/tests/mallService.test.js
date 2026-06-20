const { normalizeQuantity, productCard } = require('../services/mallService');

describe('mallService', () => {
  test('projects product cards without long content or private fields', () => {
    expect(productCard({
      id: 1,
      slug: 'board',
      name: 'Board',
      board_type: 'esplink-v1',
      summary: 'starter',
      description: 'long',
      cover_url: 'https://example.test/board.png',
      price_cents: 19900,
      price_label: '¥199',
      stock_status: 'in_stock',
      openid: 'must-not-leak',
    })).toEqual({
      id: 1,
      slug: 'board',
      name: 'Board',
      board_type: 'esplink-v1',
      summary: 'starter',
      cover_url: 'https://example.test/board.png',
      price_cents: 19900,
      price_label: '¥199',
      stock_status: 'in_stock',
    });
  });

  test('normalizes order quantity to first-slice bounds', () => {
    expect(normalizeQuantity(undefined)).toBe(1);
    expect(normalizeQuantity('3')).toBe(3);
    expect(normalizeQuantity('-2')).toBe(1);
    expect(normalizeQuantity('300')).toBe(99);
  });
});
