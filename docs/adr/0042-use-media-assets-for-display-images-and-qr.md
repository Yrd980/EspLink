# Use Media Assets for Display Images and QR

Case images, Mall Recommendation images, and `contact_qr` images are modeled as backend-managed `Media Asset`s. They may share the same `ArtifactStorage` infrastructure as Case Artifacts, but they remain separate domain concepts because Media Assets are display content and Case Artifacts are deployable device content.

This allows the backend to add CDN routing, image processing, review workflows, or signed media URLs later without changing mobile business models or exposing storage-provider paths.
