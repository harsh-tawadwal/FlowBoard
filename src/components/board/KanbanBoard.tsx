import React, { useEffect, useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, Plus, Search, X, Calendar } from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import {
  PRIORITY_META,
  STATUS_META,
  STATUS_ORDER,
  formatDueDate,
  isOverdue,
} from '../../lib/format';
import { useUiStore } from '../../stores/uiStore';
import {
  TaskPriority,
  TaskStatus,
  type Member,
  type Project,
  type Task,
} from '../../types';
import { Avatar, EmptyState, PriorityIcon, StatusIcon } from '../ui/Primitives';

interface TasksResponse {
  items: Task[];
  total: number;
  nextCursor: string | null;
}

function readUrlFilters() {
  if (typeof window === 'undefined') {
    return { search: '', priority: '', assigneeId: '', sort: 'position' };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    search: params.get('q') || '',
    priority: params.get('priority') || '',
    assigneeId: params.get('assignee') || '',
    sort: params.get('sort') || 'position',
  };
}

function TaskCardContent({ task }: { task: Task }) {
  const due = formatDueDate(task.dueDate);
  const overdue = isOverdue(task.dueDate, task.status);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <PriorityIcon priority={task.priority} className="w-3.5 h-3.5" />
          <span className="font-mono text-[11px] text-[#7C8798] dark:text-[#788496] tabular-nums">
            {task.issueKey}
          </span>
        </div>
        <Avatar user={task.assignee} size="xs" />
      </div>

      <p className="text-[13.5px] font-medium leading-snug text-[#0F172A] dark:text-[#F1F5F9] line-clamp-2">
        {task.title}
      </p>

      {(task.labels.length > 0 || due || task.commentCount > 0) && (
        <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 text-[11.5px] text-[#6B7280] dark:text-[#8692A6] pt-0.5">
          {task.labels.slice(0, 2).map((label) => (
            <span key={label.id} className="inline-flex items-center gap-1">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: label.color }}
              />
              <span>{label.name}</span>
            </span>
          ))}
          {due && (
            <span
              className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                overdue ? 'text-red-600 dark:text-red-400' : ''
              }`}
            >
              <Calendar className="w-3 h-3 opacity-70" />
              <span>{due}</span>
            </span>
          )}
          {task.commentCount > 0 && (
            <span className="inline-flex items-center gap-1 font-mono tabular-nums ml-auto">
              <MessageSquare className="w-3 h-3 opacity-70" />
              <span>{task.commentCount}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function SortableTaskCard({
  task,
  onSelect,
}: {
  task: Task;
  onSelect: (id: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, data: { status: task.status, task } });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onSelect(task.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          onSelect(task.id);
        }
      }}
      className={`group rounded-lg bg-white dark:bg-[#141821] border border-[#E6E8EC] dark:border-[#232936] p-3.5 transition-colors hover:border-[#CBD2DE] dark:hover:border-[#343C4F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3142C7]/40 cursor-grab active:cursor-grabbing ${
        isDragging ? 'opacity-35 border-dashed' : ''
      }`}
    >
      <TaskCardContent task={task} />
    </div>
  );
}

function KanbanColumn({
  status,
  tasks,
  onSelectTask,
  onQuickAdd,
  addingInColumn,
  setAddingInColumn,
  isCreating,
}: {
  status: TaskStatus;
  tasks: Task[];
  onSelectTask: (id: string) => void;
  onQuickAdd: (status: TaskStatus, title: string) => void;
  addingInColumn: TaskStatus | null;
  setAddingInColumn: (s: TaskStatus | null) => void;
  isCreating: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status}`, data: { status } });
  const [draftTitle, setDraftTitle] = useState('');
  const meta = STATUS_META[status];
  const isAdding = addingInColumn === status;

  const submitQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftTitle.trim();
    if (!cleaned) return;
    onQuickAdd(status, cleaned);
    setDraftTitle('');
    setAddingInColumn(null);
  };

  return (
    <div className="flex flex-col w-[296px] sm:w-[304px] shrink-0 max-h-full">
      {/* Column header */}
      <div className="flex items-center justify-between px-1 mb-2.5">
        <div className="flex items-center gap-2">
          <StatusIcon status={status} className="w-3.5 h-3.5" />
          <h3 className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            {meta.label}
          </h3>
          <span className="font-mono text-[11px] text-[#8B95A5] dark:text-[#6B778D] tabular-nums">
            {tasks.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setAddingInColumn(isAdding ? null : status)}
          className="p-1 rounded text-[#7C8798] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:bg-[#EAECEF] dark:hover:bg-[#191E28] transition-colors"
          aria-label={`Add task to ${meta.label}`}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Column lane */}
      <div
        ref={setNodeRef}
        className={`flex-1 min-h-[160px] rounded-xl p-2 space-y-2 overflow-y-auto transition-colors border ${
          isOver
            ? 'bg-[#EEF0FC]/70 dark:bg-[#1B223B]/45 border-[#3142C7]/40 dark:border-[#6375F5]/40'
            : 'bg-[#F4F5F7]/75 dark:bg-[#10131A]/80 border-transparent'
        }`}
      >
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <SortableTaskCard key={task.id} task={task} onSelect={onSelectTask} />
          ))}
        </SortableContext>

        {isAdding ? (
          <form
            onSubmit={submitQuickAdd}
            className="rounded-lg bg-white dark:bg-[#141821] border border-[#3142C7]/50 dark:border-[#6375F5]/50 p-2.5 space-y-2 animate-fb-fade"
          >
            <input
              autoFocus
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setDraftTitle('');
                  setAddingInColumn(null);
                }
              }}
              placeholder="Write a task title..."
              className="w-full text-[13px] bg-transparent text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#9CA3AF] focus:outline-none"
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setDraftTitle('');
                  setAddingInColumn(null);
                }}
                className="px-2 py-1 text-[11px] text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreating || !draftTitle.trim()}
                className="px-2.5 py-1 text-[11px] font-medium rounded bg-[#3142C7] text-white hover:bg-[#2837AD] disabled:opacity-50"
              >
                Add
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAddingInColumn(status)}
            className="w-full flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs text-[#7C8798] dark:text-[#788496] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:bg-white/70 dark:hover:bg-[#171B24] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add task</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function KanbanBoard({
  orgId,
  project,
  members,
  onOpenNewProject,
}: {
  orgId: string;
  project: Project | null;
  members: Member[];
  onOpenNewProject: () => void;
}) {
  const initialFilters = useMemo(() => readUrlFilters(), []);
  const [searchInput, setSearchInput] = useState(initialFilters.search);
  const [debouncedSearch, setDebouncedSearch] = useState(initialFilters.search);
  const [priorityFilter, setPriorityFilter] = useState(initialFilters.priority);
  const [assigneeFilter, setAssigneeFilter] = useState(initialFilters.assigneeId);
  const [sortBy, setSortBy] = useState(initialFilters.sort);
  const [activeDragTask, setActiveDragTask] = useState<Task | null>(null);
  const [addingInColumn, setAddingInColumn] = useState<TaskStatus | null>(null);

  const queryClient = useQueryClient();
  const setActiveTaskId = useUiStore((s) => s.setActiveTaskId);
  const pushToast = useUiStore((s) => s.pushToast);

  // Debounce search input (Milestone 9)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Sync filters to URL query params (Milestone 9)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (debouncedSearch) params.set('q', debouncedSearch);
    else params.delete('q');
    if (priorityFilter) params.set('priority', priorityFilter);
    else params.delete('priority');
    if (assigneeFilter) params.set('assignee', assigneeFilter);
    else params.delete('assignee');
    if (sortBy && sortBy !== 'position') params.set('sort', sortBy);
    else params.delete('sort');
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
    window.history.replaceState(null, '', nextUrl);
  }, [debouncedSearch, priorityFilter, assigneeFilter, sortBy]);

  const queryKey = ['tasks', project?.id, debouncedSearch, priorityFilter, assigneeFilter, sortBy];

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey,
    enabled: Boolean(project?.id),
    queryFn: () => {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (priorityFilter) params.set('priority', priorityFilter);
      if (assigneeFilter) params.set('assigneeId', assigneeFilter);
      if (sortBy) params.set('sort', sortBy);
      params.set('limit', '200');
      return apiRequest<TasksResponse>(`/api/v1/projects/${project!.id}/tasks?${params.toString()}`);
    },
  });

  const tasks = data?.items ?? [];

  const columns = useMemo(() => {
    const map: Record<TaskStatus, Task[]> = {
      [TaskStatus.TODO]: [],
      [TaskStatus.IN_PROGRESS]: [],
      [TaskStatus.IN_REVIEW]: [],
      [TaskStatus.DONE]: [],
    };
    for (const task of tasks) {
      map[task.status].push(task);
    }
    return map;
  }, [tasks]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Move mutation with Optimistic UI + 409 Conflict Rollback (Milestone 7)
  const moveMutation = useMutation({
    mutationFn: (vars: {
      taskId: string;
      status: TaskStatus;
      position: number;
      expectedVersion: number;
    }) =>
      apiRequest<Task>(`/api/v1/tasks/${vars.taskId}/move`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: vars.status,
          position: vars.position,
          expectedVersion: vars.expectedVersion,
        }),
      }),
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<TasksResponse>(queryKey);
      if (previous) {
        const nextItems = previous.items
          .map((t) =>
            t.id === vars.taskId
              ? { ...t, status: vars.status, position: vars.position }
              : t
          )
          .sort((a, b) => a.position - b.position || a.issueNumber - b.issueNumber);
        queryClient.setQueryData<TasksResponse>(queryKey, { ...previous, items: nextItems });
      }
      return { previous };
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<TasksResponse>(queryKey, (curr) => {
        if (!curr) return curr;
        return {
          ...curr,
          items: curr.items
            .map((t) => (t.id === updated.id ? updated : t))
            .sort((a, b) => a.position - b.position || a.issueNumber - b.issueNumber),
        };
      });
      queryClient.invalidateQueries({ queryKey: ['dashboard', orgId] });
      queryClient.invalidateQueries({ queryKey: ['task-activity', updated.id] });
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(queryKey, ctx.previous);
      }
      if (err instanceof ApiError && err.status === 409) {
        pushToast('Task was updated elsewhere. Restored the latest version.', 'warning');
      } else {
        pushToast(err instanceof ApiError ? err.message : 'Unable to move task', 'error');
      }
      queryClient.invalidateQueries({ queryKey: ['tasks', project?.id] });
    },
  });

  const quickAddMutation = useMutation({
    mutationFn: (vars: { status: TaskStatus; title: string }) =>
      apiRequest<Task>(`/api/v1/projects/${project!.id}/tasks`, {
        method: 'POST',
        body: JSON.stringify({
          title: vars.title,
          status: vars.status,
          priority: TaskPriority.MEDIUM,
        }),
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['tasks', project?.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', orgId] });
      queryClient.invalidateQueries({ queryKey: ['projects', orgId] });
      pushToast(`Added ${created.issueKey}`, 'success');
    },
    onError: (err) => {
      pushToast(err instanceof ApiError ? err.message : 'Failed to add task', 'error');
    },
  });

  function handleDragStart(event: DragStartEvent) {
    const found = tasks.find((t) => t.id === String(event.active.id));
    setActiveDragTask(found || null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveDragTask(null);
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    const dragged = tasks.find((t) => t.id === activeId);
    if (!dragged) return;

    let targetStatus: TaskStatus = dragged.status;
    let targetIndex = 0;

    if (overId.startsWith('col:')) {
      targetStatus = overId.replace('col:', '') as TaskStatus;
      targetIndex = columns[targetStatus].filter((t) => t.id !== activeId).length;
    } else {
      const overTask = tasks.find((t) => t.id === overId);
      if (!overTask) return;
      targetStatus = overTask.status;
      const colList = columns[targetStatus].filter((t) => t.id !== activeId);
      const foundIdx = colList.findIndex((t) => t.id === overId);
      targetIndex = foundIdx === -1 ? colList.length : foundIdx;
    }

    const colWithoutDragged = columns[targetStatus].filter((t) => t.id !== activeId);
    // Compute floating-point position between neighbors (Milestone 7)
    let nextPosition = 1000;
    if (colWithoutDragged.length === 0) {
      nextPosition = 1000;
    } else if (targetIndex <= 0) {
      nextPosition = colWithoutDragged[0].position - 1000;
    } else if (targetIndex >= colWithoutDragged.length) {
      nextPosition = colWithoutDragged[colWithoutDragged.length - 1].position + 1000;
    } else {
      const prev = colWithoutDragged[targetIndex - 1].position;
      const next = colWithoutDragged[targetIndex].position;
      nextPosition = (prev + next) / 2;
    }

    if (dragged.status === targetStatus && Math.abs(dragged.position - nextPosition) < 0.0001) {
      return;
    }

    moveMutation.mutate({
      taskId: dragged.id,
      status: targetStatus,
      position: nextPosition,
      expectedVersion: dragged.version,
    });
  }

  if (!project) {
    return (
      <div className="p-8 max-w-xl mx-auto mt-12">
        <EmptyState
          title="No project selected"
          description="Create your first project to organize issues on a collaborative Kanban board."
          action={
            <button
              type="button"
              onClick={onOpenNewProject}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#3142C7] text-white hover:bg-[#2837AD]"
            >
              Create project
            </button>
          }
        />
      </div>
    );
  }

  const hasFilters = Boolean(searchInput || priorityFilter || assigneeFilter || sortBy !== 'position');

  return (
    <div className="h-full flex flex-col">
      {/* Compact filter toolbar */}
      <div className="px-4 sm:px-6 py-3 border-b border-[#ECEEF2] dark:border-[#1B202A] flex flex-wrap items-center gap-2.5 bg-[#FAFAFA] dark:bg-[#0B0D11]">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-[#8B95A5] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search tasks or keys..."
            className="w-full h-8 pl-8 pr-7 text-xs rounded-lg border border-[#E2E5EB] dark:border-[#232936] bg-white dark:bg-[#11151E] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#3142C7]"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white"
              aria-label="Clear search"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="h-8 px-2.5 text-xs rounded-lg border border-[#E2E5EB] dark:border-[#232936] bg-white dark:bg-[#11151E] text-[#334155] dark:text-[#CBD5E1] focus:outline-none focus:border-[#3142C7]"
        >
          <option value="">All priorities</option>
          {Object.values(TaskPriority).map((p) => (
            <option key={p} value={p}>
              {PRIORITY_META[p].label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by assignee"
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="h-8 px-2.5 text-xs rounded-lg border border-[#E2E5EB] dark:border-[#232936] bg-white dark:bg-[#11151E] text-[#334155] dark:text-[#CBD5E1] focus:outline-none focus:border-[#3142C7]"
        >
          <option value="">All assignees</option>
          <option value="unassigned">Unassigned</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.user.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort tasks"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="h-8 px-2.5 text-xs rounded-lg border border-[#E2E5EB] dark:border-[#232936] bg-white dark:bg-[#11151E] text-[#334155] dark:text-[#CBD5E1] focus:outline-none focus:border-[#3142C7]"
        >
          <option value="position">Board order</option>
          <option value="priority">Priority</option>
          <option value="dueDate">Due date</option>
          <option value="updated">Recently updated</option>
        </select>

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setSearchInput('');
              setDebouncedSearch('');
              setPriorityFilter('');
              setAssigneeFilter('');
              setSortBy('position');
            }}
            className="text-xs font-medium text-[#5B6472] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] px-2 py-1"
          >
            Reset
          </button>
        )}

        <div className="ml-auto text-[11.5px] font-mono text-[#7C8798] tabular-nums hidden md:block">
          {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
        </div>
      </div>

      {/* Board area */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden p-4 sm:p-6">
        {isLoading ? (
          <div className="flex gap-4 h-full">
            {STATUS_ORDER.map((s) => (
              <div key={s} className="w-[300px] shrink-0 space-y-2.5">
                <div className="h-5 w-24 bg-[#EAECEF] dark:bg-[#191E28] rounded animate-pulse" />
                <div className="h-24 bg-[#F1F2F4] dark:bg-[#141821] rounded-lg animate-pulse" />
                <div className="h-24 bg-[#F1F2F4] dark:bg-[#141821] rounded-lg animate-pulse" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <EmptyState
            title="Could not load board"
            description="There was a problem loading tasks for this project."
            action={
              <button
                type="button"
                onClick={() => refetch()}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] hover:bg-white dark:hover:bg-[#171C26]"
              >
                Retry
              </button>
            }
          />
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <div className="flex gap-4 h-full items-start">
              {STATUS_ORDER.map((status) => (
                <KanbanColumn
                  key={status}
                  status={status}
                  tasks={columns[status]}
                  onSelectTask={(id) => setActiveTaskId(id)}
                  onQuickAdd={(s, title) => quickAddMutation.mutate({ status: s, title })}
                  addingInColumn={addingInColumn}
                  setAddingInColumn={setAddingInColumn}
                  isCreating={quickAddMutation.isPending}
                />
              ))}
            </div>

            <DragOverlay dropAnimation={{ duration: 160, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }}>
              {activeDragTask ? (
                <div className="w-[296px] rounded-lg bg-white dark:bg-[#181D27] border border-[#3142C7]/45 dark:border-[#6375F5]/55 shadow-lg p-3.5 rotate-[1deg]">
                  <TaskCardContent task={activeDragTask} />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        )}
      </div>
    </div>
  );
}
