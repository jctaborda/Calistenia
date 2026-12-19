import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import vm from 'vm';

const __dirname = dirname(fileURLToPath(import.meta.url));
const swSource = readFileSync(join(__dirname, '../../sw.js'), 'utf8');

function loadPushHandler() {
  const listeners = {};
  const showNotification = vi.fn().mockResolvedValue(undefined);

  const context = {
    console,
    setTimeout,
    clearTimeout,
    URL,
    self: {
      addEventListener: vi.fn((type, handler) => {
        listeners[type] = handler;
      }),
      registration: { showNotification },
      clients: {},
      skipWaiting: vi.fn(),
    },
    caches: {
      keys: vi.fn().mockResolvedValue([]),
      match: vi.fn(),
      open: vi.fn(),
      delete: vi.fn(),
    },
  };

  vm.createContext(context);
  vm.runInContext(swSource, context);

  return { pushHandler: listeners.push, showNotification };
}

describe('Service Worker push handler', () => {
  let pushHandler;
  let showNotification;

  beforeEach(() => {
    ({ pushHandler, showNotification } = loadPushHandler());
  });

  it('parses the payload once and uses its body and locale', async () => {
    const data = {
      json: vi.fn(() => ({ locale: 'es', body: 'Hora de entrenar' })),
      text: vi.fn(() => {
        throw new Error('Body has already been consumed');
      }),
    };
    const event = { data, waitUntil: vi.fn() };

    pushHandler(event);
    await event.waitUntil.mock.calls[0][0];

    expect(data.json).toHaveBeenCalledTimes(1);
    expect(data.text).not.toHaveBeenCalled();
    expect(showNotification).toHaveBeenCalledWith(
      'Calisthenics Mastery',
      expect.objectContaining({ body: 'Hora de entrenar' })
    );
  });

  it('falls back to text when the payload is not JSON', async () => {
    const data = {
      json: vi.fn(() => {
        throw new Error('Not JSON');
      }),
      text: vi.fn(() => 'Plain reminder'),
    };
    const event = { data, waitUntil: vi.fn() };

    pushHandler(event);
    await event.waitUntil.mock.calls[0][0];

    expect(showNotification).toHaveBeenCalledWith(
      'Calisthenics Mastery',
      expect.objectContaining({ body: 'Plain reminder' })
    );
  });

  it('uses the localized default when no payload is present', async () => {
    const event = { data: null, waitUntil: vi.fn() };

    pushHandler(event);
    await event.waitUntil.mock.calls[0][0];

    expect(showNotification).toHaveBeenCalledWith(
      'Calisthenics Mastery',
      expect.objectContaining({ body: 'New workout reminder!' })
    );
  });
});
