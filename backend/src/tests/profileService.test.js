const { addressData, profilePatch } = require('../services/profileService');

describe('profileService', () => {
  test('only allows nickname profile updates', () => {
    expect(profilePatch({ nickname: ' Maker ', openid: 'bad', user_id: 99 })).toEqual({
      nickname: 'Maker',
    });
  });

  test('only allows address fields and drops owner-supplied identity', () => {
    expect(addressData({
      name: 'Ada',
      phone: '123',
      detail: 'Road 1',
      is_default: true,
      openid: 'bad',
      wechat_user_id: 99,
      user_id: 99,
    })).toEqual({
      name: 'Ada',
      phone: '123',
      detail: 'Road 1',
      is_default: true,
    });
  });
});
