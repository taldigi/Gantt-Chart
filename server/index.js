import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import db, { initSchema, rowToTask, getDbPath } from './db.js';

initSchema();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

function nowIso() {
  return new Date().toISOString();
}

function nextSortOrder(parentId) {
  const row = db.prepare(
    'SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM tasks WHERE parent_id IS ?'
  ).get(parentId ?? null);
  return row.next;
}

function getAllTasks() {
  return db
    .prepare('SELECT * FROM tasks ORDER BY parent_id IS NOT NULL, parent_id, sort_order, created_at')
    .all()
    .map(rowToTask);
}

function normalizeTaskPayload(body, existing = {}) {
  const type = body.type ?? existing.type ?? 'task';
  const isRoutine = type === 'routine';

  return {
    parentId: body.parentId === undefined ? existing.parentId ?? null : body.parentId || null,
    title: String(body.title ?? existing.title ?? '').trim(),
    type,
    startDate: isRoutine ? null : body.startDate ?? existing.startDate ?? null,
    endDate: isRoutine ? null : body.endDate ?? existing.endDate ?? null,
    progress: isRoutine ? 0 : Math.max(0, Math.min(100, Number(body.progress ?? existing.progress ?? 0))),
    color: body.color ?? existing.color ?? '#2563eb',
    notes: body.notes ?? existing.notes ?? ''
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, dbPath: getDbPath() });
});

app.get('/api/tasks', (_req, res) => {
  res.json({ tasks: getAllTasks() });
});

app.post('/api/tasks', (req, res) => {
  const task = normalizeTaskPayload(req.body);
  if (!task.title) {
    return res.status(400).json({ error: 'Title is required.' });
  }

  const id = crypto.randomUUID();
  const sortOrder = nextSortOrder(task.parentId);

  db.prepare(`
    INSERT INTO tasks (
      id, parent_id, title, type, start_date, end_date, progress, color, notes, sort_order, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    task.parentId,
    task.title,
    task.type,
    task.startDate,
    task.endDate,
    task.progress,
    task.color,
    task.notes,
    sortOrder,
    nowIso()
  );

  const saved = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  res.status(201).json({ task: rowToTask(saved) });
});

app.put('/api/tasks/:id', (req, res) => {
  const currentRow = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!currentRow) {
    return res.status(404).json({ error: 'Task not found.' });
  }

  const current = rowToTask(currentRow);
  const task = normalizeTaskPayload(req.body, current);

  if (!task.title) {
    return res.status(400).json({ error: 'Title is required.' });
  }

  db.prepare(`
    UPDATE tasks
    SET parent_id = ?, title = ?, type = ?, start_date = ?, end_date = ?, progress = ?, color = ?, notes = ?, updated_at = ?
    WHERE id = ?
  `).run(
    task.parentId,
    task.title,
    task.type,
    task.startDate,
    task.endDate,
    task.progress,
    task.color,
    task.notes,
    nowIso(),
    req.params.id
  );

  const saved = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  res.json({ task: rowToTask(saved) });
});

app.delete('/api/tasks/:id', (req, res) => {
  const exists = db.prepare('SELECT id FROM tasks WHERE id = ?').get(req.params.id);
  if (!exists) {
    return res.status(404).json({ error: 'Task not found.' });
  }

  db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.get('/api/export-json', (_req, res) => {
  const settings = db.prepare('SELECT key, value FROM settings').all();
  res.json({ exportedAt: new Date().toISOString(), settings, tasks: getAllTasks() });
});

app.post('/api/import-json', (req, res) => {
  const replace = Boolean(req.body.replace);
  const tasks = Array.isArray(req.body.tasks) ? req.body.tasks : [];

  const tx = db.transaction(() => {
    if (replace) {
      db.prepare('DELETE FROM tasks').run();
    }

    const insert = db.prepare(`
      INSERT OR REPLACE INTO tasks (
        id, parent_id, title, type, start_date, end_date, progress, color, notes, sort_order, updated_at
      ) VALUES (
        @id, @parentId, @title, @type, @startDate, @endDate, @progress, @color, @notes, @sortOrder, @updatedAt
      )
    `);

    tasks.forEach((raw, index) => {
      const task = normalizeTaskPayload(raw);
      if (!task.title) return;

      insert.run({
        id: raw.id || crypto.randomUUID(),
        parentId: task.parentId,
        title: task.title,
        type: task.type,
        startDate: task.startDate,
        endDate: task.endDate,
        progress: task.progress,
        color: task.color,
        notes: task.notes,
        sortOrder: Number(raw.sortOrder ?? index + 1),
        updatedAt: nowIso()
      });
    });
  });

  tx();
  res.json({ ok: true, tasks: getAllTasks() });
});

app.listen(port, () => {
  console.log(`API running at http://localhost:${port}`);
  console.log(`SQLite database: ${getDbPath()}`);
});
