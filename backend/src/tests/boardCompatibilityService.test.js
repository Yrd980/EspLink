const {
  deviceSupportsCase,
  firmwareLinkMatches,
  isKnownBoardType,
  normalizeBoardType,
  sameBoardType,
  supportsBoardType,
} = require('../services/boardCompatibilityService');

describe('boardCompatibilityService', () => {
  test('normalizes known board aliases and rejects unknown boards', () => {
    expect(normalizeBoardType(' EspLink_V1 ')).toBe('esplink-v1');
    expect(isKnownBoardType('esplink v1')).toBe(true);
    expect(normalizeBoardType('esp32-s3-box')).toBe('');
    expect(isKnownBoardType(null)).toBe(false);
  });

  test('checks product, case, and device board compatibility without JSON scans', () => {
    const appCase = {
      board_types: [{ board_type: 'esplink-v1' }, { board_type: 'unknown-board' }],
    };

    expect(supportsBoardType(appCase, 'esplink_v1')).toBe(true);
    expect(deviceSupportsCase({ board_type: 'ESPLINK V1' }, appCase)).toBe(true);
    expect(supportsBoardType(appCase, 'esp32-c3')).toBe(false);
    expect(deviceSupportsCase({ board_type: null }, appCase)).toBe(false);
  });

  test('matches firmware links by canonical board type and channel', () => {
    const link = { board_type: 'esplink-v1', channel: 'stable' };

    expect(firmwareLinkMatches(link, 'esplink v1')).toBe(true);
    expect(firmwareLinkMatches(link, 'esplink-v1', 'beta')).toBe(false);
    expect(sameBoardType('esplink-v1', 'unknown')).toBe(false);
  });
});
