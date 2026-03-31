import { getPlatformDB, closePlatformDB } from '../lib/database/platform-db';

async function initDB() {
  try {
    console.log('Initializing database...');
    const db = await getPlatformDB();
    console.log('Database initialized successfully!');
    console.log('Default admin user created (username: admin, password: admin123)');
    closePlatformDB();
    process.exit(0);
  } catch (error) {
    console.error('Database initialization failed:', error);
    process.exit(1);
  }
}

initDB();