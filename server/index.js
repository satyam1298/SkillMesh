import 'dotenv/config';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/infrapulse';

async function start() {
  await connectDB(MONGODB_URI);
  console.log('Connected to MongoDB');
  const app = createApp();
  app.listen(PORT, () => console.log(`InfraPulse API listening on http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  if (err.message.includes('ECONNREFUSED') && MONGODB_URI.includes('127.0.0.1:27017')) {
    console.error('\nLocal MongoDB is not running on 127.0.0.1:27017.');
    console.error('Use one of these options:');
    console.error('  1. Run with in-memory MongoDB:  npm run dev:server:memory');
    console.error('  2. Copy server/.env.example to server/.env and set your MongoDB Atlas MONGODB_URI.');
  }
  process.exit(1);
});
