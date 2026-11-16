// Log một dòng, dạng "giờ dịch-vụ SỰ_KIỆN khóa=giá-trị …", dễ đọc khi demo và dễ grep trong script.
export function createLogger(service) {
  return function log(event, fields = {}) {
    const parts = Object.entries(fields)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${k}=${typeof v === 'string' && /\s/.test(v) ? JSON.stringify(v) : v}`);
    console.log(`${new Date().toISOString()} ${service} ${event}${parts.length ? ' ' + parts.join(' ') : ''}`);
  };
}
