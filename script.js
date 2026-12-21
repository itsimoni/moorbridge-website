(() => {
  const LEAD_ENDPOINT = 'https://script.google.com/macros/s/AKfycbxqebVXRoebdZW7ZNmh6tyZ0bJVGws0F_gK8gxArde16Ld98PLfLG1txYyuUJLhN2Jw/exec';
  const form = document.querySelector('#leadForm');
  const toast = document.querySelector('#toast');
  const dialog = document.querySelector('#submitDialog');
  const emailInput = form.elements.email;
  const phoneInput = form.elements.phone;
  const emailError = document.querySelector('#emailError');
  const phoneError = document.querySelector('#phoneError');

  const closeDialog = () => dialog.close();
  document.querySelector('#closeDialog').addEventListener('click', closeDialog);
  document.querySelector('#dialogDone').addEventListener('click', closeDialog);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) closeDialog();
  });

  const setFieldError = (input, message, errorElement) => {
    input.setCustomValidity(message);
    input.setAttribute('aria-invalid', String(Boolean(message)));
    errorElement.textContent = message;
    errorElement.hidden = !message;
    return !message;
  };

  const validateEmail = () => {
    const value = emailInput.value.trim();
    let message = '';
    if (!value) message = 'Enter your email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/u.test(value)) {
      message = 'Enter a valid email address, such as name@example.com.';
    }
    return setFieldError(emailInput, message, emailError);
  };

  const validatePhone = () => {
    const value = phoneInput.value.trim();
    let valid = false;
    if (value && window.libphonenumber?.parsePhoneNumberFromString) {
      try {
        const parsedNumber = window.libphonenumber.parsePhoneNumberFromString(value);
        valid = Boolean(parsedNumber && parsedNumber.isValid());
      } catch {
        valid = false;
      }
    } else if (value) {
      const compactNumber = value.replace(/[\s().-]/g, '');
      valid = /^\+[1-9]\d{7,14}$/.test(compactNumber);
    }

    const message = !value
      ? 'Enter your phone number, including its country code.'
      : valid
        ? ''
        : 'Enter a valid international phone number, including its country code.';
    return setFieldError(phoneInput, message, phoneError);
  };

  emailInput.addEventListener('blur', validateEmail);
  phoneInput.addEventListener('blur', validatePhone);
  emailInput.addEventListener('input', () => {
    if (emailInput.getAttribute('aria-invalid') === 'true') validateEmail();
  });
  phoneInput.addEventListener('input', () => {
    if (phoneInput.getAttribute('aria-invalid') === 'true') validatePhone();
  });

  const notify = message => {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => toast.classList.remove('show'), 4200);
  };

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const emailValid = validateEmail();
    const phoneValid = validatePhone();
    if (!emailValid || !phoneValid || !form.reportValidity()) return;

    const submitButton = form.querySelector('[type="submit"]');
    const originalLabel = submitButton.innerHTML;
    const data = Object.fromEntries(new FormData(form).entries());
    data.consent = form.elements.consent.checked;

    submitButton.disabled = true;
    submitButton.textContent = 'Sending…';

    try {
      await fetch(LEAD_ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(data)
      });
      form.reset();
      submitButton.disabled = false;
      dialog.showModal();
    } catch (error) {
      notify('We could not send your application. Please try again.');
      submitButton.disabled = false;
      submitButton.innerHTML = originalLabel;
    }
  });
})();
