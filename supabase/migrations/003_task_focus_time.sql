-- Focus time is accumulated by the desktop app and synced with the task.
alter table public.tasks
  add column if not exists focus_ms bigint not null default 0
  check (focus_ms >= 0);

comment on column public.tasks.focus_ms is
  '累计专注用时（毫秒）；归档后用于显示任务完成用时。';
