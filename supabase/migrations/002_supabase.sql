alter table admin_profiles add foreign key(id) references auth.users on delete cascade;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
('evidence','evidence',false,3145728,array['image/jpeg','image/png','image/webp']),
('approved','approved',false,3145728,array['image/webp']);
-- No API role policies. Only the privileged server and storage service may access private rows.

