const api = require('../../utils/api')

Page({
  data: {
    products: [],
    loading: true,
    error: '',
  },

  onLoad() {
    this.loadProducts()
  },

  async loadProducts() {
    const pendingBoardType = wx.getStorageSync('pendingMallBoardType')
    const query = pendingBoardType ? `?board_type=${pendingBoardType}` : ''
    if (pendingBoardType) wx.removeStorageSync('pendingMallBoardType')
    try {
      const { list } = await api.listProducts(query)
      this.setData({ products: list || [], loading: false, error: '' })
    } catch (e) {
      this.setData({ loading: false, error: e.message || '加载失败' })
    }
  },

  onOpenProduct(e) {
    wx.navigateTo({ url: `/pages/mall/detail?slug=${e.currentTarget.dataset.slug}` })
  },
})
