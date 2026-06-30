import db, { initSchema, getDbPath } from './db.js';
import crypto from 'node:crypto';

initSchema();

function id() {
  return crypto.randomUUID();
}

function insertTask(task) {
  db.prepare(`
    INSERT INTO tasks (
      id, parent_id, title, type, start_date, end_date, progress, color, notes, sort_order
    ) VALUES (
      @id, @parentId, @title, @type, @startDate, @endDate, @progress, @color, @notes, @sortOrder
    )
  `).run(task);
}

const existing = db.prepare('SELECT COUNT(*) AS count FROM tasks').get().count;
if (existing > 0) {
  console.log(`Database already has ${existing} tasks. Seed skipped.`);
  console.log(`SQLite: ${getDbPath()}`);
  process.exit(0);
}

const today = new Date();
const yyyy = today.getFullYear();
const mm = String(today.getMonth() + 1).padStart(2, '0');
const dd = String(today.getDate()).padStart(2, '0');
const start = `${yyyy}-${mm}-${dd}`;

const business = id();
const product = id();
const marketing = id();
const life = id();

const rows = [
  {
    id: business,
    parentId: null,
    title: 'Business setup',
    type: 'project',
    startDate: start,
    endDate: `${yyyy}-09-30`,
    progress: 15,
    color: '#16a34a',
    notes: 'Public example project. Replace with your own business tasks.',
    sortOrder: 1
  },
  {
    id: id(),
    parentId: business,
    title: 'Accounting and admin',
    type: 'task',
    startDate: start,
    endDate: `${yyyy}-07-15`,
    progress: 10,
    color: '#16a34a',
    notes: 'Collect receipts, check costs, and prepare basic monthly numbers.',
    sortOrder: 1
  },
  {
    id: product,
    parentId: null,
    title: 'Product development',
    type: 'project',
    startDate: start,
    endDate: `${yyyy}-10-31`,
    progress: 25,
    color: '#2563eb',
    notes: 'Build, test, improve, and publish features.',
    sortOrder: 2
  },
  {
    id: id(),
    parentId: product,
    title: 'Improve onboarding',
    type: 'task',
    startDate: `${yyyy}-07-01`,
    endDate: `${yyyy}-07-20`,
    progress: 20,
    color: '#2563eb',
    notes: 'Make first-use experience simple and clear.',
    sortOrder: 1
  },
  {
    id: id(),
    parentId: product,
    title: 'Fix important bugs',
    type: 'task',
    startDate: `${yyyy}-07-10`,
    endDate: `${yyyy}-08-05`,
    progress: 0,
    color: '#2563eb',
    notes: 'Prioritise bugs that block users.',
    sortOrder: 2
  },
  {
    id: marketing,
    parentId: null,
    title: 'Marketing',
    type: 'project',
    startDate: `${yyyy}-07-01`,
    endDate: `${yyyy}-10-01`,
    progress: 10,
    color: '#f59e0b',
    notes: 'Public example marketing plan.',
    sortOrder: 3
  },
  {
    id: id(),
    parentId: marketing,
    title: 'Short video campaign',
    type: 'task',
    startDate: `${yyyy}-07-05`,
    endDate: `${yyyy}-08-31`,
    progress: 0,
    color: '#f59e0b',
    notes: 'Plan, record, publish, and measure short videos.',
    sortOrder: 1
  },
  {
    id: life,
    parentId: null,
    title: 'Daily routine',
    type: 'routine',
    startDate: null,
    endDate: null,
    progress: 0,
    color: '#7c3aed',
    notes: 'A routine has no deadline and no progress percentage.',
    sortOrder: 4
  },
  {
    id: id(),
    parentId: life,
    title: 'Care / maintenance task',
    type: 'routine',
    startDate: null,
    endDate: null,
    progress: 0,
    color: '#7c3aed',
    notes: 'Use routines for things that do not have a finish date.',
    sortOrder: 1
  }
];

const tx = db.transaction(() => rows.forEach(insertTask));
tx();

console.log(`Example data seeded into: ${getDbPath()}`);
