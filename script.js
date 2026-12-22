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
  const phoneHelp = document.querySelector('#phoneHelp');
  const phoneField = document.querySelector('.phone-field');
  const countryToggle = document.querySelector('#countryToggle');
  const countryFlag = document.querySelector('#countryFlag');
  const countryCodeLabel = document.querySelector('#countryCode');
  const countryMenu = document.querySelector('#countryMenu');
  const countrySearch = document.querySelector('#countrySearch');
  const countryList = document.querySelector('#countryList');
  const FALLBACK_COUNTRIES = [
    { code: 'GB', name: 'United Kingdom', callingCode: '+44' },
    { code: 'US', name: 'United States', callingCode: '+1' },
    { code: 'CA', name: 'Canada', callingCode: '+1' },
    { code: 'AU', name: 'Australia', callingCode: '+61' },
    { code: 'BG', name: 'Bulgaria', callingCode: '+359' },
    { code: 'DE', name: 'Germany', callingCode: '+49' },
    { code: 'ES', name: 'Spain', callingCode: '+34' },
    { code: 'FR', name: 'France', callingCode: '+33' },
    { code: 'IE', name: 'Ireland', callingCode: '+353' },
    { code: 'IN', name: 'India', callingCode: '+91' },
    { code: 'IT', name: 'Italy', callingCode: '+39' },
    { code: 'NL', name: 'Netherlands', callingCode: '+31' }
  ];
  const loadCountries = () => {
    const lib = window.libphonenumber;
    if (!lib?.getCountries || !lib?.getCountryCallingCode) return FALLBACK_COUNTRIES;
    let regionNames = null;
    try {
      regionNames = typeof Intl.DisplayNames === 'function'
        ? new Intl.DisplayNames(['en'], { type: 'region' })
        : null;
    } catch {}
    const countries = [];
    lib.getCountries().forEach(code => {
      try {
        let name = code;
        if (regionNames) {
          try { name = regionNames.of(code) || code; } catch {}
        }
        countries.push({
          code,
          name,
          callingCode: '+' + lib.getCountryCallingCode(code)
        });
      } catch {}
    });
    return countries.length ? countries : FALLBACK_COUNTRIES;
  };
  const countryOptions = loadCountries().sort((a, b) => a.name.localeCompare(b.name));
  const getCountry = code => countryOptions.find(country => country.code === code);
  const getFlagUrl = (code, width) => `https://flagcdn.com/w${width}/${code.toLowerCase()}.png`;
  const PHONE_PLACEHOLDERS = {
    GB: '7400 123456',
    US: '201 555 0123',
    CA: '204 555 0123',
    AU: '412 345 678',
    BG: '43 123 456',
    DE: '1512 3456789',
    ES: '612 345 678',
    FR: '6 12 34 56 78',
    IE: '85 012 3456',
    IN: '98765 43210',
    IT: '312 345 6789',
    NL: '6 12345678'
  };
  let selectedCountry = 'GB';
  let filteredCountries = [];
  let activeCountryIndex = -1;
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

  const parsePhoneNumber = () => {
    const raw = phoneInput.value.trim();
    if (!raw || !window.libphonenumber?.parsePhoneNumberFromString) return null;
    try {
      return window.libphonenumber.parsePhoneNumberFromString(raw, selectedCountry);
    } catch {
      return null;
    }
  };

  const getInternationalPhoneNumber = () => {
    const raw = phoneInput.value.trim();
    if (!raw) return '';
    const parsed = parsePhoneNumber();
    if (parsed && parsed.number) return parsed.number;
    if (raw.startsWith('+')) return raw.replace(/[\s().-]/g, '');
    const country = getCountry(selectedCountry);
    const national = raw.replace(/\D/g, '').replace(/^0/, '');
    return country ? `${country.callingCode}${national}` : raw;
  };

  const validatePhone = () => {
    const value = phoneInput.value.trim();
    let valid = false;
    if (value && window.libphonenumber?.parsePhoneNumberFromString) {
      const parsed = parsePhoneNumber();
      valid = Boolean(parsed && parsed.isValid());
    } else if (value) {
      valid = /^\+[1-9]\d{7,14}$/.test(getInternationalPhoneNumber());
    }

    const message = !value
      ? 'Enter your phone number.'
      : valid
        ? ''
        : 'Enter a valid phone number for the selected country.';
    return setFieldError(phoneInput, message, phoneError);
  };

  const setActiveCountry = (index, scroll) => {
    const options = countryList.querySelectorAll('.country-option');
    if (!options.length) return;
    activeCountryIndex = (index + options.length) % options.length;
    options.forEach((option, optionIndex) => {
      option.classList.toggle('active', optionIndex === activeCountryIndex);
    });
    const active = options[activeCountryIndex];
    countrySearch.setAttribute('aria-activedescendant', active.id);
    if (scroll) active.scrollIntoView({ block: 'nearest' });
  };

  const renderCountryList = query => {
    const term = query.trim().toLowerCase();
    const digits = term.replace(/^\+/, '');
    filteredCountries = countryOptions.filter(country => {
      if (!term) return true;
      if (country.name.toLowerCase().includes(term) || country.code.toLowerCase().includes(term)) return true;
      return digits.length > 0 && country.callingCode.slice(1).includes(digits);
    });
    countryList.replaceChildren();
    if (!filteredCountries.length) {
      const empty = document.createElement('li');
      empty.className = 'country-empty';
      empty.textContent = 'No countries found';
      countryList.appendChild(empty);
      activeCountryIndex = -1;
      countrySearch.removeAttribute('aria-activedescendant');
      return;
    }

    const fragment = document.createDocumentFragment();
    filteredCountries.forEach((country, index) => {
      const option = document.createElement('li');
      option.className = 'country-option';
      option.id = `country-option-${country.code}`;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(country.code === selectedCountry));
      option.dataset.country = country.code;

      const flag = document.createElement('img');
      flag.className = 'country-flag';
      flag.src = getFlagUrl(country.code, 40);
      flag.srcset = `${getFlagUrl(country.code, 80)} 2x`;
      flag.alt = '';
      flag.width = 22;
      flag.height = 16;
      flag.loading = 'lazy';

      const name = document.createElement('span');
      name.className = 'country-option-name';
      name.textContent = country.name;

      const code = document.createElement('span');
      code.className = 'country-option-code';
      code.textContent = country.callingCode;

      option.append(flag, name, code);
      option.addEventListener('mouseenter', () => setActiveCountry(index, false));
      option.addEventListener('click', () => selectCountry(country.code));
      fragment.appendChild(option);
    });
    countryList.appendChild(fragment);
  };

  const applyCountry = code => {
    const country = getCountry(code) || getCountry('GB') || countryOptions[0];
    if (!country) return;
    selectedCountry = country.code;
    countryFlag.src = getFlagUrl(country.code, 40);
    countryFlag.srcset = `${getFlagUrl(country.code, 80)} 2x`;
    countryCodeLabel.textContent = country.callingCode;
    countryToggle.setAttribute('aria-label', `Country calling code: ${country.name} ${country.callingCode}`);

    const example = PHONE_PLACEHOLDERS[country.code];
    if (example) {
      phoneInput.placeholder = example;
      phoneHelp.textContent = `For example, ${country.callingCode} ${example}`;
    } else {
      phoneInput.placeholder = 'Phone number';
      phoneHelp.textContent = `Enter your number without the country code (${country.callingCode}).`;
    }
  };

  const closeCountryMenu = (returnFocus = false) => {
    if (countryMenu.hidden) return;
    countryMenu.hidden = true;
    countryToggle.setAttribute('aria-expanded', 'false');
    if (returnFocus) countryToggle.focus();
  };

  const selectCountry = code => {
    applyCountry(code);
    closeCountryMenu();
    phoneInput.dispatchEvent(new Event('input', { bubbles: true }));
    phoneInput.focus();
  };

  const openCountryMenu = () => {
    countryMenu.hidden = false;
    countryToggle.setAttribute('aria-expanded', 'true');
    countrySearch.value = '';
    renderCountryList('');
    const selectedIndex = filteredCountries.findIndex(country => country.code === selectedCountry);
    setActiveCountry(selectedIndex >= 0 ? selectedIndex : 0, false);
    countrySearch.focus();
    const active = countryList.querySelector('.country-option.active');
    if (active) active.scrollIntoView({ block: 'nearest' });
  };

  countryToggle.addEventListener('click', () => {
    if (countryMenu.hidden) openCountryMenu();
    else closeCountryMenu();
  });
  countryToggle.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (countryMenu.hidden) openCountryMenu();
    } else if (event.key === 'Escape') {
      closeCountryMenu();
    }
  });
  countrySearch.addEventListener('input', () => {
    renderCountryList(countrySearch.value);
    if (filteredCountries.length) setActiveCountry(0, false);
  });
  countrySearch.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveCountry(activeCountryIndex + 1, true);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveCountry(activeCountryIndex - 1, true);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const country = filteredCountries[activeCountryIndex];
      if (country) selectCountry(country.code);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeCountryMenu(true);
    } else if (event.key === 'Tab') {
      closeCountryMenu();
    }
  });
  document.addEventListener('click', event => {
    if (!countryMenu.hidden && !phoneField.contains(event.target)) closeCountryMenu();
  });

  const detectDefaultCountry = () => {
    const available = new Set(countryOptions.map(country => country.code));
    const languages = [];
    if (navigator.languages && navigator.languages.length) languages.push(...navigator.languages);
    if (navigator.language) languages.push(navigator.language);
    for (const language of languages) {
      const parts = String(language).split(/[-_]/);
      if (parts.length < 2) continue;
      const region = parts[parts.length - 1].toUpperCase();
      if (available.has(region)) return region;
    }
    if (available.has('GB')) return 'GB';
    if (available.has('US')) return 'US';
    return countryOptions[0]?.code || 'GB';
  };
  applyCountry(detectDefaultCountry());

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
    data.phone = getInternationalPhoneNumber();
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
