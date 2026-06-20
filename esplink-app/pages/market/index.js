const api = require('../../utils/api')

Page({
  data: {
    cases: [],
    loading: true,
    error: '',
  },

  onLoad() {
    this.loadCases()
  },

  async loadCases() {
    const pendingBoardType = wx.getStorageSync('pendingMarketBoardType')
    const query = pendingBoardType ? `?board_type=${pendingBoardType}` : ''
    if (pendingBoardType) wx.removeStorageSync('pendingMarketBoardType')
    try {
      const { list } = await api.listCases(query)
      this.setData({ cases: list || [], loading: false, error: '' })
    } catch (e) {
      this.setData({ loading: false, error: e.message || '加载失败' })
    }
  },

  onOpenCase(e) {
    wx.navigateTo({ url: `/pages/market/detail?slug=${e.currentTarget.dataset.slug}` })
  },
})
