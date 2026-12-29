import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { env } from './server/config/env.js';
import { errorHandler } from './server/middleware/errorHandler.js';
import { aiRouter } from './server/routes/aiRoutes.js';
import { adminConnectionRouter } from './server/routes/adminConnectionRoutes.js';
import { campusInfoRouter } from './server/routes/campusInfoRoutes.js';
import { dashboardRouter } from './server/routes/dashboardRoutes.js';
import { mongoRouter } from './server/routes/mongoRoutes.js';
import { connectToMongoDatabase, isMongoUriConfigured, sanitizeMongoError } from './server/db/mongoClient.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '25mb' }));
  app.use('/api', mongoRouter);
  app.use('/api', aiRouter);
  app.use('/api', adminConnectionRouter);
  app.use('/api', campusInfoRouter);
  app.use('/api', dashboardRouter);
  app.use(errorHandler);

  if (env.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production build not found. Run npm run build first.');
      }
    });
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`CampusGenie server running on http://0.0.0.0:${env.port}`);
    if (isMongoUriConfigured(env.mongodbUri)) {
      connectToMongoDatabase()
        .then(({ databaseName }) => {
          console.log(`MongoDB Connected (database: ${databaseName})`);
        })
        .catch((err) => {
          console.warn('MongoDB startup connection warning:', sanitizeMongoError(err, env.mongodbUri));
        });
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start CampusGenie server:', err);
  process.exit(1);
});
