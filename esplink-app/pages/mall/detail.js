const api = require('../../utils/api')

Page({
  data: {
    product: null,
    order: null,
    loading: true,
    error: '',
  },

  onLoad(options) {
    this.loadProduct(options.slug)
  },

  async loadProduct(slug) {
    try {
      const product = await api.getProductDetail(slug)
      this.setData({ product, loading: false, error: '' })
    } catch (e) {
      this.setData({ loading: false, error: e.message || '加载失败' })
    }
  },

  async onBuy() {
    const { product } = this.data
    if (!product || product.stock_status === 'out_of_stock') return

    try {
      await getApp().ensureLogin()
      const profile = await api.getProfile()
      const address = profile.default_address
      if (!address) {
        wx.showToast({ title: '请先在我的页面添加地址', icon: 'none' })
        return
      }
      const order = await api.createOrder({ productId: product.id, addressId: address.id, quantity: 1 })
      this.setData({ order })
    } catch (e) {
      wx.showToast({ title: e.message || '提交失败', icon: 'none' })
    }
  },

  onViewCases() {
    const boardType = this.data.product && this.data.product.board_type
    if (boardType) wx.setStorageSync('pendingMarketBoardType', boardType)
    wx.switchTab({ url: '/pages/market/index' })
  },

  onBindBoard() {
    wx.navigateTo({ url: '/pages/scan/scan' })
  },
})
