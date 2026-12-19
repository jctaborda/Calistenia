import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NotificationService } from '../../js/services/notification-service.js';

let originalNotificationDescriptor;

function mockNotification(permission = 'default', requestPermission = vi.fn()) {
  const MockNotification = vi.fn();
  MockNotification.permission = permission;
  MockNotification.requestPermission = requestPermission;
  Object.defineProperty(window, 'Notification', {
    value: MockNotification,
    configurable: true,
    writable: true,
  });
  return { MockNotification, requestPermission };
}

describe('NotificationService', () => {
  beforeEach(() => {
    originalNotificationDescriptor = Object.getOwnPropertyDescriptor(window, 'Notification');
  });

  afterEach(() => {
    if (originalNotificationDescriptor) {
      Object.defineProperty(window, 'Notification', originalNotificationDescriptor);
    } else {
      delete window.Notification;
    }
  });

  it('requests permission while state is default and updates permission', async () => {
    let MockNotification;
    const request = vi.fn(async () => {
      MockNotification.permission = 'granted';
      return 'granted';
    });
    ({ MockNotification } = mockNotification('default', request));
    const service = new NotificationService();

    expect(service.permission).toBe('default');
    expect(service.areNotificationsEnabled()).toBe(false);

    const result = await service.requestPermission();

    expect(request).toHaveBeenCalledTimes(1);
    expect(result).toBe('granted');
    expect(service.permission).toBe('granted');
    expect(service.areNotificationsEnabled()).toBe(true);
  });

  it('does not re-prompt when permission is already granted or denied', async () => {
    const request = vi.fn().mockResolvedValue('granted');
    mockNotification('granted', request);
    const service = new NotificationService();

    expect(await service.requestPermission()).toBe('granted');
    expect(request).not.toHaveBeenCalled();
    expect(service.areNotificationsEnabled()).toBe(true);

    mockNotification('denied', request);
    const deniedService = new NotificationService();
    expect(await deniedService.requestPermission()).toBe('denied');
    expect(request).not.toHaveBeenCalled();
    expect(deniedService.areNotificationsEnabled()).toBe(false);
  });

  it('refreshes permission from the browser in areNotificationsEnabled()', () => {
    mockNotification('default');
    const service = new NotificationService();
    expect(service.areNotificationsEnabled()).toBe(false);

    window.Notification.permission = 'granted';
    expect(service.areNotificationsEnabled()).toBe(true);
    expect(service.permission).toBe('granted');
  });

  it('handles unsupported browsers and rejected permission requests safely', async () => {
    delete window.Notification;
    const unsupported = new NotificationService();
    expect(await unsupported.requestPermission()).toBe('not_supported');
    expect(unsupported.areNotificationsEnabled()).toBe(false);

    const request = vi.fn().mockRejectedValue(new Error('blocked'));
    mockNotification('default', request);
    const rejectingService = new NotificationService();
    expect(await rejectingService.requestPermission()).toBe('denied');
    expect(rejectingService.permission).toBe('denied');
  });
});
