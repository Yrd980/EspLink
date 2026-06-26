# Use Shared Publication Lifecycle

Case, Mall Recommendation, and Firmware Release use shared Publication Lifecycle semantics: `draft`, `published`, `disabled`, and `archived`. Public clients only see `published`; `disabled` is temporarily hidden and recoverable; `archived` is long-term hidden and should not normally return to public visibility without an explicit new version or copied record.

This creates consistent Admin behavior without forcing these domains into a shared table. Firmware rollback remains pointer-based: it changes a release channel's active release pointer to a previous `published` Firmware Release and does not mutate published release content.
