# Use Backend-controlled Artifact Storage Abstraction

Case Artifact and media storage is owned by the backend through an `ArtifactStorage` boundary. Development can use local filesystem storage or local S3-compatible storage, while production should use S3-compatible object storage. The mobile app and Device contract only sees backend-controlled metadata and download URLs, not provider-specific bucket paths or object storage URLs.

This keeps Case Deployment stable if the storage provider changes, lets devices continue to verify checksum and size independently, and prevents mobile or firmware code from depending on deployment infrastructure details.
