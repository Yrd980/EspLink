const api = require('../../utils/api')

Page({
  data: {
    name: '',
    phone: '',
    detail: '',
    saving: false,
  },

  onInput(e) {
    this.setData({ [e.currentTarget.dataset.field]: e.detail.value })
  },

  async onSave() {
    const { name, phone, detail } = this.data
    if (!name || !phone || !detail) {
      wx.showToast({ title: '请填写姓名、电话和地址', icon: 'none' })
      return
    }
    this.setData({ saving: true })
    try {
      await api.createAddress({ name, phone, detail, is_default: true })
      wx.navigateBack()
    } catch (e) {
      wx.showToast({ title: e.message || '保存失败', icon: 'none' })
      this.setData({ saving: false })
    }
  },
})
