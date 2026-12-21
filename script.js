(() => {
  const LEAD_ENDPOINT = 'https://script.google.com/macros/s/AKfycbxqebVXRoebdZW7ZNmh6tyZ0bJVGws0F_gK8gxArde16Ld98PLfLG1txYyuUJLhN2Jw/exec';
  const form = document.querySelector('#leadForm');
  const toast = document.querySelector('#toast');
  const dialog = document.querySelector('#submitDialog');

  const closeDialog = () => dialog.close();
  document.querySelector('#closeDialog').addEventListener('click', closeDialog);
  document.querySelector('#dialogDone').addEventListener('click', closeDialog);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) closeDialog();
  });

  const notify = message => {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => toast.classList.remove('show'), 4200);
  };

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;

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
