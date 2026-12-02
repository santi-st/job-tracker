// Run it: docker compose exec notifier node examples/event-loop-order.ts
//
// Before running it, write down the order you expect the labels to print in.
// docs/event-loop.md explains the result step by step.
import { readFile } from 'node:fs';

const log = (label: string) => console.log(label);

log('sync: the module starts running');

setTimeout(() => log('timer: setTimeout(0)'), 0);

Promise.resolve().then(() => log('microtask: promise .then'));

process.nextTick(() => log('nextTick'));

(async () => {
  log('sync: an async function runs synchronously until its first await');
  await null;
  log('microtask: the code after the await');
})();

// Real I/O: the OS reads the file while JavaScript keeps going. The callback is queued
// when the read is done.
readFile(import.meta.filename, () => {
  log('I/O callback: the file was read');
  // Inside an I/O callback the order of these two is guaranteed: the "check" phase
  // (setImmediate) comes right after I/O; timers wait for the next turn of the loop.
  setTimeout(() => log('timer scheduled from I/O'), 0);
  setImmediate(() => log('setImmediate scheduled from I/O'));
});

// Blocking: a timer due in 10 ms can't fire while synchronous code keeps the only
// thread busy. It fires late, once the loop gets the thread back.
const scheduledAt = performance.now();
setTimeout(() => {
  const late = Math.round(performance.now() - scheduledAt);
  log(`timer due in 10 ms fired after ${late} ms (it waited for the busy loop)`);
}, 10);
const busyUntil = performance.now() + 200;
while (performance.now() < busyUntil) {
  // 200 ms of pure CPU: no request, timer or callback can run meanwhile.
}

log('sync: the module finished; only now does the event loop take over');
