const BASE_URL = 'https://esplink-backend-273004-6-1320622889.sh.run.tcloudbase.com'

function request(method, path, data, needAuth = true) {
  return new Promise((resolve, reject) => {
    const app = getApp()
    const header = { 'Content-Type': 'application/json' }
    if (needAuth && app.globalData.userToken) {
      header['Authorization'] = `Bearer ${app.globalData.userToken}`
    }
    wx.request({
      url: BASE_URL + path,
      method,
      data,
      header,
      success: ({ statusCode, data: res }) => {
        if (statusCode >= 200 && statusCode < 300) {
          resolve(res)
        } else {
          reject(new Error((res && res.detail) || `HTTP ${statusCode}`))
        }
      },
      fail: (err) => {
        console.error('[api] request failed', method, path, err)
        reject(new Error(`网络请求失败：${err.errMsg || '网络错误'}`))
      },
    })
  })
}

module.exports = {
  // 微信登录
  login: (code) =>
    request('POST', '/api/auth/wechat', { code }, false),

  // 设备列表
  getDeviceList: () =>
    request('GET', '/api/device/list'),

  // 配网后按 MAC 后缀查找刚上线的设备
  lookupDevice: (macSuffix) =>
    request('GET', `/api/device/lookup?mac_suffix=${macSuffix}`),

  // 绑定设备到当前账号
  bindDevice: (mac) =>
    request('POST', '/api/device/bind', { mac }),

  // 向设备下发指令
  sendCommand: (deviceId, payload) =>
    request('POST', `/api/device/${deviceId}/command`, { payload }),

  // 应用市场：公共浏览不等待登录
  listCases: (query = '') =>
    request('GET', `/api/market/cases${query}`, null, false),

  getCaseDetail: (slug) =>
    request('GET', `/api/market/cases/${slug}`),

  installCase: (caseId, deviceId) =>
    request('POST', '/api/market/install', { case_id: caseId, device_id: deviceId }),

  listInstallRequests: () =>
    request('GET', '/api/market/install-requests'),

  // 板子商城：公共浏览不等待登录
  listProducts: (query = '') =>
    request('GET', `/api/mall/products${query}`, null, false),

  getProductDetail: (slug) =>
    request('GET', `/api/mall/products/${slug}`, null, false),

  createOrder: ({ productId, addressId, quantity = 1, remark = '' }) =>
    request('POST', '/api/mall/orders', {
      product_id: productId,
      address_id: addressId,
      quantity,
      remark,
    }),

  listOrders: () =>
    request('GET', '/api/mall/orders'),

  getOrder: (orderNo) =>
    request('GET', `/api/mall/orders/${orderNo}`),

  // 个人资料和地址
  getProfile: () =>
    request('GET', '/api/profile/me'),

  updateProfile: (profile) =>
    request('PATCH', '/api/profile/me', profile),

  listAddresses: () =>
    request('GET', '/api/profile/addresses'),

  createAddress: (address) =>
    request('POST', '/api/profile/addresses', address),

  updateAddress: (id, address) =>
    request('PATCH', `/api/profile/addresses/${id}`, address),
}
