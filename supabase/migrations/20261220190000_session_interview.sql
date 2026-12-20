-- Sterling's mock interviews: the role and level the learner picked before the call. Stored with the call when the
-- token is minted, so the feedback model reads them from our database, never from what the browser sends at the end.
-- Null for every other character.
alter table public.sessions
  add column interview jsonb check (interview is null or jsonb_typeof(interview) = 'object');

-- The feedback claim now also returns the interview. The return type changes, so the function is dropped and made
-- again with the same body, owner-only checks and grants (call_sessions migration).
drop function public.claim_call_feedback(uuid, uuid, jsonb);

create function public.claim_call_feedback(p_session uuid, p_user uuid, p_transcript jsonb)
returns table (transcript jsonb, character_id text, interview jsonb)
language sql
security definer
set search_path = ''
as $$
  update public.sessions s
  set transcript = coalesce(s.transcript, p_transcript),
      finished_at = coalesce(s.finished_at, now()),
      feedback_status = 'writing',
      feedback_attempts = s.feedback_attempts + 1
  where s.id = p_session
    and s.user_id = p_user
    and s.feedback_status in ('waiting', 'failed')
    and s.feedback_attempts < 3
    and now() < s.expires_at + interval '10 minutes'
  returning s.transcript, s.character_id, s.interview;
$$;

revoke execute on function public.claim_call_feedback(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.claim_call_feedback(uuid, uuid, jsonb) to service_role;
