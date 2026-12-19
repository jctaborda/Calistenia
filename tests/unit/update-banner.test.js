import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setupSWUpdateListeners } from '../../js/components/update-banner.js';

describe('Update banner service worker flow', () => {
  let originalServiceWorkerDescriptor;

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '';
    originalServiceWorkerDescriptor = Object.getOwnPropertyDescriptor(
      navigator,
      'serviceWorker'
    );
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    if (originalServiceWorkerDescriptor) {
      Object.defineProperty(navigator, 'serviceWorker', originalServiceWorkerDescriptor);
    } else {
      delete navigator.serviceWorker;
    }
    document.body.innerHTML = '';
  });

  it('shows the banner for a waiting worker and posts SKIP_WAITING on reload click', async () => {
    const waitingWorker = { postMessage: vi.fn(), state: 'installed' };
    const listeners = {};
    const registration = {
      waiting: waitingWorker,
      installing: null,
      addEventListener: vi.fn(),
    };
    const fakeServiceWorker = {
      controller: {},
      addEventListener: vi.fn((type, handler) => {
        listeners[type] = handler;
      }),
      ready: Promise.resolve(registration),
      getRegistration: vi.fn().mockResolvedValue(registration),
    };
    Object.defineProperty(navigator, 'serviceWorker', {
      value: fakeServiceWorker,
      configurable: true,
    });

    setupSWUpdateListeners();
    await Promise.resolve();
    await Promise.resolve();

    const banner = document.getElementById('update-banner');
    expect(banner).toBeTruthy();

    banner.querySelector('#update-banner-reload').click();

    expect(waitingWorker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  });
});
