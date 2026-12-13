import { scenarios } from '../scripts/webhook/scenarios.js';
import { startDemoRun, readRun, readLatestRun } from '../scripts/webhook/demo-runner.js';
import { mountManualApi } from './manual-api.js';

export function mountDemoApi(server) {
  // Child sender processes are the kill targets of the harness, never controllers.
  if (process.env.WEBHOOK_DEMO_CHILD === '1') return;
  mountManualApi(server);
  server.get('/admin/demo/scenarios', (_req, res) => res.json({ scenarios }));
  server.get('/admin/demo/runs/latest', async (_req, res) => res.json({ run: await readLatestRun() }));
  server.get('/admin/demo/runs/:run_id', async (req, res) => {
    const run = await readRun(req.params.run_id);
    res.status(run ? 200 : 404).json(run || { error: 'RUN_NOT_FOUND' });
  });
  server.post('/admin/demo/runs', async (req, res) => {
    try { res.status(202).json(await startDemoRun(req.body?.scenario_id)); }
    catch (error) { res.status(error.status || 503).json({ error: error.message, run_id: error.run_id }); }
  });
}
