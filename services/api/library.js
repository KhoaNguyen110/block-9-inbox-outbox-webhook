import { readFile } from 'node:fs/promises';
import { registrationInput } from '../../shared/video-url.js';
import { llmCapabilities } from '../../shared/llm.js';

export async function migrateVideoLibrary(transact) {
  const sql = await readFile(new URL('../../db/002_video_library.sql', import.meta.url), 'utf8');
  await transact((client) => client.query(sql));
}

const VIDEO_COLUMNS = `v.id, v.id AS video_id, v.title, v.source_url, v.source_kind, v.has_audio,
  v.last_version, v.last_version AS latest_version, v.current_version,
  (v.source_kind='transcript' AND length(trim(v.transcript))>0) AS has_transcript,
  v.registered_at`;

function publicVideo(row) {
  return { ...row, is_simulated: row.latest_mode !== 'real' };
}

export function mountVideoLibrary(app, { pool, transact }) {
  app.get('/capabilities', (_req, res) => res.json(llmCapabilities()));

  app.post('/videos', async (req, res) => {
    const input = registrationInput(req.body);
    const result = await transact(async (client) => {
      const inserted = await client.query(`INSERT INTO videos(id,title,source_url,source_kind,transcript)
        VALUES($1,$2,$3,$4,$5) ON CONFLICT(source_url) DO NOTHING RETURNING id`,
      [input.videoId, input.title, input.sourceUrl, input.sourceKind, input.transcript]);
      const { rows: [video] } = await client.query(`SELECT ${VIDEO_COLUMNS} FROM videos v WHERE v.source_url=$1`, [input.sourceUrl]);
      return { created: inserted.rowCount === 1, video: publicVideo(video) };
    });
    res.status(result.created ? 201 : 200).json({ ...result, mode: 'mock', content_fetched: false });
  });

  app.get('/videos', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 200) : '';
    const limit = Math.max(1, Math.min(100, Number.parseInt(req.query.limit, 10) || 50));
    const offset = Math.max(0, Math.min(100000, Number.parseInt(req.query.offset, 10) || 0));
    const onlySummarized = req.query.summarized === 'true';
    const { rows } = await pool.query(`SELECT ${VIDEO_COLUMNS},
      latest.id AS latest_job_id, latest.status AS latest_status, COALESCE(latest.status,'NOT_STARTED') AS status,
      COALESCE(latest.options->>'mode','mock') AS latest_mode,
      current_summary.content AS latest_summary, counts.version_count,
      COALESCE(latest.done_at,latest.created_at,v.registered_at) AS updated_at
      FROM videos v
      LEFT JOIN LATERAL (SELECT j.id,j.status,j.options,j.created_at,j.done_at FROM jobs j WHERE j.video_id=v.id ORDER BY j.version DESC LIMIT 1) latest ON true
      LEFT JOIN LATERAL (SELECT count(*)::int AS version_count FROM jobs j WHERE j.video_id=v.id) counts ON true
      LEFT JOIN summaries current_summary ON current_summary.job_id=v.current_job_id
      WHERE ($1='' OR v.title ILIKE '%' || $1 || '%' OR COALESCE(v.source_url,'') ILIKE '%' || $1 || '%' OR v.id ILIKE '%' || $1 || '%')
        AND (NOT $2::boolean OR v.current_version>0)
      ORDER BY (latest.id IS NULL), COALESCE(latest.created_at,v.registered_at) DESC, v.id
      LIMIT $3 OFFSET $4`, [query, onlySummarized, limit, offset]);
    res.json({ mode: 'mock', items: rows.map(publicVideo), limit, offset });
  });

  app.get('/videos/:video_id/versions', async (req, res) => {
    const { rows: [video] } = await pool.query(`SELECT ${VIDEO_COLUMNS} FROM videos v WHERE v.id=$1`, [req.params.video_id]);
    if (!video) return res.status(404).json({ error: 'video_not_found', video_id: req.params.video_id });
    const { rows: versions } = await pool.query(`SELECT j.id AS job_id,j.video_id,j.version,j.status,j.message_id,j.correlation_id,
      j.last_error_type,j.created_at,j.done_at,s.content AS summary,COALESCE(j.options->>'mode','mock') AS llm_mode,
      j.input_source_url AS source_url
      FROM jobs j LEFT JOIN summaries s ON s.job_id=j.id WHERE j.video_id=$1 ORDER BY j.version DESC`, [video.id]);
    res.json({ video: publicVideo({ ...video, latest_mode: versions[0]?.llm_mode || 'mock' }), versions: versions.map((v) => ({ ...v, is_simulated: v.llm_mode !== 'real' })) });
  });
}
