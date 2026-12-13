import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalVideoUrl, videoIdForUrl, registrationInput, VideoInputError } from '../../shared/video-url.js';

test('different public YouTube URL shapes share one identity and version history', () => {
  const expected = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  const variants = ['https://youtu.be/dQw4w9WgXcQ?si=token', 'https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=42s',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ#t=4'];
  for (const url of variants) {
    assert.equal(canonicalVideoUrl(url), expected);
    assert.equal(videoIdForUrl(canonicalVideoUrl(url)), videoIdForUrl(expected));
  }
});
test('tracking parameters do not create a second video; content query and path remain meaningful', () => {
  assert.equal(canonicalVideoUrl('https://Example.com/video?id=42&utm_source=mail&b=2#part'), 'https://example.com/video?b=2&id=42');
  assert.notEqual(videoIdForUrl(canonicalVideoUrl('https://example.com/video?id=42')), videoIdForUrl(canonicalVideoUrl('https://example.com/video?id=43')));
});
test('video links reject executable schemes, credentials and internal destinations without fetching them', () => {
  for (const url of ['javascript:alert(1)', 'file:///C:/video.mp4', 'https://name:secret@example.com/video',
    'http://localhost/v', 'http://127.0.0.1/v', 'http://2130706433/v', 'http://10.0.0.1/v', 'http://[::1]/v',
    'https://www.youtube.com/channel/something', 'https://www.youtube.com/watch?list=xyz']) {
    assert.throws(() => canonicalVideoUrl(url), VideoInputError);
  }
});
test('registration labels absent content as simulated and never claims URL extraction', () => {
  const simulated = registrationInput({ source_url: 'https://example.com/video' });
  assert.equal(simulated.sourceKind, 'demo_link');
  assert.match(simulated.transcript, /Mô phỏng/);
  const supplied = registrationInput({ source_url: 'https://example.com/video', transcript: ' Nội dung người dùng cung cấp. ' });
  assert.equal(supplied.sourceKind, 'transcript');
  assert.equal(supplied.transcript, 'Nội dung người dùng cung cấp.');
  assert.equal(supplied.videoId, simulated.videoId);
  assert.throws(() => registrationInput({ source_url: 'https://example.com/video', transcript: 42 }), /chuỗi/);
});
