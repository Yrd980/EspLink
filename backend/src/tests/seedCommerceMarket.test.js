const {
  BOARD_PRODUCT_SEED,
  validateBoardType,
  validateFirmwareReleaseForBoard,
  validatePublishableCase,
} = require('../../scripts/seed-commerce-market');

describe('seed-commerce-market', () => {
  test('uses a canonical known board key for the first product seed', () => {
    expect(validateBoardType(BOARD_PRODUCT_SEED.board_type)).toBe('esplink-v1');
  });

  test('rejects unknown board keys and inactive firmware releases', () => {
    expect(() => validateBoardType('unknown-board')).toThrow('Unknown board_type');
    expect(() => validateFirmwareReleaseForBoard(null, 'esplink-v1')).toThrow('No active firmware');
    expect(() =>
      validateFirmwareReleaseForBoard({ id: 1, board_type: 'esplink-v1', is_active: false }, 'esplink-v1')
    ).toThrow('inactive');
  });

  test('rejects firmware releases for a different board', () => {
    expect(() =>
      validateFirmwareReleaseForBoard({ id: 2, board_type: 'esp32-c3', is_active: true }, 'esplink-v1')
    ).toThrow('not esplink-v1');
  });

  test('rejects active publish cases without compatibility or firmware links', () => {
    expect(() => validatePublishableCase({ is_active: true, board_types: [], firmware_links: [] }))
      .toThrow('board_types');
    expect(() => validatePublishableCase({ is_active: true, board_types: [{ board_type: 'esplink-v1' }], firmware_links: [] }))
      .toThrow('firmware_links');
    expect(() => validatePublishableCase({ is_active: true, board_types: [{ board_type: 'unknown' }], firmware_links: [{}] }))
      .toThrow('Unknown board_type');
    expect(() => validatePublishableCase({ is_active: false })).not.toThrow();
  });
});
