INSERT INTO jobs(job_id, video_id, version, summary) VALUES
  ('J42', 'V7', 1, 'Nội dung tóm tắt giả định của video V7, phiên bản 1.'),
  ('J43', 'V7', 2, 'Nội dung tóm tắt cập nhật của video V7, phiên bản 2.')
ON CONFLICT (job_id) DO NOTHING;
