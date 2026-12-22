(() => {
  const LEAD_ENDPOINT = 'https://script.google.com/macros/s/AKfycbzCrRykY_xwGZ1QwAxHt7cAiTxhzE7lFZFBwgvHuEyXgadloOtOS5tQIUHvpmObOUPIHw/exec';
  const TRACKER_ID = '1000609221';
  const MEMBER_ID = '1009542921';
  const TRACKER_URL = 'https://ads.trafficjunky.net/ct';
  const STATUS_CALLBACK = 'moorbridgeLeadStatus';
  const form = document.querySelector('#leadForm');
  const toast = document.querySelector('#toast');
  const dialog = document.querySelector('#submitDialog');
  const emailInput = form.elements.email;
  const phoneInput = form.elements.phone;
  const emailError = document.querySelector('#emailError');
  const phoneError = document.querySelector('#phoneError');
  let pendingSubmissionId = '';
  const firedLeadIds = new Set();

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

  const createSubmissionId = () => {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return `submission_${Date.now()}_${Math.random().toString(36).slice(2, 14)}`;
  };

  const waitForSavedLead = submissionId => new Promise((resolve, reject) => {
    let finished = false;
    let pollTimer;
    let timeoutTimer;

    const cleanup = () => {
      finished = true;
      clearTimeout(pollTimer);
      clearTimeout(timeoutTimer);
      if (window[STATUS_CALLBACK] === receiveStatus) delete window[STATUS_CALLBACK];
    };

    const receiveStatus = status => {
      if (finished || !status || status.submissionId !== submissionId) return;
      if (status.status === 'saved' && status.leadId) {
        cleanup();
        resolve(status.leadId);
      } else if (status.status === 'failed') {
        cleanup();
        reject(new Error('The server could not save this enquiry.'));
      } else {
        pollTimer = setTimeout(poll, 800);
      }
    };

    const poll = () => {
      if (finished) return;
      const statusScript = document.createElement('script');
      statusScript.async = true;
      statusScript.src = `${LEAD_ENDPOINT}?callback=${STATUS_CALLBACK}&submission_id=${encodeURIComponent(submissionId)}&cb=${Date.now()}`;
      statusScript.onload = () => statusScript.remove();
      statusScript.onerror = () => {
        statusScript.remove();
        if (!finished) pollTimer = setTimeout(poll, 1200);
      };
      document.head.appendChild(statusScript);
    };

    window[STATUS_CALLBACK] = receiveStatus;
    timeoutTimer = setTimeout(() => {
      if (finished) return;
      cleanup();
      reject(new Error('The server did not confirm the save in time.'));
    }, 30000);
    poll();
  });

  const fireConversionPixel = leadId => {
    if (!leadId || firedLeadIds.has(leadId)) return;

    const storageKey = `moorbridge.tj.lead.${leadId}`;
    try {
      if (localStorage.getItem(storageKey)) {
        firedLeadIds.add(leadId);
        return;
      }
      localStorage.setItem(storageKey, String(Date.now()));
    } catch {
      // The in-memory set still prevents repeat firing in this page session.
    }
    firedLeadIds.add(leadId);

    const pixelUrl = new URL(TRACKER_URL);
    pixelUrl.searchParams.set('a', TRACKER_ID);
    pixelUrl.searchParams.set('member_id', MEMBER_ID);
    pixelUrl.searchParams.set('cb', String(Date.now()));
    pixelUrl.searchParams.set('cti', leadId);
    pixelUrl.searchParams.set('ctv', '');
    pixelUrl.searchParams.set('ctd', 'Moorbridge_Lead_Submitted');

    const pixel = document.createElement('img');
    pixel.id = '1000609221_cpa_testing';
    pixel.width = 1;
    pixel.height = 1;
    pixel.alt = '';
    pixel.setAttribute('border', '0');
    pixel.addEventListener('load', () => pixel.remove(), { once: true });
    pixel.addEventListener('error', () => pixel.remove(), { once: true });
    pixel.src = pixelUrl.toString();
    document.body.appendChild(pixel);
  };

  form.addEventListener('input', () => {
    if (!form.querySelector('[type="submit"]').disabled) pendingSubmissionId = '';
  });
  form.addEventListener('change', () => {
    if (!form.querySelector('[type="submit"]').disabled) pendingSubmissionId = '';
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const emailValid = validateEmail();
    const phoneValid = validatePhone();
    if (!emailValid || !phoneValid || !form.reportValidity()) return;

    const submitButton = form.querySelector('[type="submit"]');
    const originalLabel = submitButton.innerHTML;
    const data = Object.fromEntries(new FormData(form).entries());
    data.consent = form.elements.consent.checked;
    pendingSubmissionId ||= createSubmissionId();
    data.submission_id = pendingSubmissionId;

    submitButton.disabled = true;
    submitButton.textContent = 'Sending…';

    try {
      await fetch(LEAD_ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(data)
      });

      const leadId = await waitForSavedLead(pendingSubmissionId);
      fireConversionPixel(leadId);
      pendingSubmissionId = '';
      form.reset();
      submitButton.disabled = false;
      dialog.showModal();
    } catch (error) {
      notify('We could not confirm that your application was saved. Please try again or email us.');
      submitButton.disabled = false;
      submitButton.innerHTML = originalLabel;
    }
  });
})();
