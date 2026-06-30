async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `Request failed: ${response.status}`);
  }

  return data;
}

export const api = {
  async getTasks() {
    return request('/api/tasks');
  },

  async createTask(payload) {
    return request('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async updateTask(id, payload) {
    return request(`/api/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async deleteTask(id) {
    return request(`/api/tasks/${id}`, { method: 'DELETE' });
  },

  async exportJson() {
    return request('/api/export-json');
  },

  async importJson(payload) {
    return request('/api/import-json', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }
};
