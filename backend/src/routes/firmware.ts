import express from 'express';
import adminAuth from '../middleware/adminAuth';
import { success, paginated, error } from '../utils/response';
import { createRelease, listReleases, setReleaseActive } from '../services/firmwareReleaseService';
import { previewOtaDecision } from '../services/otaCheckService';
import { saveFirmwareArtifact } from '../services/firmwareArtifactService';

const router = express.Router();

router.use(adminAuth);

router.post(
  '/artifacts',
  express.raw({
    type: ['application/octet-stream', 'application/x-binary', 'application/macbinary'],
    limit: process.env.FIRMWARE_UPLOAD_MAX_BYTES || '8mb',
  }),
  async (req, res, next) => {
    try {
      const artifact = await saveFirmwareArtifact({
        filename: req.headers['x-firmware-filename'],
        buffer: req.body,
      });
      res.status(201).json(success(artifact));
    } catch (err: any) {
      if (err.code === 40000) return res.status(400).json(error(err.code, err.message));
      next(err);
    }
  }
);

router.get('/releases', async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const pageSize = Math.max(1, Math.min(100, Number.parseInt(String(req.query.pageSize ?? '20'), 10) || 20));
    const { list, total } = await listReleases({
      boardType: typeof req.query.boardType === 'string' ? req.query.boardType : undefined,
      channel: typeof req.query.channel === 'string' ? req.query.channel : undefined,
      page,
      pageSize,
    });
    res.json(paginated(list, page, pageSize, total));
  } catch (err) {
    next(err);
  }
});

router.post('/releases', async (req, res, next) => {
  try {
    const { board_type, version, artifact_url, sha256 } = req.body || {};
    if (!board_type || !version || !artifact_url || !sha256) {
      return res.status(400).json(error(40000, 'board_type/version/artifact_url/sha256 are required'));
    }

    const release = await createRelease(req.body);
    res.status(201).json(success(release));
  } catch (err: any) {
    if (err.code === 40000) return res.status(400).json(error(err.code, err.message));
    if (err.code === 40900) return res.status(409).json(error(err.code, err.message));
    next(err);
  }
});

router.get('/ota-preview', async (req, res, next) => {
  try {
    const { board_type, firmware_version, channel } = req.query || {};
    if (!board_type || !firmware_version) {
      return res.status(400).json(error(40000, 'board_type and firmware_version are required'));
    }

    const preview = await previewOtaDecision({
      board_type: typeof board_type === 'string' ? board_type : undefined,
      firmware_version: typeof firmware_version === 'string' ? firmware_version : undefined,
      channel: typeof channel === 'string' ? channel : undefined,
    });
    res.json(success(preview));
  } catch (err) {
    next(err);
  }
});

router.patch('/releases/:id/active', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json(error(40000, 'invalid release id'));
    }

    if (typeof req.body?.is_active !== 'boolean') {
      return res.status(400).json(error(40000, 'is_active must be boolean'));
    }

    const release = await setReleaseActive(id, req.body.is_active);
    res.json(success(release));
  } catch (err) {
    next(err);
  }
});

export default router;
