// Tài liệu API phải khớp code: thêm route mà quên tài liệu (hoặc ngược lại) thì test đỏ. Không cần Docker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import YAML from 'yaml';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const spec = (file) => YAML.parse(read(`docs/${file}`));

// Đọc route khai báo trong code: app.get('/x/:id', …) → "GET /x/{id}". Bỏ route phục vụ chính tài liệu.
function routesInCode(file) {
  const out = new Set();
  for (const [, method, path] of read(file).matchAll(/app\.(get|post|put|patch|delete)\(\s*'([^']+)'/g)) {
    if (path.startsWith('/openapi')) continue;
    out.add(`${method.toUpperCase()} ${path.replace(/:(\w+)/g, '{$1}')}`);
  }
  return out;
}
function routesInSpec(doc) {
  const out = new Set();
  for (const [path, item] of Object.entries(doc.paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) if (item[method]) out.add(`${method.toUpperCase()} ${path}`);
  }
  return out;
}
const diff = (a, b) => [...a].filter((x) => !b.has(x)).sort();

for (const [name, file, doc] of [
  ['API', 'services/api/index.js', 'openapi.yaml'],
  ['mock-llm', 'services/mock-llm/index.js', 'openapi-mock-llm.yaml'],
]) {
  test(`OpenAPI · mọi route của ${name} có trong ${doc} và ngược lại`, () => {
    const code = routesInCode(file);
    const documented = routesInSpec(spec(doc));
    assert.ok(code.size >= 5, `đọc được quá ít route từ ${file}`);
    assert.deepEqual(diff(code, documented), [], 'route có trong code nhưng thiếu trong tài liệu');
    assert.deepEqual(diff(documented, code), [], 'route có trong tài liệu nhưng không có trong code');
  });

  test(`OpenAPI · mọi operation của ${name} có operationId, summary, responses`, () => {
    const doc_ = spec(doc);
    assert.equal(doc_.openapi, '3.1.0');
    for (const [path, item] of Object.entries(doc_.paths)) {
      for (const [method, op] of Object.entries(item)) {
        assert.ok(op.operationId, `${method} ${path} thiếu operationId`);
        assert.ok(op.summary, `${method} ${path} thiếu summary`);
        assert.ok(op.responses && Object.keys(op.responses).length, `${method} ${path} thiếu responses`);
      }
    }
  });
}

test('OpenAPI · schema SummarizeVideo khớp đúng các trường message mà API publish', () => {
  const block = read('services/api/index.js').match(/const message = \{([\s\S]*?)\};/)[1];
  const fieldsInCode = [...block.matchAll(/^\s*(\w+):/gm)].map((m) => m[1]).sort();
  const fieldsInSpec = Object.keys(spec('openapi.yaml').components.schemas.SummarizeVideo.properties).sort();
  assert.deepEqual(fieldsInCode, fieldsInSpec);
});
