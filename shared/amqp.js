import amqp from 'amqplib';
import { assertTopology } from './topology.js';

// QĐ-07: tự viết lớp kết nối lại, KHÔNG đệm message trong RAM khi mất kết nối.
// amqplib không tự nối lại. Khi broker dừng (F6), `ready` = false và API trả 503 ngay;
// lớp này nối lại nền theo nhịp 1 s, 2 s, 4 s… tối đa 10 s, mỗi lần nối lại thì khai báo lại topology.
export class Broker {
  constructor({ url, name, delays, log, onReady }) {
    this.url = url;
    this.name = name;
    this.delays = delays;
    this.log = log;
    this.onReady = onReady; // worker dùng để gọi prefetch + consume trên channel mới
    this.conn = null;
    this.ch = null;
    this.backoff = 1000;
    this.connecting = false;
    this.stopped = false;
  }

  get ready() {
    return this.ch !== null;
  }

  start() {
    this.#connect();
  }

  async stop() {
    this.stopped = true;
    await this.conn?.close().catch(() => {});
  }

  async #connect() {
    if (this.stopped || this.connecting) return;
    this.connecting = true;
    let conn = null;
    try {
      conn = await amqp.connect(this.url, { clientProperties: { connection_name: this.name } });
      conn.on('error', (err) => this.log('AMQP_CONNECTION_ERROR', { error: err.message }));
      conn.on('close', () => {
        if (this.conn !== conn) return;
        this.conn = null;
        this.ch = null;
        this.log('AMQP_DISCONNECTED', { retry_in_ms: this.backoff });
        this.#schedule();
      });

      // ConfirmChannel: mỗi lần publish đều chờ broker xác nhận đã lưu (publisher confirm).
      const ch = await conn.createConfirmChannel();
      ch.on('error', (err) => this.log('AMQP_CHANNEL_ERROR', { error: err.message }));
      ch.on('close', () => {
        if (this.ch !== ch) return;
        this.ch = null;
        conn.close().catch(() => {}); // đóng luôn kết nối để đi lại đường nối lại sạch sẽ
      });

      await assertTopology(ch, this.delays);
      this.conn = conn;
      if (this.onReady) await this.onReady(ch);
      this.ch = ch;
      this.backoff = 1000;
      this.log('AMQP_CONNECTED');
    } catch (err) {
      this.log('AMQP_CONNECT_FAILED', { error: err.message, retry_in_ms: this.backoff });
      if (conn && this.conn !== conn) await conn.close().catch(() => {});
      if (this.conn === null) this.#schedule();
    } finally {
      this.connecting = false;
    }
  }

  #schedule() {
    if (this.stopped) return;
    const delay = this.backoff;
    this.backoff = Math.min(this.backoff * 2, 10000);
    setTimeout(() => this.#connect(), delay).unref?.();
  }

  // Publish JSON lên queue và chờ publisher confirm. Không có kết nối thì ném lỗi ngay, không xếp hàng chờ.
  async publishJson(queue, payload, options, timeoutMs) {
    if (!this.ch) throw new Error('broker chưa sẵn sàng (không có kết nối)');
    return publishConfirm(this.ch, queue, Buffer.from(JSON.stringify(payload)), options, timeoutMs);
  }
}

// Gửi một message persistent và chờ broker xác nhận. Quá thời gian thì reject.
export function publishConfirm(ch, queue, content, options, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`không nhận được publisher confirm sau ${timeoutMs} ms`));
    }, timeoutMs);
    try {
      ch.sendToQueue(queue, content, { persistent: true, contentType: 'application/json', ...options }, (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (err) reject(err instanceof Error ? err : new Error('broker từ chối message (nack)'));
        else resolve();
      });
    } catch (err) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    }
  });
}
