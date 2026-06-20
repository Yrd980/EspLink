const {
  rejectClientControlledFields,
  routeDeviceIdToMac,
} = require('../services/caseInstallService');

describe('caseInstallService', () => {
  test('normalizes Mini Program route device ids to MAC addresses', () => {
    expect(routeDeviceIdToMac('AA-BB-CC-DD-EE-FF')).toBe('AA:BB:CC:DD:EE:FF');
  });

  test('rejects client-controlled firmware, owner, and command fields', () => {
    expect(() => rejectClientControlledFields({ artifact_url: 'https://bad' })).toThrow('server-controlled');
    expect(() => rejectClientControlledFields({ sha256: 'bad' })).toThrow('server-controlled');
    expect(() => rejectClientControlledFields({ firmware_version: '1.0.9' })).toThrow('server-controlled');
    expect(() => rejectClientControlledFields({ payload: { type: 'ota' } })).toThrow('server-controlled');
    expect(() => rejectClientControlledFields({ openid: 'bad' })).toThrow('server-controlled');
  });
});
