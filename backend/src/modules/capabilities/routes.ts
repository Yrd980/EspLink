import { Hono } from 'hono';
import { DeviceCapabilityReportRequestSchema } from '../../contracts/http';
import type { AppVariables } from '../../lib/principals';
import { jsonValidator } from '../../lib/zod-validator';
import {
  getCapabilityRegistry,
  recordDeviceCapabilityReport,
} from './service';

export const publicCapabilityRoutes = new Hono().get('/registry', (c) =>
  c.json({
    capabilities: getCapabilityRegistry(),
  }),
);

export const deviceCapabilityRoutes = new Hono<{ Variables: AppVariables }>().post(
  '/report',
  jsonValidator(DeviceCapabilityReportRequestSchema),
  async (c) => {
    const principal = c.get('devicePrincipal')!;
    const input = c.req.valid('json');
    const result = await recordDeviceCapabilityReport(principal.deviceId, input);

    return c.json({
      report: {
        id: result.report.id,
        deviceId: result.report.deviceId,
        boardType: result.report.boardType,
        firmwareVersion: result.report.firmwareVersion,
        reportedAt: result.report.reportedAt.toISOString(),
      },
      capabilitySummary: result.capabilitySummary,
    });
  },
);
