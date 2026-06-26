# Case Deployments Are Not User-Cancelable

The first release will not support user cancellation for Case Deployments. Once a deployment is queued, sent, downloading, or applying, the app does not expose cancel; stalled deployments may time out to `failed`, failed deployments can be retried explicitly, and successful deployments can be replaced by deploying another Case Version.
