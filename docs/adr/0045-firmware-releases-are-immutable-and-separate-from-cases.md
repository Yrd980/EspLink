# Firmware Releases Are Immutable and Separate from Cases

OTA uses immutable `Firmware Release`s managed separately from Case Versions. Once published, a Firmware Release's binary, version, checksum, target board, and release channel cannot be modified in place; changes require a new Firmware Release.

Cases may declare minimum and recommended firmware versions as compatibility guidance, but Case Deployment does not bind to a concrete OTA package or silently trigger firmware upgrades. OTA remains an explicit flow authorized by `ota:manage` for operators and by Device Credential for device task retrieval.
