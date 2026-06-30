import db, { initSchema, getDbPath } from './db.js';

initSchema();

const taskCount = db.prepare('SELECT COUNT(*) AS count FROM tasks').get().count;
console.log(`SQLite ready: ${getDbPath()}`);
console.log(`Tasks in database: ${taskCount}`);
