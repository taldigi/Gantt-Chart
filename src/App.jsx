import { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import { addDays, diffDays, formatShortDate, getTimelineRange, toDate, toInputDate } from './dateUtils.js';

const DEFAULT_FORM = {
  id: null,
  parentId: null,
  title: '',
  type: 'task',
  startDate: '',
  endDate: '',
  progress: 0,
  color: '#2563eb',
  notes: ''
};

function buildTree(tasks) {
  const byId = new Map();
  const roots = [];

  tasks.forEach((task) => {
    byId.set(task.id, { ...task, children: [] });
  });

  byId.forEach((task) => {
    if (task.parentId && byId.has(task.parentId)) {
      byId.get(task.parentId).children.push(task);
    } else {
      roots.push(task);
    }
  });

  const sortNode = (node) => {
    node.children.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    node.children.forEach(sortNode);
  };

  roots.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  roots.forEach(sortNode);
  return roots;
}

function flattenVisible(nodes, expanded, searchTerm, level = 0) {
  const rows = [];
  const term = searchTerm.trim().toLowerCase();

  for (const node of nodes) {
    const matches = !term || node.title.toLowerCase().includes(term) || node.notes.toLowerCase().includes(term);
    const children = flattenVisible(node.children, expanded, searchTerm, level + 1);

    if (matches || children.length > 0) {
      rows.push({ ...node, level });
      if (expanded[node.id] || term) rows.push(...children);
    }
  }

  return rows;
}

function countChildren(task) {
  if (!task.children) return 0;
  return task.children.length;
}

function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function Info({ text }) {
  if (!text) return null;
  return (
    <span className="info" tabIndex="0" aria-label={text}>
      i
      <span className="tooltip">{text}</span>
    </span>
  );
}

function TaskForm({ form, setForm, tasks, onSubmit, onCancel }) {
  const isRoutine = form.type === 'routine';

  return (
    <div className="modal-backdrop" onMouseDown={onCancel}>
      <form className="modal" onSubmit={onSubmit} onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <p className="eyebrow">Task editor</p>
            <h2>{form.id ? 'Edit item' : 'Create item'}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onCancel}>×</button>
        </div>

        <label>
          Title
          <input
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            placeholder="Example: Build marketing plan"
            autoFocus
            required
          />
        </label>

        <div className="form-grid">
          <label>
            Type
            <select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>
              <option value="project">Project</option>
              <option value="task">Task</option>
              <option value="milestone">Milestone</option>
              <option value="routine">Routine / no end date</option>
            </select>
          </label>

          <label>
            Parent
            <select value={form.parentId || ''} onChange={(event) => setForm({ ...form, parentId: event.target.value || null })}>
              <option value="">No parent - root item</option>
              {tasks
                .filter((task) => task.id !== form.id)
                .map((task) => (
                  <option key={task.id} value={task.id}>{task.title}</option>
                ))}
            </select>
          </label>
        </div>

        {!isRoutine && (
          <div className="form-grid three">
            <label>
              Start
              <input type="date" value={form.startDate || ''} onChange={(event) => setForm({ ...form, startDate: event.target.value })} />
            </label>
            <label>
              End
              <input type="date" value={form.endDate || ''} onChange={(event) => setForm({ ...form, endDate: event.target.value })} />
            </label>
            <label>
              Progress: {form.progress}%
              <input
                type="range"
                min="0"
                max="100"
                value={form.progress}
                onChange={(event) => setForm({ ...form, progress: Number(event.target.value) })}
              />
            </label>
          </div>
        )}

        <div className="form-grid">
          <label>
            Color
            <input
              type="color"
              value={form.color}
              onChange={(event) => setForm({ ...form, color: event.target.value })}
            />
          </label>

          <label>
            Notes / tooltip
            <textarea
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
              placeholder="Explain what this item means, what to do, or why it matters."
              rows="3"
            />
          </label>
        </div>

        <div className="modal-actions">
          <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
          <button type="submit">Save</button>
        </div>
      </form>
    </div>
  );
}

function TaskRow({ task, expanded, onToggle, onAddChild, onEdit, onDelete, onProgress }) {
  const childCount = countChildren(task);
  const isRoutine = task.type === 'routine';

  return (
    <div className="task-row" style={{ paddingLeft: `${12 + task.level * 22}px` }}>
      <button
        type="button"
        className={`twisty ${childCount ? '' : 'hidden'}`}
        onClick={() => onToggle(task.id)}
        title={expanded[task.id] ? 'Collapse' : 'Expand'}
      >
        {expanded[task.id] ? '▾' : '▸'}
      </button>

      <span className="dot" style={{ background: task.color }} />

      <div className="task-main">
        <div className="task-title-line">
          <strong>{task.title}</strong>
          <Info text={task.notes} />
          {childCount > 0 && <span className="child-count" title={`${childCount} direct subtask(s)`}>{childCount}</span>}
        </div>
        <div className="task-meta">
          <span>{task.type}</span>
          {isRoutine ? <span>No deadline</span> : <span>{task.startDate || 'No start'} → {task.endDate || 'No end'}</span>}
        </div>
      </div>

      {!isRoutine && (
        <label className="mini-progress">
          <span>{task.progress}%</span>
          <input type="range" min="0" max="100" value={task.progress} onChange={(event) => onProgress(task, Number(event.target.value))} />
        </label>
      )}

      <div className="row-actions">
        <button type="button" onClick={() => onAddChild(task)}>+ child</button>
        <button type="button" onClick={() => onEdit(task)}>edit</button>
        <button type="button" className="danger" onClick={() => onDelete(task)}>delete</button>
      </div>
    </div>
  );
}

function GanttRow({ task, timelineStart, totalDays }) {
  const isRoutine = task.type === 'routine';
  const start = toDate(task.startDate);
  const end = toDate(task.endDate);

  if (isRoutine) {
    return (
      <div className="gantt-row routine-row">
        <div className="routine-pill" style={{ borderColor: task.color, color: task.color }}>continuous routine</div>
      </div>
    );
  }

  if (!start || !end) {
    return (
      <div className="gantt-row">
        <div className="missing-dates">missing dates</div>
      </div>
    );
  }

  const offset = Math.max(0, diffDays(timelineStart, start));
  const length = Math.max(1, diffDays(start, end) + 1);
  const left = (offset / totalDays) * 100;
  const width = Math.min(100 - left, (length / totalDays) * 100);

  return (
    <div className="gantt-row">
      <div className="bar" style={{ left: `${left}%`, width: `${width}%`, background: task.color }} title={`${task.title}: ${task.startDate} → ${task.endDate}`}>
        <span style={{ width: `${task.progress}%` }} />
      </div>
    </div>
  );
}

function GanttHeader({ start, totalDays }) {
  const labels = [];
  const step = Math.max(7, Math.ceil(totalDays / 8));

  for (let day = 0; day <= totalDays; day += step) {
    const date = addDays(start, day);
    labels.push({ day, date });
  }

  return (
    <div className="gantt-header">
      {labels.map((label) => (
        <div key={label.day} className="date-label" style={{ left: `${(label.day / totalDays) * 100}%` }}>
          {formatShortDate(label.date)}
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [expanded, setExpanded] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [form, setForm] = useState(null);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);

  const tree = useMemo(() => buildTree(tasks), [tasks]);
  const rows = useMemo(() => flattenVisible(tree, expanded, searchTerm), [tree, expanded, searchTerm]);
  const timeline = useMemo(() => getTimelineRange(tasks), [tasks]);
  const totalDays = Math.max(1, diffDays(timeline.start, timeline.end));

  async function loadTasks() {
    try {
      setLoading(true);
      const data = await api.getTasks();
      setTasks(data.tasks);
      const allExpanded = {};
      data.tasks.forEach((task) => { allExpanded[task.id] = true; });
      setExpanded((current) => Object.keys(current).length ? current : allExpanded);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, []);

  function openNew(parentId = null) {
    const today = new Date();
    setForm({
      ...DEFAULT_FORM,
      parentId,
      startDate: toInputDate(today),
      endDate: toInputDate(addDays(today, 14))
    });
  }

  function openEdit(task) {
    setForm({
      id: task.id,
      parentId: task.parentId,
      title: task.title,
      type: task.type,
      startDate: task.startDate || '',
      endDate: task.endDate || '',
      progress: task.progress || 0,
      color: task.color || '#2563eb',
      notes: task.notes || ''
    });
  }

  async function saveForm(event) {
    event.preventDefault();
    try {
      if (form.id) {
        await api.updateTask(form.id, form);
      } else {
        await api.createTask(form);
      }
      setForm(null);
      await loadTasks();
      setStatus('Saved.');
    } catch (error) {
      setStatus(error.message);
    }
  }

  async function deleteTask(task) {
    const ok = window.confirm(`Delete "${task.title}" and all its subtasks?`);
    if (!ok) return;

    try {
      await api.deleteTask(task.id);
      await loadTasks();
      setStatus('Deleted.');
    } catch (error) {
      setStatus(error.message);
    }
  }

  async function updateProgress(task, progress) {
    setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, progress } : item)));
    try {
      await api.updateTask(task.id, { ...task, progress });
    } catch (error) {
      setStatus(error.message);
      await loadTasks();
    }
  }

  async function exportJson() {
    try {
      const data = await api.exportJson();
      downloadJson('gantt-export.json', data);
      setStatus('JSON exported.');
    } catch (error) {
      setStatus(error.message);
    }
  }

  async function importJson(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const replace = window.confirm('Replace current database with this JSON? Press Cancel to merge instead.');
      await api.importJson({ replace, tasks: data.tasks || [] });
      await loadTasks();
      setStatus('JSON imported.');
    } catch (error) {
      setStatus(error.message);
    } finally {
      event.target.value = '';
    }
  }

  const projectCount = tasks.filter((task) => task.parentId === null).length;

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <p className="eyebrow">React + SQLite</p>
          <h1>Open Gantt Planner</h1>
          <p className="subtitle">Public code. Private local SQLite data. Build your own project plan without committing personal tasks.</p>
        </div>
        <div className="header-actions">
          <button type="button" onClick={() => openNew(null)}>+ New root item</button>
          <button type="button" className="secondary" onClick={exportJson}>Export JSON</button>
          <label className="secondary upload-button">
            Import JSON
            <input type="file" accept="application/json" onChange={importJson} />
          </label>
        </div>
      </header>

      <section className="privacy-card">
        <strong>Privacy model:</strong> your personal plan is stored in <code>data/gantt.db</code>. This file is ignored by Git, so the repo can be public and your plan stays on your computer.
      </section>

      <main className="layout">
        <aside className="sidebar">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Projects</p>
              <h2>{projectCount} root items</h2>
            </div>
            <Info text="Root items are main projects. Each root item can contain tasks, subtasks, milestones, or routines." />
          </div>

          <input
            className="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search tasks..."
          />

          <div className="button-row">
            <button type="button" className="secondary" onClick={() => {
              const all = {};
              tasks.forEach((task) => { all[task.id] = true; });
              setExpanded(all);
            }}>Expand all</button>
            <button type="button" className="secondary" onClick={() => setExpanded({})}>Collapse all</button>
          </div>

          <div className="legend">
            <span><b className="legend-dot project" /> project</span>
            <span><b className="legend-dot task" /> task</span>
            <span><b className="legend-dot routine" /> routine</span>
          </div>
        </aside>

        <section className="planner">
          <div className="planner-header">
            <div>
              <p className="eyebrow">Timeline</p>
              <h2>{toInputDate(timeline.start)} → {toInputDate(timeline.end)}</h2>
            </div>
            <p className="status">{loading ? 'Loading...' : status}</p>
          </div>

          <div className="grid">
            <div className="task-list-header">Task</div>
            <GanttHeader start={timeline.start} totalDays={totalDays} />

            {rows.length === 0 && (
              <div className="empty-state">
                <h3>No tasks yet</h3>
                <p>Create your first root project. The app will save it into your local SQLite database.</p>
                <button type="button" onClick={() => openNew(null)}>Create first project</button>
              </div>
            )}

            {rows.map((task) => (
              <div className="grid-row" key={task.id}>
                <TaskRow
                  task={task}
                  expanded={expanded}
                  onToggle={(id) => setExpanded((current) => ({ ...current, [id]: !current[id] }))}
                  onAddChild={(parent) => openNew(parent.id)}
                  onEdit={openEdit}
                  onDelete={deleteTask}
                  onProgress={updateProgress}
                />
                <GanttRow task={task} timelineStart={timeline.start} totalDays={totalDays} />
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="footer">
        <span>Open-source ready.</span>
        <span>Add GitHub Sponsors / Ko-fi / Stripe donation link later.</span>
      </footer>

      {form && (
        <TaskForm
          form={form}
          setForm={setForm}
          tasks={tasks}
          onSubmit={saveForm}
          onCancel={() => setForm(null)}
        />
      )}
    </div>
  );
}
