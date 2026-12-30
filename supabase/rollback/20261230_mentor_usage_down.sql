-- GỠ phần đếm lượt AI Mentor, ngược với supabase/migrations/20261230_mentor_usage.sql.
-- Chỉ mất số lượt đã dùng (không có nội dung câu hỏi nào được lưu). Bảng academy_state không bị ảnh hưởng.

drop function if exists public.mentor_take_quota(integer);
drop table if exists public.academy_mentor_usage;
