"use client";

import React, { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';

export function TaskForm({ users }: { users: any[] }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState(3);
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [assignees, setAssignees] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const toggleAssignee = (id: string) => {
    setAssignees(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/tasks/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, description, startDate, dueDate, assigneeIds: assignees }) });
      const j = await res.json();
      if (j?.success) {
        window.location.href = '/manager/tasks';
      } else {
        alert(j?.message || 'Error');
      }
    } catch (err) {
      console.error(err);
      alert('Failed');
    } finally { setLoading(false); }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Task title" required />
      <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Description" rows={4} />
      <div className="grid grid-cols-2 gap-2">
          <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} placeholder="Start date" />
          <Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
      </div>

      <div>
        <div className="font-medium">Assign to</div>
        <p className="mt-1 text-sm text-slate-500">Only staff from your department are shown here.</p>
        {users.length > 0 ? (
          <select
            multiple
            value={assignees}
            onChange={(e) => {
              const selected = Array.from(e.target.selectedOptions, (option) => option.value);
              setAssignees(selected);
            }}
            className="mt-2 min-h-32 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.username})
              </option>
            ))}
          </select>
        ) : (
          <div className="mt-2 rounded-md border border-dashed border-slate-300 bg-slate-50 p-3 text-sm text-slate-600">
            No staff members are available in your department right now.
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <Button type="submit" disabled={loading}>{loading ? 'Creating...' : 'Create Task'}</Button>
      </div>
    </form>
  );
}

export default TaskForm;
