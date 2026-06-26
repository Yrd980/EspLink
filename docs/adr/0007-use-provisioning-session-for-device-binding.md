# Use Provisioning Sessions for Device Binding

Device binding will use a mobile-created provisioning session identifier delivered through BluFi and reported by the device when it comes online, instead of matching newly online devices by MAC suffix. This requires a small firmware protocol change, but it removes ambiguous MAC suffix lookup and makes binding deterministic when multiple devices are being provisioned nearby.
