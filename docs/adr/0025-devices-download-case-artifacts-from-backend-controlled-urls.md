# Devices Download Case Artifacts from Backend-Controlled URLs

Case artifact binaries are not transferred through the mobile app. Admins register artifact metadata, the backend authorizes deployment and gives the device a backend-controlled download URL plus checksum, and the device verifies the artifact before applying it. This keeps content distribution auditable and prevents the mobile client from becoming the binary delivery path.
