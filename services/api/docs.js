import { readFileSync } from 'node:fs';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';

export function mountDocs(app) {
  const loadSpec = (file) => YAML.parse(readFileSync(new URL(`../../docs/${file}`, import.meta.url), 'utf8'));
  const apiSpec = loadSpec('openapi.yaml');
  const mockSpec = loadSpec('openapi-mock-llm.yaml');
  app.get('/openapi.json', (_req, res) => res.json(apiSpec));
  app.get('/openapi-mock-llm.json', (_req, res) => res.json(mockSpec));
  // serveFiles generates swagger-ui-init.js independently from setup's HTML.
  // Both must receive the same options, including a string URL fallback.
  const options = {
    customSiteTitle: 'Block 8 · API docs',
    explorer: true,
    swaggerOptions: {
      url: '/openapi.json',
      urls: [
        { url: '/openapi.json', name: 'API (cổng 3000)' },
        { url: '/openapi-mock-llm.json', name: 'mock-llm (cổng 4000)' },
      ],
    },
  };
  app.use('/docs', swaggerUi.serveFiles(null, options), swaggerUi.setup(null, options));
}
