import { describe, it, expect, beforeEach, vi } from 'vitest';
import installPromptService from '../../js/services/install-prompt-service.js';

describe('InstallPromptService error handling', () => {
  beforeEach(() => {
    localStorage.clear();
    installPromptService.reset();
  });

  it('logs and resolves false if showing the install prompt throws', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    installPromptService.deferredPrompt = {
      prompt: () => {
        throw new Error('prompt unavailable');
      },
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    };
    vi.spyOn(installPromptService, 'waitForUserChoice').mockResolvedValue('accepted');

    const result = await installPromptService.showInstallPrompt();

    expect(result).toBe(false);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
