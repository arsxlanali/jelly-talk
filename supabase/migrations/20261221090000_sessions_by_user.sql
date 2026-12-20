-- Sterling remembers a learner's last interview (readLastInterview in src/server/db/sessions.ts): their newest calls
-- with one character, newest first. Serves `where user_id = … and character_id = … order by started_at desc`, and
-- call history later.
create index sessions_user_character_started_idx
  on public.sessions (user_id, character_id, started_at desc);
