const api = require('../../utils/api')

Page({
  data: {
    profile: null,
    loading: true,
    error: '',
  },

  onLoad() {
    getApp().ensureLogin().then(() => this.loadProfile()).catch((e) => {
      this.setData({ loading: false, error: e.message || '登录失败' })
    })
  },

  async loadProfile() {
    try {
      const profile = await api.getProfile()
      this.setData({ profile, loading: false, error: '' })
    } catch (e) {
      this.setData({ loading: false, error: e.message || '加载失败' })
    }
  },

  onEditAddress() {
    wx.navigateTo({ url: '/pages/address/edit' })
  },

  onOrders() {
    wx.navigateTo({ url: '/pages/order/detail' })
  },
})
