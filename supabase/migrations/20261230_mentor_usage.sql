-- ATLAS AI Mentor: đếm lượt hỏi mỗi người mỗi ngày (theo giờ Việt Nam) để giới hạn chi phí.
-- Chạy một lần trong Supabase → SQL Editor (xem docs/PHASE5_SETUP.md). Chạy lại nhiều lần không lỗi.
-- Gỡ: supabase/rollback/20261230_mentor_usage_down.sql
-- Không lưu nội dung câu hỏi hay câu trả lời trên máy chủ: chỉ lưu số lượt.

create table if not exists public.academy_mentor_usage (
  user_id  uuid not null references auth.users (id) on delete cascade,
  day      date not null,                      -- ngày theo giờ Việt Nam
  requests integer not null default 0 check (requests >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.academy_mentor_usage enable row level security;

-- Người dùng chỉ được XEM lượt của chính mình. Không có policy ghi: chỉ hàm bên dưới được ghi.
drop policy if exists "academy_mentor_usage_select_own" on public.academy_mentor_usage;
create policy "academy_mentor_usage_select_own" on public.academy_mentor_usage
  for select to authenticated using ((select auth.uid()) = user_id);

-- Lấy một lượt cho người đang đăng nhập (auth.uid(), không nhận user_id từ trình duyệt).
-- Trả về số lượt còn lại sau khi lấy; trả -1 nếu đã hết lượt hôm nay (không tăng đếm).
-- Gọi trực tiếp hàm này chỉ tiêu lượt của chính mình, không lấy thêm được lượt.
create or replace function public.mentor_take_quota(p_limit integer)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  uid  uuid := auth.uid();
  d    date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  used integer;
begin
  if uid is null then
    raise exception 'Cần đăng nhập';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'Hạn mức không hợp lệ';
  end if;
  insert into public.academy_mentor_usage (user_id, day, requests) values (uid, d, 0)
    on conflict (user_id, day) do nothing;
  update public.academy_mentor_usage
     set requests = requests + 1, updated_at = now()
   where user_id = uid and day = d and requests < p_limit
  returning requests into used;
  if used is null then
    return -1;
  end if;
  return p_limit - used;
end $$;

revoke all on function public.mentor_take_quota(integer) from public;
revoke all on function public.mentor_take_quota(integer) from anon;
grant execute on function public.mentor_take_quota(integer) to authenticated;

-- Xem nhanh: select user_id, day, requests from public.academy_mentor_usage order by day desc, requests desc;
