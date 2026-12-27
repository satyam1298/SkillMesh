import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB } from '../config/db.js';
import { createApp } from '../app.js';
import { DEMO_ADMIN_EMAIL, DEMO_PASSWORD, DEMO_SRE_EMAIL, seedDatabase } from './seedData.js';

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  console.log('Starting in-memory MongoDB (first run downloads MongoDB binary if not cached)...');
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await connectDB(uri);
  await seedDatabase({ reset: true });

  const app = createApp();
  const server = app.listen(PORT, () => {
    console.log(`In-memory MongoDB running (${uri})`);
    console.log(`Admin: ${DEMO_ADMIN_EMAIL} / ${DEMO_PASSWORD}`);
    console.log(`SRE:   ${DEMO_SRE_EMAIL} / ${DEMO_PASSWORD}`);
    console.log(`InfraPulse API listening on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    server.close();
    await mongod.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
