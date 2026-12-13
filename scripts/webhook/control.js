import { compose, roles, start, stop, state, alive } from './runtime.js';
import { migrate } from './migrate.js';

const [action = 'status', target] = process.argv.slice(2);
const selected = target ? [target] : roles;
if (selected.some((role) => !roles.includes(role))) throw new Error(`Choose: ${roles.join(', ')}`);
switch (action) {
  case 'up':
    console.log(await compose(['up', '-d', '--wait']));
    await migrate();
    for (const role of roles) console.log(await start(role));
    console.log('Dashboard: http://127.0.0.1:3100');
    break;
  case 'migrate': await migrate(); break;
  case 'start': for (const role of selected) console.log(await start(role)); break;
  case 'stop': for (const role of selected) console.log(await stop(role)); break;
  case 'down':
    for (const role of roles) await stop(role);
    console.log(await compose(['down']));
    break;
  case 'status':
    for (const role of roles) {
      const current = await state(role);
      console.log({ role, pid: current?.pid, running: current ? alive(current.pid) : false });
    }
    break;
  default: throw new Error('Use up | migrate | start [role] | stop [role] | status | down');
}
