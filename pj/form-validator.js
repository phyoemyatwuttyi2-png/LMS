/**
 * Lightweight form validator for the static PJ pages.
 * - Styles placeholders via CSS (in styles.css)
 * - Validates required fields, emails, passwords, file inputs, and Myanmar phone numbers (+959XXXXXXXXX)
 * - Shows messages in adjacent <small class="error"> elements and prevents submission on errors
 */
(function(){
  const mmPhoneRegex = /^\+959\d{9}$/;

  function showError(input, message) {
    const err = input.parentElement && input.parentElement.querySelector('.error');
    if (err) err.textContent = message;
    input.setAttribute('aria-invalid', 'true');
  }

  function clearError(input) {
    const err = input.parentElement && input.parentElement.querySelector('.error');
    if (err) err.textContent = '';
    input.removeAttribute('aria-invalid');
  }

  function validateField(input, form) {
    const name = (input.getAttribute('name') || '').toLowerCase();
    const val = (input.value || '').trim();

    // required
    if (input.hasAttribute('required') && (val === '' || (input.type === 'file' && input.files.length === 0))) {
      showError(input, 'This field is required.');
      return false;
    }

    if (val === '') { clearError(input); return true; }

    // emails
    if (input.type === 'email') {
      const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
      if (!ok) { showError(input, 'Enter a valid email address.'); return false; }
      clearError(input); return true;
    }

    // phone (Myanmar format)
    if (input.type === 'tel' || name.includes('phone')) {
      const cleaned = val.replace(/\s|-/g, '');
      if (!mmPhoneRegex.test(cleaned)) { showError(input, 'Enter Myanmar phone like +959XXXXXXXXX.'); return false; }
      // normalize value without spaces
      input.value = cleaned;
      clearError(input); return true;
    }

    // password length
    if (input.type === 'password') {
      const min = input.getAttribute('minlength');
      if (min && val.length < parseInt(min,10)) { showError(input, `Minimum ${min} characters required.`); return false; }
      clearError(input);
      // confirm password matching
      if (name.includes('confir') || name === 'confirmPassword'.toLowerCase()) {
        const pass = form.querySelector('input[type=password][name=password]');
        if (pass && pass.value !== input.value) { showError(input, 'Passwords do not match.'); return false; }
      }
      return true;
    }

    // select required
    if (input.tagName.toLowerCase() === 'select') {
      if (input.hasAttribute('required') && val === '') { showError(input, 'Please choose an option.'); return false; }
      clearError(input); return true;
    }

    // file validation (optional: check type/size here)
    if (input.type === 'file') {
      // if required handled earlier; accept value
      clearError(input); return true;
    }

    // default: accept
    clearError(input); return true;
  }

  function attach(form) {
    if (!form) return;
    const inputs = Array.from(form.querySelectorAll('input, textarea, select'));

    inputs.forEach(i => {
      i.addEventListener('input', () => validateField(i, form));
      i.addEventListener('blur', () => validateField(i, form));
    });

    form.addEventListener('submit', function(e){
      let valid = true;
      inputs.forEach(i => { const ok = validateField(i, form); if (!ok) valid = false; });
      if (!valid) { e.preventDefault(); e.stopPropagation(); const firstInvalid = form.querySelector('[aria-invalid="true"]'); if (firstInvalid) firstInvalid.focus(); }
    });
  }

  // Attach to common forms found in these static pages
  document.addEventListener('DOMContentLoaded', function(){
    // target by id or class
    attach(document.getElementById('registerForm'));
    attach(document.getElementById('teamLeadForm'));
    // modal forms with .action-form
    document.querySelectorAll('.action-form').forEach(f => attach(f));
    // generic forms
    document.querySelectorAll('form').forEach(f => attach(f));
  });
})();
