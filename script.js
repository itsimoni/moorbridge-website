(() => {
  const LEAD_ENDPOINT = 'https://script.google.com/macros/s/AKfycbxqebVXRoebdZW7ZNmh6tyZ0bJVGws0F_gK8gxArde16Ld98PLfLG1txYyuUJLhN2Jw/exec';
  const form = document.querySelector('#leadForm');
  const steps = [...document.querySelectorAll('.step')];
  const progress = document.querySelector('#progressBar');
  const stepNum = document.querySelector('#stepNum');
  const toast = document.querySelector('#toast');
  let current = 0;

  const notify = message => {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => toast.classList.remove('show'), 4200);
  };
  const valid = section => {
    for (const field of section.querySelectorAll('[required]')) {
      if (field.type === 'radio' && !section.querySelector(`[name="${field.name}"]:checked`)) return false;
      if (field.type === 'checkbox' && !field.checked) return false;
      if (!['radio','checkbox'].includes(field.type) && !field.checkValidity()) return false;
    }
    return true;
  };
  const show = index => {
    steps.forEach((step, i) => step.classList.toggle('active', i === index));
    progress.style.width = `${((index + 1) / steps.length) * 100}%`;
    stepNum.textContent = `Step ${index + 1}`;
  };
  form.addEventListener('click', event => {
    if (event.target.closest('.next')) {
      if (!valid(steps[current])) return notify('Please select an option to continue.');
      current = Math.min(current + 1, steps.length - 1); show(current);
    }
    if (event.target.closest('.prev')) { current = Math.max(current - 1, 0); show(current); }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!valid(steps[current])) return notify('Please check your input for correctness.');

    const submitButton = form.querySelector('[type="submit"]');
    const originalLabel = submitButton.textContent;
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
      window.location.href = 'thank-you.html';
    } catch (error) {
      notify('We could not send your application. Please try again.');
      submitButton.disabled = false;
      submitButton.textContent = originalLabel;
    }
  });
  show(0);
})();
