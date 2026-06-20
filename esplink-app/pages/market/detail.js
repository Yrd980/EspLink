const api = require('../../utils/api')

Page({
  data: {
    slug: '',
    detail: null,
    selectedDeviceId: '',
    installStatus: '',
    loading: true,
    error: '',
  },

  onLoad(options) {
    this.setData({ slug: options.slug || '' })
    this.loadDetail(options.slug)
  },

  async loadDetail(slug) {
    try {
      const detail = await api.getCaseDetail(slug)
      const devices = detail.compatible_devices || []
      this.setData({
        detail,
        selectedDeviceId: devices[0] ? devices[0].id : '',
        loading: false,
        error: '',
      })
    } catch (e) {
      this.setData({ loading: false, error: e.message || '加载失败' })
    }
  },

  onSelectDevice(e) {
    this.setData({ selectedDeviceId: e.currentTarget.dataset.id })
  },

  async onInstall() {
    const { detail, selectedDeviceId } = this.data
    if (!detail || !selectedDeviceId) return

    try {
      const result = await api.installCase(detail.id, selectedDeviceId)
      this.setData({ installStatus: result.status || 'requested' })
    } catch (e) {
      this.setData({ installStatus: e.message || '安装请求失败' })
    }
  },

  onBindBoard() {
    wx.navigateTo({ url: '/pages/scan/scan' })
  },

  onBuyBoard() {
    const boards = this.data.detail ? this.data.detail.supported_board_types || [] : []
    wx.switchTab({ url: '/pages/mall/index' })
    if (boards[0]) wx.setStorageSync('pendingMallBoardType', boards[0])
  },
})
