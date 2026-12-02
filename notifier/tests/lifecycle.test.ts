import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Logger } from '../src/config/logger.ts';
import { createFatalHandler, createShutdown } from '../src/lifecycle.ts';

const TIMEOUT_MS = 5000;

function makeLogger() {
  return { info: vi.fn(), error: vi.fn(), fatal: vi.fn() } as unknown as Logger;
}

// A server whose close() finishes only when the test says so, like one that still has a
// request in flight.
function makeServer() {
  let finishClose: () => void = () => {};
  const server = {
    close: vi.fn((callback: () => void) => {
      finishClose = callback;
    }),
  };
  return { server, finishClose: () => finishClose() };
}

function makeShutdown() {
  const logger = makeLogger();
  const exit = vi.fn();
  const { server, finishClose } = makeServer();
  const shutdown = createShutdown({ server, logger, exit, timeoutMs: TIMEOUT_MS });
  return { shutdown, server, finishClose, logger, exit };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('shutdown', () => {
  it('stops accepting connections', () => {
    const { shutdown, server } = makeShutdown();

    shutdown('SIGTERM');

    expect(server.close).toHaveBeenCalledOnce();
  });

  it('logs once the server is closed, and leaves the exit to the event loop', () => {
    // No process.exit(0): with the server closed nothing is left in the event loop, so
    // Node ends by itself with code 0.
    const { shutdown, finishClose, logger, exit } = makeShutdown();

    shutdown('SIGTERM');
    finishClose();

    expect(logger.info).toHaveBeenLastCalledWith('stopped');
    expect(exit).not.toHaveBeenCalled();
  });

  it('forces the exit if the server takes longer than the deadline', () => {
    vi.useFakeTimers();
    const { shutdown, logger, exit } = makeShutdown();

    shutdown('SIGTERM');
    vi.advanceTimersByTime(TIMEOUT_MS);

    expect(logger.error).toHaveBeenCalledWith({ timeoutMs: TIMEOUT_MS }, 'shutdown timed out, forcing exit');
    expect(exit).toHaveBeenCalledWith(1);
  });

  it('does not force anything before the deadline', () => {
    vi.useFakeTimers();
    const { shutdown, exit } = makeShutdown();

    shutdown('SIGTERM');
    vi.advanceTimersByTime(TIMEOUT_MS - 1);

    expect(exit).not.toHaveBeenCalled();
  });

  it('does not keep the process alive just to wait for the deadline', () => {
    // An unref'd timer: once the server closes, Node doesn't wait for it to fire.
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
    const { shutdown } = makeShutdown();

    shutdown('SIGTERM');

    const timer = setTimeoutSpy.mock.results[0]?.value as NodeJS.Timeout;
    expect(timer.hasRef()).toBe(false);
    clearTimeout(timer);
  });

  it('ignores a second signal while already shutting down', () => {
    // Ctrl+C twice, or SIGINT from nodemon followed by SIGTERM from Docker.
    const { shutdown, server } = makeShutdown();

    shutdown('SIGINT');
    shutdown('SIGTERM');

    expect(server.close).toHaveBeenCalledOnce();
  });
});

describe('fatal error handler', () => {
  it('logs the error with where it came from', () => {
    const logger = makeLogger();
    const error = new Error('boom');

    createFatalHandler(logger, vi.fn())(error, 'unhandledRejection');

    expect(logger.fatal).toHaveBeenCalledWith({ err: error, origin: 'unhandledRejection' }, 'fatal error, exiting');
  });

  it('exits with code 1', () => {
    // After an error nobody handled, the process state is unknown: better to restart.
    const exit = vi.fn();

    createFatalHandler(makeLogger(), exit)(new Error('boom'), 'uncaughtException');

    expect(exit).toHaveBeenCalledWith(1);
  });
});
