# Backend Owns Capability Registry

Devices report raw facts such as board type, firmware version, and supported features, while the backend owns the Capability Registry that turns those facts into command policies, capability summaries, and case compatibility results. The mobile app consumes backend summaries and decisions instead of parsing firmware-private fields, keeping firmware evolution out of app routing logic.
