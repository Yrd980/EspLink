import express from 'express';
import auth from './auth';
import health from './health';
import tenants from './tenants';
import keys from './keys';
import devices from './devices';
import usage from './usage';
import operation from './operation';
import llm from './llm';
import firmware from './firmware';

const router = express.Router();

router.use('/auth', auth);
router.use('/health', health);
router.use('/tenants', tenants);
router.use('/keys', keys);
router.use('/devices', devices);
router.use('/usage', usage);
router.use('/operation', operation);
router.use('/llm', llm);
router.use('/firmware', firmware);

export default router;
