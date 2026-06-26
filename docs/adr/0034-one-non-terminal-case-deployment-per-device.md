# One Non-Terminal Case Deployment Per Device

Each device may have at most one non-terminal Case Deployment Attempt at a time. New deployment requests return `409` while an existing attempt is queued, sent, downloading, or applying, preventing concurrent deployments from racing to replace the same Active Case.
