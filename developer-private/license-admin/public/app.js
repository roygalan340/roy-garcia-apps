const loginView = document.querySelector('#login-view');
const adminView = document.querySelector('#admin-view');
const loginForm = document.querySelector('#login-form');
const issueForm = document.querySelector('#issue-form');
const loginMessage = document.querySelector('#login-message');
const issueMessage = document.querySelector('#issue-message');
const listMessage = document.querySelector('#list-message');
const licenseRows = document.querySelector('#license-rows');
const tokenBox = document.querySelector('#issued-token');
const tokenValue = document.querySelector('#token-value');
const publicKeyBox = document.querySelector('#public-key-box');
const publicKeyValue = document.querySelector('#public-key-value');
const eventsDialog = document.querySelector('#events-dialog');
const eventList = document.querySelector('#event-list');

async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let payload = {};
  try {
    payload = await response.json();
  } catch {
    throw new Error('Respuesta inesperada del servidor');
  }
  if (!response.ok) {
    const error = new Error(payload.error || 'request_failed');
    error.status = response.status;
    throw error;
  }
  return payload;
}

function setMessage(element, text, kind = '') {
  element.textContent = text;
  element.className = `message${kind ? ` ${kind}` : ''}`;
}

function showLogin() {
  loginView.hidden = false;
  adminView.hidden = true;
}

function showAdmin(username) {
  loginView.hidden = true;
  adminView.hidden = false;
  document.querySelector('#signed-in-user').textContent = username;
}

function formatTime(seconds) {
  if (!seconds) return '—';
  return new Date(seconds * 1000).toLocaleString();
}

function planLabel(plan) {
  return ({
    P30D: '30 días',
    P90D: '90 días',
    P180D: '180 días',
    P365D: '365 días',
    LIFETIME: 'Vitalicia',
  })[plan] || plan;
}

function statusLabel(status) {
  return ({
    issued: 'Emitida',
    activated: 'Activada',
    transferred: 'Transferida',
    revoked: 'Revocada',
    expired: 'Vencida',
  })[status] || status;
}

function addCell(row, value, className = '') {
  const cell = document.createElement('td');
  cell.textContent = value ?? '';
  if (className) cell.className = className;
  row.append(cell);
  return cell;
}

function actionButton(label, action, licenseId) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.dataset.action = action;
  button.dataset.licenseId = licenseId;
  return button;
}

function renderLicenses(licenses) {
  licenseRows.replaceChildren();
  for (const license of licenses) {
    const row = document.createElement('tr');
    addCell(row, formatTime(license.issuedAt));
    addCell(row, planLabel(license.plan));
    const device = addCell(row, `${license.deviceLabel ? `${license.deviceLabel} · ` : ''}${license.deviceThumbprint}`, 'device-short');
    device.title = license.deviceThumbprint;
    const status = addCell(row, statusLabel(license.status));
    status.className = 'status';
    addCell(row, license.expiresAt ? formatTime(license.expiresAt) : 'Sin vencimiento');
    addCell(row, license.purchaseProvider === 'hotmart'
      ? `Hotmart · ${license.purchaseReference}`
      : 'Excepción documentada');

    const actions = document.createElement('div');
    actions.className = 'row-actions';
    actions.append(actionButton('Token', 'token', license.id));
    actions.append(actionButton('Eventos', 'events', license.id));
    if (license.status === 'issued') {
      actions.append(actionButton('Reportar activación', 'activation', license.id));
    }
    if (license.status === 'issued' || license.status === 'activated') {
      actions.append(actionButton('Transferir', 'transfer', license.id));
      actions.append(actionButton('Revocar', 'revoke', license.id));
    }
    const actionCell = document.createElement('td');
    actionCell.append(actions);
    row.append(actionCell);
    licenseRows.append(row);
  }
  setMessage(listMessage, licenses.length ? `${licenses.length} licencias registradas.` : 'Aún no hay licencias.');
}

async function refreshLicenses() {
  setMessage(listMessage, 'Cargando licencias…');
  try {
    const result = await request('/api/licenses');
    renderLicenses(result.licenses);
  } catch (error) {
    if (error.status === 401) showLogin();
    setMessage(listMessage, 'No se pudieron cargar las licencias.', 'error');
  }
}

function togglePurchaseFields() {
  const mode = document.querySelector('#purchase-mode').value;
  document.querySelector('#hotmart-fields').hidden = mode !== 'hotmart';
  document.querySelector('#exception-fields').hidden = mode !== 'exception';
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  setMessage(loginMessage, 'Verificando…');
  const form = new FormData(loginForm);
  try {
    const result = await request('/api/login', {
      method: 'POST',
      body: {
        username: form.get('username'),
        password: form.get('password'),
        totp: form.get('totp'),
      },
    });
    loginForm.reset();
    showAdmin(result.username);
    setMessage(loginMessage, '');
    await refreshLicenses();
  } catch {
    loginForm.elements.password.value = '';
    loginForm.elements.totp.value = '';
    setMessage(loginMessage, 'No se pudo iniciar sesión. Revisa las credenciales o espera si hubo demasiados intentos.', 'error');
  }
});

issueForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  setMessage(issueMessage, 'Firmando y registrando…');
  tokenBox.hidden = true;
  publicKeyBox.hidden = true;
  const form = new FormData(issueForm);
  const purchaseMode = form.get('purchaseMode');
  const body = {
    deviceThumbprint: form.get('deviceThumbprint'),
    deviceLabel: form.get('deviceLabel'),
    plan: form.get('plan'),
    purchaseMode,
    ...(purchaseMode === 'hotmart'
      ? {
          purchaseReference: form.get('purchaseReference'),
          purchaseVerified: form.get('purchaseVerified') === 'on',
          purchaseNote: form.get('purchaseNote'),
        }
      : { exceptionReason: form.get('exceptionReason') }),
  };
  try {
    const result = await request('/api/licenses', { method: 'POST', body });
    tokenValue.value = result.license.token;
    tokenBox.hidden = false;
    setMessage(issueMessage, 'Licencia emitida. Entrega el token al cliente por un canal privado.', 'success');
    issueForm.reset();
    togglePurchaseFields();
    await refreshLicenses();
  } catch (error) {
    const hints = {
      purchase_not_verified: 'Confirma la revisión manual de Hotmart antes de emitir.',
      purchase_reference_already_used: 'Esa referencia de compra ya fue registrada para otra licencia. Usa el número de pedido real de Hotmart.',
      device_already_licensed: 'Ese dispositivo ya tiene una licencia vigente. Usa Transferir si cambió de teléfono.',
      invalid_device_thumbprint: 'La huella no es válida: deben ser 43 caracteres (letras, números, - y _). Copia de nuevo el identificador desde la app.',
      invalid_plan: 'Plan no válido.',
      purchase_mode_required: 'Selecciona Hotmart o excepción documentada.',
      invalid_purchase_reference: 'Escribe la referencia de compra Hotmart (número de pedido, 1-120 caracteres).',
      invalid_exception_reason: 'Escribe la justificación de la excepción (1-500 caracteres).',
      exception_reason: 'Escribe la justificación de la excepción.',
      authentication_required: 'Tu sesión expiró. Vuelve a iniciar sesión.',
      origin_rejected: 'Origen no permitido. Recarga la página e intenta de nuevo.',
    };
    const hint = hints[error.message] || 'Revisa el plan, la huella y la justificación de compra.';
    setMessage(issueMessage, `No se pudo emitir [${error.message || 'error'}]: ${hint}`, 'error');
    if (error.status === 401) showLogin();
  }
});

document.querySelector('#purchase-mode').addEventListener('change', togglePurchaseFields);
document.querySelector('#refresh-licenses').addEventListener('click', refreshLicenses);
document.querySelector('#logout').addEventListener('click', async () => {
  try {
    await request('/api/logout', { method: 'POST', body: {} });
  } finally {
    showLogin();
  }
});

document.querySelector('#copy-token').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(tokenValue.value);
    setMessage(issueMessage, 'Token copiado.', 'success');
  } catch {
    tokenValue.focus();
    tokenValue.select();
    setMessage(issueMessage, 'Selecciona y copia el token manualmente.', 'error');
  }
});

document.querySelector('#show-public-key').addEventListener('click', async () => {
  try {
    const result = await request('/api/signing-public-key');
    publicKeyValue.value = result.publicKey;
    document.querySelector('#public-key-id').textContent =
      `kid: ${result.kid} · configura VITE_LICENSE_SIGNING_KID y VITE_LICENSE_PUBLIC_KEY`;
    publicKeyBox.hidden = false;
  } catch {
    setMessage(listMessage, 'No se pudo consultar la clave pública.', 'error');
  }
});

document.querySelector('#close-events').addEventListener('click', () => eventsDialog.close());

licenseRows.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, licenseId } = button.dataset;
  try {
    if (action === 'token') {
      const { licenses } = await request('/api/licenses');
      const license = licenses.find((item) => item.id === licenseId);
      if (!license) throw new Error('not_found');
      tokenValue.value = license.token;
      tokenBox.hidden = false;
      tokenBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (action === 'events') {
      const result = await request(`/api/licenses/${licenseId}/events`);
      eventList.replaceChildren();
      for (const item of result.events) {
        const row = document.createElement('li');
        const heading = document.createElement('strong');
        heading.textContent = `${item.type} · ${formatTime(item.at)}`;
        const detail = document.createElement('p');
        detail.textContent = `${item.actor}${item.note ? ` — ${item.note}` : ''}`;
        row.append(heading, detail);
        eventList.append(row);
      }
      eventsDialog.showModal();
      return;
    }

    if (action === 'activation') {
      const note = window.prompt('Nota: confirma que el cliente informó que activó el token.');
      if (!note) return;
      await request(`/api/licenses/${licenseId}/activation-report`, { method: 'POST', body: { note } });
    } else if (action === 'transfer') {
      const newDeviceThumbprint = window.prompt('Huella del nuevo dispositivo (SHA-256 base64url):');
      if (!newDeviceThumbprint) return;
      const newDeviceLabel = window.prompt('Etiqueta del nuevo teléfono (opcional):') || '';
      const note = window.prompt('Motivo de la transferencia:');
      if (!note) return;
      const result = await request(`/api/licenses/${licenseId}/transfer`, {
        method: 'POST',
        body: { newDeviceThumbprint, newDeviceLabel, note },
      });
      tokenValue.value = result.transfer.replacement.token;
      tokenBox.hidden = false;
      setMessage(issueMessage, 'Transferencia registrada. La licencia de reemplazo conserva el vencimiento anterior.', 'success');
    } else if (action === 'revoke') {
      const note = window.prompt('Motivo de la revocación:');
      if (!note) return;
      await request(`/api/licenses/${licenseId}/revoke`, { method: 'POST', body: { note } });
    }
    await refreshLicenses();
  } catch (error) {
    if (error.status === 401) showLogin();
    setMessage(listMessage, 'No se pudo completar la acción. Revisa el estado de la licencia y los datos ingresados.', 'error');
  }
});

async function initialize() {
  togglePurchaseFields();
  try {
    const session = await request('/api/session');
    if (session.authenticated) {
      showAdmin(session.username);
      await refreshLicenses();
    } else {
      showLogin();
    }
  } catch {
    showLogin();
    setMessage(loginMessage, 'No se pudo consultar la sesión del servidor.', 'error');
  }
}

initialize();
