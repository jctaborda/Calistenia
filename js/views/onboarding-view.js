import { renderHeader } from '../components/header.js';
import { getState, updateState } from '../services/state.js';
import { ValidationService } from '../services/validation.js';
import { t } from '../i18n.js';
import { show } from '../services/toast-service.js';

export function renderOnboardingView() {
  const main = document.getElementById('app');
  main.innerHTML =
    renderHeader() +
    `
    <div class="card">
      <h1>${t('onboarding.welcome')}</h1>
      <form id="onboarding-form" class="onboarding-form">
        <div class="form-group">
          <label for="onboarding-name">${t('onboarding.name_label')} <input type="text" id="onboarding-name" name="name" required maxlength="50" title="${t('onboarding.name_title')}"></label>
        </div>
        <div class="form-group" style="margin-top: 1rem;">
          <label for="onboarding-level">${t('onboarding.fitness_level')}
            <select id="onboarding-level" name="level" required>
              <option value="beginner">${t('difficulty.beginner')}</option>
              <option value="intermediate">${t('difficulty.intermediate')}</option>
              <option value="advanced">${t('difficulty.advanced')}</option>
            </select>
          </label>
        </div>
        <button class="btn" type="submit">${t('onboarding.get_started')}</button>
      </form>
    </div>
  `;
  const form = main.querySelector('#onboarding-form');
  if (form) {
    const handleOnboardingSubmit = (e) => {
      e.preventDefault();
      const formData = new FormData(form);

      // Validate name input using user-specific validation (allows single chars)
      const rawName = formData.get('name');
      const nameValidation = ValidationService.validateUserName(rawName);
      if (!nameValidation.valid) {
        show(nameValidation.error, 'error');
        return;
      }

      // Sanitize name to prevent XSS
      const name = ValidationService.sanitizeText(rawName);

      const user = {
        name: name,
        level: formData.get('level'), // Now uses lowercase IDs matching difficulty data
        onboardingCompleted: true,
      };
      
      // Merge with existing user data instead of replacing (safer for re-runs)
      const currentState = getState();
      const existingUser = currentState.user || {};
      const mergedUser = { ...existingUser, ...user };
      
      updateState({ user: mergedUser });
      window.location.hash = '#home';
    };

    form.addEventListener('submit', handleOnboardingSubmit);
    main._handleOnboardingSubmit = handleOnboardingSubmit;
    main._currentViewCleanup = () => {
      form.removeEventListener('submit', main._handleOnboardingSubmit);
      delete main._handleOnboardingSubmit;
    };
  }
}

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderOnboardingView };
