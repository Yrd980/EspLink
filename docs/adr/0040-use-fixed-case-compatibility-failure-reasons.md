# Use Fixed Case Compatibility Failure Reasons

Case Compatibility failures use a fixed `CaseCompatibilityFailureReason` enum rather than free-form messages. The first release supports `firmware_too_low`, `board_unsupported`, `capability_missing`, `case_inactive`, `case_version_unavailable`, `artifact_unavailable`, `device_not_owned`, and `device_capability_unknown`; human-readable messages are optional display or diagnostic data only.

This keeps backend decisions, mobile UI branches, and tests aligned while still allowing clearer text to change without breaking client behavior.
