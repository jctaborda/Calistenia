import { describe, it, expect, beforeEach } from 'vitest';
import { ValidationService } from '../../js/services/validation.js';

describe('ValidationService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '';
  });

  it('does not reject inputs whose maxlength/minlength attribute is absent', () => {
    const input = document.createElement('input');
    input.type = 'text';
    document.body.appendChild(input);
    input.value = 'hello';

    expect(input.maxLength).toBe(-1);
    expect(input.minLength).toBe(-1);
    expect(ValidationService.validateFormField(input)).toEqual({ valid: true, error: null });
  });

  it('enforces explicit positive min/max length constraints', () => {
    const input = document.createElement('input');
    input.type = 'text';
    input.setAttribute('minlength', '3');
    input.setAttribute('maxlength', '5');
    document.body.appendChild(input);

    input.value = 'ab';
    expect(ValidationService.validateFormField(input).valid).toBe(false);

    input.value = 'abcdef';
    expect(ValidationService.validateFormField(input).valid).toBe(false);

    input.value = 'abcd';
    expect(ValidationService.validateFormField(input).valid).toBe(true);
  });

  it('sanitizeExercise escapes strings and preserves non-string array items', () => {
    const sanitized = ValidationService.sanitizeExercise({
      name: '<b>X</b>',
      formCues: ['a & b', 42, { text: 'x' }, null],
      commonMistakes: ['<img src=x>', false],
    });

    expect(sanitized.name).toBe('&lt;b&gt;X&lt;/b&gt;');
    expect(sanitized.formCues[0]).toBe('a &amp; b');
    expect(sanitized.formCues[1]).toBe(42);
    expect(sanitized.formCues[2]).toEqual({ text: 'x' });
    expect(sanitized.formCues[3]).toBeNull();
    expect(sanitized.commonMistakes[0]).toBe('&lt;img src=x&gt;');
    expect(sanitized.commonMistakes[1]).toBe(false);
  });

  it('isValidMediaUrl accepts query strings, fragments and encoded spaces', () => {
    expect(ValidationService.isValidMediaUrl('assets/images/My%20Image.png?size=large')).toEqual({
      valid: true,
      error: null,
    });
    expect(ValidationService.isValidMediaUrl('https://example.com/a.png?x=1#frag').valid).toBe(
      true
    );
    expect(ValidationService.isValidMediaUrl('assets/images/foo.png?x=1#frag').valid).toBe(true);
    expect(ValidationService.isValidMediaUrl('assets/images/my image.png').valid).toBe(true);
  });

  it('isValidMediaUrl rejects unsafe or unsupported URLs', () => {
    expect(ValidationService.isValidMediaUrl('javascript:alert(1)').valid).toBe(false);
    expect(ValidationService.isValidMediaUrl('data:text/html,<script>alert(1)</script>').valid).toBe(
      false
    );
    expect(ValidationService.isValidMediaUrl('//evil.example/x.png').valid).toBe(false);
    expect(ValidationService.isValidMediaUrl('assets\\foo.png').valid).toBe(false);
    expect(ValidationService.isValidMediaUrl('assets/<img>.png').valid).toBe(false);
  });

  it('validateExerciseForm treats description as optional and skill as required', () => {
    expect(
      ValidationService.validateExerciseForm({
        name: 'Push-Up',
        description: '',
        skill: 'Push-Up Variations',
      }).valid
    ).toBe(true);

    const missingSkill = ValidationService.validateExerciseForm({
      name: 'Push-Up',
      description: '',
      skill: '',
    });
    expect(missingSkill.valid).toBe(false);
    expect(missingSkill.errors.skill).toBeDefined();
  });

  it('showError fallback writes to the message container scoped to the relevant view', () => {
    document.body.innerHTML = `
      <div id="first"><div id="message"></div></div>
      <div id="second"><div id="message"></div></div>
    `;
    const second = document.getElementById('second');

    ValidationService.showError('missingField', 'Bad value', second);

    expect(second.querySelector('#message').textContent).toBe('Bad value');
    expect(document.querySelector('#first #message').textContent).toBe('');
  });
});
