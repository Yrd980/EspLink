# Failed Case Deployments Keep Active Case

The backend only changes a device's Active Case after the device reports that the new Case Version was applied successfully. Failed, rejected, queued, applying, or timed-out deployment attempts are recorded in history but leave the previous Active Case unchanged, so device state does not move ahead of confirmed execution.
