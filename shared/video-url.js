import { createHash } from 'node:crypto';
import { isIP } from 'node:net';

const YOUTUBE = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export class VideoInputError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = 'VideoInputError';
    this.code = code;
    this.status = status;
  }
}

function privateHost(host) {
  const name = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (name === 'localhost' || name.endsWith('.localhost') || name.endsWith('.local')) return true;
  if (isIP(name) === 4) {
    const [a, b] = name.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  if (isIP(name) === 6) return name === '::' || name === '::1' || /^(fc|fd|fe[89ab])/.test(name) || name.startsWith('::ffff:');
  return !name.includes('.');
}

export function youtubeVideoId(value) {
  let url;
  try { url = new URL(value); } catch { return null; }
  let id;
  if (url.hostname === 'youtu.be' || url.hostname === 'www.youtu.be') id = url.pathname.split('/')[1];
  else if (YOUTUBE.has(url.hostname)) {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else if (/^\/(shorts|embed|live)\//.test(url.pathname)) id = url.pathname.split('/')[2];
  }
  return VIDEO_ID.test(id || '') ? id : null;
}

export function canonicalVideoUrl(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 2048) throw new VideoInputError('invalid_video_url', 'Dán một link video HTTP hoặc HTTPS hợp lệ (tối đa 2048 ký tự).');
  let url;
  try { url = new URL(value.trim()); } catch { throw new VideoInputError('invalid_video_url', 'Link video không hợp lệ.'); }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || privateHost(url.hostname)) {
    throw new VideoInputError('invalid_video_url', 'Dùng link HTTP/HTTPS công khai, không kèm tài khoản hay địa chỉ nội bộ.');
  }
  const id = youtubeVideoId(url.href);
  if (id) return `https://www.youtube.com/watch?v=${id}`;
  if (YOUTUBE.has(url.hostname) || ['youtu.be', 'www.youtu.be'].includes(url.hostname)) {
    throw new VideoInputError('invalid_video_url', 'Cần link của một video YouTube, không phải kênh hoặc playlist.');
  }
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) if (/^utm_/i.test(key) || ['fbclid', 'gclid'].includes(key)) url.searchParams.delete(key);
  url.searchParams.sort();
  return url.href;
}

export const videoIdForUrl = (url) => `LINK_${createHash('sha256').update(url).digest('hex').slice(0, 24)}`;

export function registrationInput(body) {
  const sourceUrl = canonicalVideoUrl(body?.source_url ?? body?.url);
  if (body?.title !== undefined && (typeof body.title !== 'string' || body.title.trim().length > 300)) {
    throw new VideoInputError('invalid_title', 'Tiêu đề phải là chuỗi tối đa 300 ký tự.');
  }
  const transcript = readTranscript(body?.transcript);
  const url = new URL(sourceUrl);
  const title = body?.title?.trim() || (youtubeVideoId(sourceUrl) ? `YouTube ${youtubeVideoId(sourceUrl)}` : `${url.hostname}${url.pathname === '/' ? '' : url.pathname}`.slice(0, 200));
  return { videoId: videoIdForUrl(sourceUrl), sourceUrl, title,
    sourceKind: transcript ? 'transcript' : 'demo_link',
    transcript: transcript || `[Mô phỏng] Chưa tải nội dung video từ link. Video được lưu để thực hành xử lý bất đồng bộ: ${title}.` };
}

export function readTranscript(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > 50000) throw new VideoInputError('invalid_transcript', 'Bản chép lời phải là chuỗi tối đa 50.000 ký tự.');
  return value.trim() || null;
}
