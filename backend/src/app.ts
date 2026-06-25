import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import path from 'node:path';
import requestId from './middleware/requestId';
import errorHandler from './middleware/errorHandler';
import routes from './routes';
import eslinkRoutes from './routes/esplink';
import wsManager from './ws/deviceWsManager';
import { getUploadDir } from './services/firmwareArtifactService';
import { assertProductionTransportConfig } from './services/productionConfigValidation';
import heartbeatChecker from './jobs/heartbeatChecker';
import usageAggregator from './jobs/usageAggregator';
import cleanupOldUsageLogs from './jobs/cleanupOldUsageLogs';

const app = express();

app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : '*',
    credentials: true,
  })
);

app.use(morgan('[:date[iso]] :method :url :status :response-time ms'));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));
app.use(requestId);

app.use('/api/v1', routes);
app.use('/api', eslinkRoutes);
app.use('/firmware', express.static(getUploadDir()));

const frontendDist = path.join(__dirname, '../admin-frontend/dist');
app.use(express.static(frontendDist));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(frontendDist, 'index.html'));
});

app.use(errorHandler);

const PORT = Number.parseInt(process.env.PORT || '8088', 10);

if (require.main === module) {
  try {
    assertProductionTransportConfig();
  } catch (err) {
    console.error(`[Config] ${(err as Error).message}`);
    process.exit(1);
  }

  const server = http.createServer(app);
  wsManager.setup(server);

  server.listen(PORT, () => {
    console.log(`[Server] 小氧AI后台API 启动，端口 ${PORT}`);
    console.log(`[Server] 环境: ${process.env.NODE_ENV || 'development'}`);

    heartbeatChecker.start();
    usageAggregator.start();
    cleanupOldUsageLogs.start();
    console.log('[Jobs] 定时任务已启动');
  });
}

export default app;
