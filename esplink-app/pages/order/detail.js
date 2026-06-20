const api = require('../../utils/api')

Page({
  data: {
    orders: [],
    loading: true,
    error: '',
  },

  onLoad() {
    this.loadOrders()
  },

  async loadOrders() {
    try {
      const { list } = await api.listOrders()
      this.setData({ orders: list || [], loading: false, error: '' })
    } catch (e) {
      this.setData({ loading: false, error: e.message || '加载失败' })
    }
  },
})
