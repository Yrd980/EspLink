# Commands Are Online-Only, Deployments Can Queue

Device commands are immediate control requests and will fail when the target device is offline. Case deployments may be queued while a device is offline because they are long-running backend-orchestrated operations that can safely wait for the device to reconnect.
