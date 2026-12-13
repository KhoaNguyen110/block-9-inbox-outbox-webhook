import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' })
  .split('\0').filter((name) => name && name !== 'CHECKSUMS.sha256').sort();
const rows = [];
for (const name of files) {
  const hash = createHash('sha256').update(await readFile(name)).digest('hex');
  rows.push(`${hash}  ${name}`);
}
await writeFile('CHECKSUMS.sha256', rows.join('\n') + '\n');
console.log(`Checksums: ${rows.length} source and evidence files (ignored runtime excluded)`);
