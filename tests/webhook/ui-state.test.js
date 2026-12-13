import test from 'node:test';
import assert from 'node:assert/strict';
import { stepStates, timelineInOrder } from '../../webhook/ui/view-model.js';
test('F5 may PASS with rejected requests, without pretending worker/projection succeeded', () => {
  const states=stepStates({sender:{jobs:[{job_id:'J42',status:'DONE'}],outbox:[]},receiver:{inbox:[],video_summaries:[]}},[{url:'/webhooks/summaries',status:401}]);
  assert.equal(states['receiver-api'].state,'error');
  assert.equal(states.worker.state,'idle'); assert.equal(states.projection.state,'idle');
});
test('F10 intermediate snapshot distinguishes durable delivery from processing', () => {
  const states=stepStates({sender:{outbox:[{event_id:'E42',status:'DELIVERED'}],attempts:[{outcome:'ACKNOWLEDGED',http_status:202}]},receiver:{inbox:[{event_id:'E42',status:'RECEIVED'}],video_summaries:[]}});
  assert.equal(states.outbox.state,'success');assert.equal(states.inbox.state,'warn');assert.equal(states.worker.state,'idle');
});
test('timeline sorts actual timestamps and keeps red crash after green recovery', () => {
  const timeline=timelineInOrder([{at:'2026-11-19T00:00:02Z',status:'SUCCESS',type:'process_start'}, {at:'2026-11-19T00:00:01Z',status:'ERROR',type:'process_kill'}]);
  assert.deepEqual(timeline.map(x=>x.status),['ERROR','SUCCESS']);
});
