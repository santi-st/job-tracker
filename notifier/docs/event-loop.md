# The event loop, with this service's code

How Node runs the notifier, explained with the code in `src/`. Coming from Python: it's the same model as `asyncio` (the API's worker and FastAPI's `async def` endpoints), not the one Django uses.

## The short version

- Your JavaScript runs on **one thread**. While a function is running, nothing else in the process runs: no other request, no timer, no callback.
- Waiting is not running. Reading a file, waiting for a socket or for a timer happens outside your code (in the operating system, or in libuv's small thread pool). When it's done, a callback is **queued**.
- The **event loop** takes the next queued callback and runs it, to the end, then takes the next one. The process stays alive while something can still queue a callback (a listening server, a pending timer, an open socket).
- `await` is how a function says "I'm waiting, run something else meanwhile". When the awaited promise settles, the rest of the function is queued.

So Node handles many requests at once **because they mostly wait**. A request that keeps the CPU busy stops every other request until it finishes.

## The order things run in

[`examples/event-loop-order.ts`](../examples/event-loop-order.ts) schedules the same kind of work in several ways. Before running it, write down the order you expect:

```bash
docker compose exec notifier node examples/event-loop-order.ts
```

The output (the same on every run, Node 24):

```
sync: the module starts running
sync: an async function runs synchronously until its first await
sync: the module finished; only now does the event loop take over
microtask: promise .then
microtask: the code after the await
nextTick
timer: setTimeout(0)
timer due in 10 ms fired after 201 ms (it waited for the busy loop)
I/O callback: the file was read
setImmediate scheduled from I/O
timer scheduled from I/O
```

Step by step:

1. **All the synchronous code runs first**, top to bottom, including the start of the async function: `async` doesn't make a function run "later", only its part after the first `await`. Nothing that was scheduled can interrupt it.
2. **Then the microtasks**: promise callbacks and the code after an `await`. They run as soon as the current piece of code ends, before the loop moves on to anything else.
3. **`process.nextTick` ran after the promises here, which surprises most people.** Tutorials say nextTick comes first, and it does in CommonJS. But the notifier uses ES modules (`"type": "module"` in `package.json`), and an ES module is evaluated inside a microtask itself, so the promise callbacks queued during it run before Node gets to the nextTick queue. Try both: `node -e "…"` (CommonJS) and `node --input-type=module -e "…"` with a `.then` and a `nextTick` give opposite orders. The lesson isn't the rule; it's to never depend on the order between nextTick and promises.
4. **Timers.** `setTimeout(fn, 0)` means "not before 0 ms", not "now": it waits for the microtasks and for its turn in the loop. The 10 ms timer fired after **201 ms**: the `while` loop held the thread for 200 ms, and a timer can't interrupt running code. That delay is exactly what a CPU-heavy request would do to every other request.
5. **I/O callbacks.** The file was read during the busy loop, but its callback had to wait its turn too.
6. **`setImmediate` vs `setTimeout(0)`.** Scheduled from inside an I/O callback, `setImmediate` always runs first: the loop's "check" phase comes right after I/O, and timers wait for the next turn. At the top level of a module their order isn't guaranteed, which is why the example only compares them inside the callback.

## In this service

### `app.listen()` returns at once — `src/index.ts`

`app.listen(port, callback)` asks the OS to open the socket and returns immediately; the "listening" log comes later, as a callback. The process doesn't end after the last line of `index.ts` because a listening server keeps the event loop alive. Each incoming request is one more callback in the queue.

### `await` frees the thread — `src/controllers/notify.controller.ts`

```ts
const notification = await service.notify(req.body);
```

While `notify` waits (today it only logs, but a real email provider would be a network call), the controller is suspended and the loop serves other requests. When the promise settles, the rest of the handler is queued as a microtask.

If the promise rejects, the error comes out of the `await` like a thrown exception. Express 5 catches a rejected promise from an `async` handler and sends it to `errorHandler` (Express 4 didn't: the request would hang). `tests/routes/notify.routes.test.ts` checks it: a service that rejects gives a 500.

### Events instead of waiting — `src/middlewares/requestLogger.ts`

The logger needs the final status and the duration, but when it runs the handler hasn't even started. It can't wait: `next()` returns right away, long before an async handler finishes. So it subscribes to an event:

```ts
res.once('finish', () => logger.info({ ... }, 'request'));
next();
```

`res` is an **EventEmitter**, like most of Node's I/O objects (sockets, streams, the server itself). When the response has been handed to the network it emits `'finish'`, and the event loop runs the listener. In Django you'd do the same thing after `get_response(request)` returns; in Node nothing "returns" at the end of a request, you get notified.

### A check without `await` can't be interrupted — `src/services/notification.service.ts`

The dedupe looks up the `event_id` and records it, with no `await` in between:

```ts
const previous = sent.get(event.event_id);
if (previous) { ... return previous; }
// ...
sent.set(event.event_id, notification);
```

Two requests with the same id can't both get past the check: a function only gives up the thread at an `await`, and there's none between the `get` and the `set`. Put an `await` there (a real email send, say) and the second request could run in that gap and send the same reminder twice. With threads (Django with several workers) you'd need a lock for this; here the rule is "no await between the check and the write". `asyncio` has exactly the same rule.

### Ending the process — `src/lifecycle.ts`

On `SIGTERM`, `server.close()` stops accepting connections and calls back once the requests in flight finish. There's **no `process.exit(0)`**: once the server is closed, nothing is left that could queue a callback, so Node ends by itself, with code 0.

The shutdown deadline is a timer, and a pending timer keeps the loop alive, which would hold the process for 8 more seconds after a clean close. `unref()` tells Node not to count it:

```ts
setTimeout(() => { ...; exit(1); }, timeoutMs).unref();
```

If a request never ends, the timer fires and forces the exit; if everything closes first, the process ends without waiting for it.

### An error nobody handles — `src/lifecycle.ts`

A rejected promise that nobody awaits or catches has no code path to go back to. Since Node 15, Node treats it as an uncaught exception and crashes. The notifier listens for `uncaughtException` (an unhandled rejection arrives there too, with `origin: 'unhandledRejection'`), logs it as one JSON line and exits with code 1, and Docker starts a fresh process (`restart: unless-stopped`). It doesn't try to keep going: after an unexpected error, nobody knows what state the process is in.

### What would block it here

Anything synchronous and long. In this service:

- `express.json({ limit: '100kb' })`: `JSON.parse` is synchronous. Without a limit, a 50 MB body would freeze every other request while it's parsed. Over the limit, the request is rejected with 413 before parsing.
- `timingSafeEqual` in `requireInternalToken.ts` is synchronous too, but it compares a few bytes: microseconds.
- zod validation is synchronous and proportional to the body, which is capped by the same limit.

CPU-heavy work (image resizing, big reports, password hashing with a high cost) belongs in a worker thread or another process, not in a request handler.

## Compared with Python

| | Node (this service) | Python `asyncio` (FastAPI `async def`, the API's worker) | Django (WSGI) |
|---|---|---|---|
| Threads running your code | one | one per event loop | one per request (or one process per request) |
| Where a request gives up the CPU | at each `await` | at each `await` | never needs to: the OS switches threads |
| Blocking call (CPU or sync I/O) | freezes every request | freezes every request | freezes only its own request |
| Check-then-write race | only across an `await` | only across an `await` | anywhere, between threads: needs a lock or a DB constraint |

The API's worker (`api/app/worker.py`) uses the same ideas as this service: it waits on an `asyncio.Event` with a timeout instead of `sleep`, so a `SIGTERM` can wake it up, exactly like the shutdown deadline above but the other way around.

## Check yourself

Try to answer before opening each one.

<details>
<summary>1. If <code>notify()</code> took 2 seconds of CPU (a busy loop), what would happen to the other requests during those 2 seconds? And if it took 2 seconds waiting for an HTTP response?</summary>

With CPU: they all wait. Nothing else runs on the thread, not even the request logger's `'finish'` callbacks. Waiting on HTTP: the other requests are served normally, because `await` gives the thread back while the socket waits.
</details>

<details>
<summary>2. The request logger subscribes to <code>'finish'</code> and calls <code>next()</code>. Why not <code>await next()</code> and log afterwards?</summary>

`next()` doesn't return a promise of "the request is done": it starts the next middleware and returns as soon as that one gives up the thread (at its first `await`, or when it ends). The only reliable signal that the response is complete is the `'finish'` event.
</details>

<details>
<summary>3. Someone adds <code>await sendEmail(...)</code> to <code>notify()</code>, between the dedupe check and <code>sent.set(...)</code>. What breaks, and how do you fix it?</summary>

Two requests with the same `event_id` can both pass the check while the first is awaiting the email, so the reminder is sent twice. Fix: record the id (`sent.set`) before the `await`, and remove it if the send fails.
</details>

<details>
<summary>4. Why does the shutdown timer need <code>unref()</code>, if the clean path doesn't call <code>process.exit()</code> anyway?</summary>

Precisely because it doesn't: the process only ends when nothing is left in the loop. A normal (ref'd) timer is something left, so a clean shutdown would wait the full 8 seconds for it. `unref()` makes the timer not count.
</details>

<details>
<summary>5. What's printed first, and why? <code>setTimeout(() =&gt; log('timeout'), 0); Promise.resolve().then(() =&gt; log('promise'));</code></summary>

`promise`: microtasks run as soon as the current code ends, before the loop moves on to timers. `setTimeout(…, 0)` means "at the timers phase, not before 0 ms".
</details>

<details>
<summary>6. In Django you wouldn't think twice about a synchronous <code>requests.get()</code> in a view. Why is the equivalent a problem in Node?</summary>

In Django each request has its own thread (or process), so a blocking call only blocks that request. Node has one thread for all of them: a synchronous network call would freeze the whole service until it returns. That's why Node's I/O APIs are asynchronous by default.
</details>
