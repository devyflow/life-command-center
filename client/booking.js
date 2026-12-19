const token = location.hash.slice(1);
const form = document.querySelector('#requestForm');
const fields = form.elements;
const status = document.querySelector('#status');
const retry = document.querySelector('#retry');
const errorBox = document.querySelector('#error');
const submit = form.querySelector('button[type="submit"]');
const clock = new Intl.DateTimeFormat(undefined, { hour:'numeric', minute:'2-digit' });
const day = new Intl.DateTimeFormat(undefined, { weekday:'short', month:'short', day:'numeric' });
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
let windows = [];
let receiptKey;
document.querySelector('#zone').textContent = `Times shown in ${timeZone.replaceAll('_',' ')}.`;

async function request(action, data = {}) {
  const response = await fetch('/api/booking', {
    method:'POST', headers:{ 'content-type':'application/json' },
    body:JSON.stringify({ action, token, ...data }), signal:AbortSignal.timeout(12000),
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), { status:response.status, fields:result.fields });
  return result;
}

function describe(start, end) {
  return `${day.format(start)} · ${clock.format(start)}–${clock.format(end)}`;
}

function setTimes(keep) {
  const window = windows[Number(fields.windowId.value)];
  fields.start.replaceChildren(...(window?.times || []).map(({start})=>new Option(clock.format(start),start)));
  if (window?.times.some(time=>String(time.start)===keep)) fields.start.value = keep;
  setDuration();
}

function setDuration() {
  const time = windows[Number(fields.windowId.value)]?.times.find(item=>String(item.start)===fields.start.value);
  if (!time) return;
  fields.duration.max = time.max;
  if (!fields.duration.value || Number(fields.duration.value) > time.max) fields.duration.value = Math.min(30,time.max);
  document.querySelector('#durationHint').textContent = `Up to ${time.max} minutes at this start time.`;
  updateSummary();
}

function updateSummary() {
  if (!fields.start.value) return;
  const start = Number(fields.start.value), minutes = Number(fields.duration.value);
  const text = minutes >= 5 ? describe(start,start+minutes*60000) : `${day.format(start)} · ${clock.format(start)}`;
  document.querySelector('#summary').textContent = text;
}

function clearErrors() {
  errorBox.hidden = true;
  for (const field of form.querySelectorAll('[aria-invalid]')) {
    field.removeAttribute('aria-invalid');
    const hint = field.dataset.defaultHint;
    if (hint) field.setAttribute('aria-describedby',hint);
    else field.removeAttribute('aria-describedby');
  }
  for (const hint of form.querySelectorAll('.field-error')) hint.remove();
}

function showError(error) {
  clearErrors();
  errorBox.textContent = error.message || 'Could not send the request. Try again.';
  errorBox.hidden = false;
  for (const name of error.fields || []) {
    const input = fields.namedItem(name);
    if (!input) continue;
    const hint = document.createElement('small');
    hint.id = `error-${name}`;
    hint.className = 'field-error';
    hint.textContent = name === 'start' ? 'Choose an available start time.' : 'Enter a value within the field limit.';
    input.after(hint);
    input.dataset.defaultHint = input.getAttribute('aria-describedby') || '';
    input.setAttribute('aria-invalid','true');
    input.setAttribute('aria-describedby',[input.dataset.defaultHint,hint.id].filter(Boolean).join(' '));
  }
  errorBox.focus();
}

function showReceipt() {
  form.hidden = true;
  retry.hidden = true;
  status.hidden = false;
  document.querySelector('#requestHeading').textContent = 'Request sent';
  status.textContent = 'The host will review your request. The time is pending their approval.';
}

async function load({keep = false} = {}) {
  const preferredWindow = keep ? windows[Number(fields.windowId.value)]?.id : null;
  const preferredStart = keep ? fields.start.value : null;
  retry.hidden = true;
  try {
    const data = await request('view');
    windows = data.windows;
    fields.windowId.replaceChildren(...windows.map((window,index)=>new Option(
      `${describe(window.start,window.end)}${window.label ? ` · ${window.label}` : ''}`,index,
    )));
    const index = windows.findIndex(window=>window.id===preferredWindow);
    if (index >= 0) fields.windowId.value = index;
    const busy = document.querySelector('#busy');
    busy.replaceChildren(...data.busy.map(item=>{
      const row=document.createElement('li');
      row.textContent=`${describe(item.start,item.end)} · ${item.label}`;
      return row;
    }));
    document.querySelector('#sharedEvents').hidden = !data.busy.length;
    form.hidden = !windows.length;
    status.hidden = Boolean(windows.length);
    status.textContent = 'There are no open times right now. Ask the host to add a free window.';
    if (windows.length) setTimes(preferredStart);
    else document.querySelector('#summary').textContent = '';
  } catch (error) {
    form.hidden = true;
    status.hidden = false;
    status.textContent = error.status === 410 ? error.message : 'Available times couldn’t load.';
    retry.hidden = error.status === 410;
  }
}

fields.windowId.addEventListener('change',()=>{clearErrors();setTimes();});
fields.start.addEventListener('change',()=>{clearErrors();setDuration();});
fields.duration.addEventListener('input',updateSummary);
retry.addEventListener('click',()=>load());
form.addEventListener('submit',async event=>{
  event.preventDefault();
  clearErrors();
  const data = Object.fromEntries(new FormData(form));
  data.windowId = windows[Number(data.windowId)].id;
  data.start = Number(data.start);
  data.duration = Number(data.duration);
  submit.disabled = true;
  submit.textContent = 'Sending…';
  try {
    await request('submit',data);
    try { sessionStorage.setItem(receiptKey,'sent'); } catch {}
    showReceipt();
  } catch (error) {
    if (error.status === 409) await load({keep:true});
    if (error.status === 410) {
      form.hidden = true;
      status.hidden = false;
      status.textContent = error.message;
    } else if (!form.hidden) showError(error);
  } finally {
    submit.disabled = false;
    submit.textContent = 'Send request';
  }
});

if (/^[a-zA-Z0-9_-]{32}$/.test(token)) {
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  receiptKey = `booking-receipt:${Array.from(new Uint8Array(digest)).slice(0,12).join('.')}`;
  let receipt = false;
  try { receipt = sessionStorage.getItem(receiptKey) === 'sent'; } catch {}
  if (receipt) showReceipt();
  else void load();
} else status.textContent = 'Open the full booking link from your host.';
