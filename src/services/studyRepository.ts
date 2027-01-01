import { generateUuid, isValidUuid, supabase } from '../lib/supabase';
import type {
  AttachmentMeta,
  NoteTag,
  Priority,
  StudyTask,
  Subject,
} from '../types/study';
import {
  deleteAttachmentBlob,
  getAttachmentBlob,
  saveAttachmentBlob,
} from '../utils/fileStorage';
import { buildSeedSubjects } from '../utils/seedData';

const ATTACHMENTS_BUCKET = 'attachments';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  theme?: 'light' | 'dark';
}

interface DbSubjectRow {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
}

interface DbTaskRow {
  id: string;
  user_id: string;
  subject_id: string;
  date: string;
  title: string;
  priority: Priority;
  estimated_minutes: number;
  spent_seconds: number;
  completed: boolean;
  notes: string;
  tags: string[] | null;
  created_at: string;
  completed_at: string | null;
}

interface DbAttachmentRow {
  id: string;
  user_id: string;
  task_id: string;
  name: string;
  mime_type: string;
  size_bytes: number;
  storage_path: string | null;
  added_at: string;
}

function sanitizeFilename(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .slice(0, 80);
}

function mapSubjectRow(row: DbSubjectRow): Subject {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
  };
}

function mapAttachmentRow(row: DbAttachmentRow): AttachmentMeta {
  return {
    id: row.id,
    name: row.name,
    type: row.mime_type || 'application/octet-stream',
    size: Number(row.size_bytes ?? 0),
    addedAt: row.added_at,
    hasLocalBlob: false,
    storagePath: row.storage_path ?? undefined,
  };
}

function mapTaskRow(
  row: DbTaskRow,
  attachmentsByTask: Map<string, AttachmentMeta[]>
): StudyTask {
  return {
    id: row.id,
    date: row.date,
    title: row.title,
    subjectId: row.subject_id,
    priority: row.priority,
    estimatedMinutes: row.estimated_minutes,
    spentSeconds: row.spent_seconds,
    completed: row.completed,
    notes: row.notes ?? '',
    tags: (row.tags ?? []) as NoteTag[],
    attachments: attachmentsByTask.get(row.id) ?? [],
    createdAt: row.created_at,
    completedAt: row.completed_at ?? undefined,
  };
}

export async function fetchUserStudyData(userId: string): Promise<{
  profile: UserProfile | null;
  subjects: Subject[];
  tasks: StudyTask[];
}> {
  if (!supabase) {
    throw new Error('Supabase não configurado.');
  }

  const [profileRes, subjectsRes, tasksRes, attachmentsRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, email, theme')
      .eq('id', userId)
      .maybeSingle(),
    supabase
      .from('subjects')
      .select('id, user_id, name, color, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('tasks')
      .select(
        'id, user_id, subject_id, date, title, priority, estimated_minutes, spent_seconds, completed, notes, tags, created_at, completed_at'
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('task_attachments')
      .select('id, user_id, task_id, name, mime_type, size_bytes, storage_path, added_at')
      .eq('user_id', userId)
      .order('added_at', { ascending: true }),
  ]);

  if (subjectsRes.error) throw subjectsRes.error;
  if (tasksRes.error) throw tasksRes.error;
  if (attachmentsRes.error) throw attachmentsRes.error;

  let subjects = ((subjectsRes.data ?? []) as DbSubjectRow[]).map(mapSubjectRow);

  // Garante matérias iniciais caso o usuário ainda não tenha nenhuma cadastrada
  if (subjects.length === 0) {
    const defaults = buildSeedSubjects().map((s) => ({
      id: generateUuid(),
      user_id: userId,
      name: s.name,
      color: s.color,
    }));
    const { data: inserted, error: insertErr } = await supabase
      .from('subjects')
      .insert(defaults)
      .select('id, user_id, name, color, created_at');
    if (insertErr) throw insertErr;
    subjects = ((inserted ?? []) as DbSubjectRow[]).map(mapSubjectRow);
  }

  const attachmentsByTask = new Map<string, AttachmentMeta[]>();
  for (const row of (attachmentsRes.data ?? []) as DbAttachmentRow[]) {
    const list = attachmentsByTask.get(row.task_id) ?? [];
    list.push(mapAttachmentRow(row));
    attachmentsByTask.set(row.task_id, list);
  }

  const tasks = ((tasksRes.data ?? []) as DbTaskRow[]).map((row) =>
    mapTaskRow(row, attachmentsByTask)
  );

  const profileData = profileRes.data as
    | { id: string; full_name: string | null; email: string | null; theme: 'light' | 'dark' | null }
    | null;

  const profile: UserProfile | null = profileData
    ? {
        id: profileData.id,
        fullName: profileData.full_name ?? '',
        email: profileData.email ?? '',
        theme: profileData.theme ?? undefined,
      }
    : null;

  return { profile, subjects, tasks };
}

export async function upsertSubject(
  userId: string,
  subject: Subject
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('subjects').upsert({
    id: subject.id,
    user_id: userId,
    name: subject.name,
    color: subject.color,
  });
  if (error) throw error;
}

export async function deleteSubjectAndReassign(
  userId: string,
  subjectId: string,
  fallbackSubjectId: string
): Promise<void> {
  if (!supabase) return;
  const { error: reassignErr } = await supabase
    .from('tasks')
    .update({ subject_id: fallbackSubjectId })
    .eq('user_id', userId)
    .eq('subject_id', subjectId);
  if (reassignErr) throw reassignErr;

  const { error: deleteErr } = await supabase
    .from('subjects')
    .delete()
    .eq('user_id', userId)
    .eq('id', subjectId);
  if (deleteErr) throw deleteErr;
}

export async function upsertTask(
  userId: string,
  task: StudyTask
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('tasks').upsert({
    id: task.id,
    user_id: userId,
    subject_id: task.subjectId,
    date: task.date,
    title: task.title,
    priority: task.priority,
    estimated_minutes: Math.max(0, Math.round(task.estimatedMinutes)),
    spent_seconds: Math.max(0, Math.floor(task.spentSeconds ?? 0)),
    completed: task.completed,
    notes: task.notes,
    tags: task.tags,
    created_at: task.createdAt,
    completed_at: task.completedAt ?? null,
  });
  if (error) throw error;
}

export async function updateTaskFields(
  userId: string,
  taskId: string,
  patch: Partial<StudyTask>
): Promise<void> {
  if (!supabase) return;

  const payload: Record<string, unknown> = {};
  if (patch.subjectId !== undefined) payload.subject_id = patch.subjectId;
  if (patch.date !== undefined) payload.date = patch.date;
  if (patch.title !== undefined) payload.title = patch.title;
  if (patch.priority !== undefined) payload.priority = patch.priority;
  if (patch.estimatedMinutes !== undefined) {
    payload.estimated_minutes = Math.max(0, Math.round(patch.estimatedMinutes));
  }
  if (patch.spentSeconds !== undefined) {
    payload.spent_seconds = Math.max(0, Math.floor(patch.spentSeconds));
  }
  if (patch.completed !== undefined) payload.completed = patch.completed;
  if (patch.notes !== undefined) payload.notes = patch.notes;
  if (patch.tags !== undefined) payload.tags = patch.tags;
  if ('completedAt' in patch) payload.completed_at = patch.completedAt ?? null;

  if (Object.keys(payload).length === 0) return;

  const { error } = await supabase
    .from('tasks')
    .update(payload)
    .eq('user_id', userId)
    .eq('id', taskId);
  if (error) throw error;
}

export async function deleteTask(
  userId: string,
  task: StudyTask
): Promise<void> {
  if (!supabase) return;

  const storagePaths = task.attachments
    .map((att) => att.storagePath)
    .filter((p): p is string => typeof p === 'string' && p.length > 0);

  if (storagePaths.length > 0) {
    try {
      await supabase.storage.from(ATTACHMENTS_BUCKET).remove(storagePaths);
    } catch {
      // Ignora erro de remoção no Storage para não bloquear exclusão da tarefa
    }
  }

  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('user_id', userId)
    .eq('id', task.id);
  if (error) throw error;
}

export async function uploadTaskAttachment(
  userId: string,
  taskId: string,
  file: File,
  attachmentId: string
): Promise<{ meta: AttachmentMeta; uploadedToCloud: boolean }> {
  const mimeType = file.type || 'application/octet-stream';
  const addedAt = new Date().toISOString();

  // Salva também em cache local (IndexedDB) para visualização instantânea
  let hasLocalBlob = false;
  try {
    await saveAttachmentBlob(attachmentId, file.name, mimeType, file);
    hasLocalBlob = true;
  } catch {
    hasLocalBlob = false;
  }

  if (!supabase) {
    return {
      meta: {
        id: attachmentId,
        name: file.name,
        type: mimeType,
        size: file.size,
        addedAt,
        hasLocalBlob,
      },
      uploadedToCloud: false,
    };
  }

  const storagePath = `${userId}/${taskId}/${attachmentId}-${sanitizeFilename(file.name)}`;
  let uploadedToCloud = false;

  const { error: uploadErr } = await supabase.storage
    .from(ATTACHMENTS_BUCKET)
    .upload(storagePath, file, {
      contentType: mimeType,
      upsert: true,
    });

  if (!uploadErr) {
    uploadedToCloud = true;
  }

  const { error: dbErr } = await supabase.from('task_attachments').insert({
    id: attachmentId,
    user_id: userId,
    task_id: taskId,
    name: file.name,
    mime_type: mimeType,
    size_bytes: file.size,
    storage_path: uploadedToCloud ? storagePath : null,
    added_at: addedAt,
  });

  if (dbErr) throw dbErr;

  return {
    meta: {
      id: attachmentId,
      name: file.name,
      type: mimeType,
      size: file.size,
      addedAt,
      hasLocalBlob,
      storagePath: uploadedToCloud ? storagePath : undefined,
    },
    uploadedToCloud,
  };
}

export async function resolveAttachmentBlob(
  att: AttachmentMeta
): Promise<Blob | null> {
  const localBlob = await getAttachmentBlob(att.id);
  if (localBlob) return localBlob;

  if (supabase && att.storagePath) {
    const { data, error } = await supabase.storage
      .from(ATTACHMENTS_BUCKET)
      .download(att.storagePath);
    if (!error && data) {
      try {
        await saveAttachmentBlob(att.id, att.name, att.type, data);
      } catch {
        // Ignora erro de cache local
      }
      return data;
    }
  }

  return null;
}

export async function deleteTaskAttachment(
  userId: string,
  att: AttachmentMeta
): Promise<void> {
  await deleteAttachmentBlob(att.id);
  if (!supabase) return;

  if (att.storagePath) {
    try {
      await supabase.storage.from(ATTACHMENTS_BUCKET).remove([att.storagePath]);
    } catch {
      // Ignora erro de remoção no Storage
    }
  }

  const { error } = await supabase
    .from('task_attachments')
    .delete()
    .eq('user_id', userId)
    .eq('id', att.id);
  if (error) throw error;
}

export async function replaceUserStudyData(
  userId: string,
  rawSubjects: Subject[],
  rawTasks: StudyTask[]
): Promise<{ subjects: Subject[]; tasks: StudyTask[] }> {
  if (!supabase) {
    return { subjects: rawSubjects, tasks: rawTasks };
  }

  // Remapeia IDs legados (ex: "sub-mat") para UUIDs válidos do PostgreSQL
  const subjectIdMap = new Map<string, string>();
  const normalizedSubjects: Subject[] = rawSubjects.map((s) => {
    const nextId = isValidUuid(s.id) ? s.id : generateUuid();
    subjectIdMap.set(s.id, nextId);
    return { ...s, id: nextId };
  });

  const fallbackSubjectId = normalizedSubjects[0]?.id;
  const normalizedTasks: StudyTask[] = [];
  for (const t of rawTasks) {
    const mappedSubjectId =
      subjectIdMap.get(t.subjectId) ?? fallbackSubjectId;
    if (!mappedSubjectId) continue;
    normalizedTasks.push({
      ...t,
      id: isValidUuid(t.id) ? t.id : generateUuid(),
      subjectId: mappedSubjectId,
      attachments: [],
    });
  }

  // Remove tarefas antigas primeiro (respeita FK para subjects)
  const { error: delTasksErr } = await supabase
    .from('tasks')
    .delete()
    .eq('user_id', userId);
  if (delTasksErr) throw delTasksErr;

  const { error: delSubjectsErr } = await supabase
    .from('subjects')
    .delete()
    .eq('user_id', userId);
  if (delSubjectsErr) throw delSubjectsErr;

  if (normalizedSubjects.length > 0) {
    const { error: insSubjectsErr } = await supabase.from('subjects').insert(
      normalizedSubjects.map((s) => ({
        id: s.id,
        user_id: userId,
        name: s.name,
        color: s.color,
      }))
    );
    if (insSubjectsErr) throw insSubjectsErr;
  }

  if (normalizedTasks.length > 0) {
    const { error: insTasksErr } = await supabase.from('tasks').insert(
      normalizedTasks.map((t) => ({
        id: t.id,
        user_id: userId,
        subject_id: t.subjectId,
        date: t.date,
        title: t.title,
        priority: t.priority,
        estimated_minutes: Math.max(0, Math.round(t.estimatedMinutes)),
        spent_seconds: Math.max(0, Math.floor(t.spentSeconds ?? 0)),
        completed: t.completed,
        notes: t.notes,
        tags: t.tags,
        created_at: t.createdAt,
        completed_at: t.completedAt ?? null,
      }))
    );
    if (insTasksErr) throw insTasksErr;
  }

  return { subjects: normalizedSubjects, tasks: normalizedTasks };
}

export async function updateUserTheme(
  userId: string,
  theme: 'light' | 'dark'
): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.from('profiles').update({ theme }).eq('id', userId);
  } catch {
    // Ignora falha silenciosa de preferência de tema
  }
}
