-- Tracks failed PIN logins so repeated guessing can be locked out.
-- Run once in the Supabase SQL editor. Login keeps working if this has not been run yet.

create table if not exists login_attempts (
  id bigint generated always as identity primary key,
  client_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists login_attempts_client_idx on login_attempts (client_hash, created_at);

-- Only the server (service role) uses this table.
alter table login_attempts enable row level security;
