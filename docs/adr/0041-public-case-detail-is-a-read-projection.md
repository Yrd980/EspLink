# Public Case Detail Is a Read Projection

Anonymous Published Case detail uses a backend-generated `Public Case Detail` projection instead of exposing the internal Case, Case Version, or Case Artifact entity shape. It can include display fields, current version text, and a backend-generated `compatibilitySummary`, but it must not expose artifact download URLs, checksums, storage keys, admin workflow fields, diagnostics, deployment statistics, or user-specific compatibility.

This keeps anonymous browsing extensible while preserving the deployment, storage, and admin boundaries needed for future changes.
