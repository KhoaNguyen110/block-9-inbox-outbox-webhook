// Log dạng JSON Lines ra stdout: mỗi sự kiện một dòng JSON.
// Docker gom stdout của từng container (`docker compose logs`); ELK, Loki hay CloudWatch đọc được định dạng này
// mà không phải đổi code. Mọi dòng liên quan tới một yêu cầu đều mang `correlation_id` để nối log API → worker.
export function createLogger(service) {
  return function log(event, fields = {}) {
    const record = { ts: new Date().toISOString(), svc: service, event };
    for (const [k, v] of Object.entries(fields)) {
      if (v !== undefined && v !== null && v !== '') record[k] = v;
    }
    console.log(JSON.stringify(record));
  };
}
