import { randomUUID } from 'node:crypto';
import { AppError, badRequest, conflict } from './errors.mjs';
import {
  createLicenseToken,
  PLAN_DURATIONS_DAYS,
  publicKeyFromPrivate,
  validateDeviceThumbprint,
  verifyLicenseToken,
} from './license-crypto.mjs';

function requiredText(value, field, maxLength = 500) {
  if (typeof value !== 'string') {
    throw badRequest(`invalid_${field}`, `${field} is required`);
  }
  const clean = value.trim();
  if (!clean || clean.length > maxLength) {
    throw badRequest(`invalid_${field}`, `${field} must contain 1 to ${maxLength} characters`);
  }
  return clean;
}

function withTransaction(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function addEvent(db, { licenseId, eventType, at, actor, note = '', metadata = {} }) {
  db.prepare(`
    INSERT INTO license_events (id, license_id, event_type, event_at, actor, note, metadata_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(randomUUID(), licenseId, eventType, at, actor, note, JSON.stringify(metadata));
}

function asLicense(row) {
  if (!row) return null;
  return {
    id: row.id,
    plan: row.plan,
    deviceThumbprint: row.device_jkt,
    deviceLabel: row.device_label || '',
    status: row.status,
    issuedAt: row.issued_at,
    notBefore: row.not_before,
    expiresAt: row.expires_at,
    token: row.signed_token,
    purchaseProvider: row.purchase_provider || '',
    purchaseReference: row.external_reference || '',
    purchaseVerifiedAt: row.purchase_verified_at,
    parentLicenseId: row.parent_license_id,
    activationReportedAt: row.activation_reported_at,
    activationReceivedAt: row.activation_received_at,
    activationNote: row.activation_note,
    createdBy: row.created_by,
  };
}

export function createLicensingService(db, {
  privateKey,
  signingKid,
  clock = Date.now,
}) {
  if (privateKey?.asymmetricKeyType !== 'ed25519') {
    throw new Error('The configured license key is not Ed25519');
  }

  function nowSeconds() {
    return Math.floor(clock() / 1000);
  }

  function addOrUpdateDevice(jkt, label, now) {
    const cleanJkt = validateDeviceThumbprint(jkt);
    const cleanLabel = typeof label === 'string' ? label.trim().slice(0, 100) : '';
    db.prepare(`
      INSERT INTO devices (jkt, label, created_at, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(jkt) DO UPDATE SET
        label = CASE WHEN excluded.label <> '' THEN excluded.label ELSE devices.label END,
        updated_at = excluded.updated_at
    `).run(cleanJkt, cleanLabel, now, now);
    return cleanJkt;
  }

  function insertLicense({
    id,
    plan,
    deviceJkt,
    deviceLabel,
    issuedAt,
    expiresAt,
    purchaseId = null,
    parentLicenseId = null,
    actor,
    status = 'issued',
  }) {
    const token = createLicenseToken({
      privateKey,
      kid: signingKid,
      licenseId: id,
      plan,
      deviceThumbprint: deviceJkt,
      issuedAtSeconds: issuedAt,
      expiresAtSeconds: expiresAt,
    });
    addOrUpdateDevice(deviceJkt, deviceLabel, issuedAt);
    db.prepare(`
      INSERT INTO licenses (
        id, plan, device_jkt, status, issued_at, not_before, expires_at,
        signed_token, purchase_id, parent_license_id, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      plan,
      deviceJkt,
      status,
      issuedAt,
      issuedAt,
      expiresAt,
      token,
      purchaseId,
      parentLicenseId,
      actor,
      issuedAt,
      issuedAt,
    );
    return token;
  }

  function getLicense(id) {
    const row = db.prepare(`
      SELECT l.*, d.label AS device_label, p.provider AS purchase_provider,
        p.external_reference, p.verified_at AS purchase_verified_at
      FROM licenses l
      JOIN devices d ON d.jkt = l.device_jkt
      LEFT JOIN purchases p ON p.id = l.purchase_id
      WHERE l.id = ?
    `).get(id);
    return asLicense(row);
  }

  function sweepExpired() {
    const now = nowSeconds();
    return withTransaction(db, () => {
      const expired = db.prepare(`
        SELECT id FROM licenses
        WHERE status IN ('issued', 'activated')
          AND expires_at IS NOT NULL
          AND expires_at <= ?
      `).all(now);
      for (const row of expired) {
        db.prepare(`
          UPDATE licenses SET status = 'expired', updated_at = ?
          WHERE id = ? AND status IN ('issued', 'activated')
        `).run(now, row.id);
        addEvent(db, {
          licenseId: row.id,
          eventType: 'license_expired',
          at: now,
          actor: 'system',
        });
      }
      return expired.length;
    });
  }

  function issue(input, actor) {
    const plan = input?.plan;
    if (!Object.hasOwn(PLAN_DURATIONS_DAYS, plan)) {
      throw badRequest('invalid_plan', 'Select a supported license plan');
    }
    const deviceJkt = validateDeviceThumbprint(input?.deviceThumbprint);
    const deviceLabel = typeof input.deviceLabel === 'string' ? input.deviceLabel.trim().slice(0, 100) : '';
    const mode = input?.purchaseMode;
    const now = nowSeconds();
    const licenseId = randomUUID();

    return withTransaction(db, () => {
      const alreadyAssigned = db.prepare(`
        SELECT id FROM licenses
        WHERE device_jkt = ? AND status IN ('issued', 'activated')
      `).get(deviceJkt);
      if (alreadyAssigned) {
        throw conflict('device_already_licensed', 'This device already has a current license');
      }

      let purchaseId = null;
      let purchaseExceptionReason = '';
      if (mode === 'hotmart') {
        const reference = requiredText(input.purchaseReference, 'purchase_reference', 120);
        const note = typeof input.purchaseNote === 'string' ? input.purchaseNote.trim().slice(0, 500) : '';
        if (input.purchaseVerified !== true) {
          throw badRequest('purchase_not_verified', 'Confirm manual verification in Hotmart before issuing');
        }
        if (db.prepare('SELECT id FROM purchases WHERE provider = ? AND external_reference = ?')
          .get('hotmart', reference)) {
          throw conflict('purchase_reference_already_used', 'This Hotmart purchase reference is already registered');
        }
        purchaseId = randomUUID();
        db.prepare(`
          INSERT INTO purchases (
            id, provider, external_reference, status, verified_at, verified_by, note
          ) VALUES (?, 'hotmart', ?, 'manually_verified', ?, ?, ?)
        `).run(purchaseId, reference, now, actor, note);
      } else if (mode === 'exception') {
        purchaseExceptionReason = requiredText(input.exceptionReason, 'exception_reason', 500);
      } else {
        throw badRequest('purchase_mode_required', 'Choose verified Hotmart purchase or provide an exception reason');
      }

      const expiresAt = plan === 'LIFETIME'
        ? null
        : now + PLAN_DURATIONS_DAYS[plan] * 24 * 60 * 60;
      const token = insertLicense({
        id: licenseId,
        plan,
        deviceJkt,
        deviceLabel,
        issuedAt: now,
        expiresAt,
        purchaseId,
        actor,
      });

      if (purchaseExceptionReason) {
        addEvent(db, {
          licenseId,
          eventType: 'purchase_exception',
          at: now,
          actor,
          note: purchaseExceptionReason,
        });
      }
      if (purchaseId) {
        addEvent(db, {
          licenseId,
          eventType: 'hotmart_purchase_verified',
          at: now,
          actor,
          note: 'Manually checked by operator',
          metadata: { purchaseId },
        });
      }
      addEvent(db, {
        licenseId,
        eventType: 'license_issued',
        at: now,
        actor,
        metadata: { plan, deviceThumbprint: deviceJkt },
      });
      return { ...getLicense(licenseId), token };
    });
  }

  function reportActivation(licenseId, note, actor) {
    const cleanNote = requiredText(note, 'activation_note', 500);
    const now = nowSeconds();
    sweepExpired();
    return withTransaction(db, () => {
      const license = getLicense(licenseId);
      if (!license) throw new AppError(404, 'license_not_found', 'License not found');
      if (license.status !== 'issued') {
        throw conflict('license_not_issuable', 'Only an issued license can be marked as activation-reported');
      }
      db.prepare(`
        UPDATE licenses SET status = 'activated', activation_reported_at = ?,
          activation_note = ?, updated_at = ? WHERE id = ?
      `).run(now, cleanNote, now, licenseId);
      addEvent(db, {
        licenseId,
        eventType: 'activation_reported_manually',
        at: now,
        actor,
        note: cleanNote,
      });
      return getLicense(licenseId);
    });
  }

  function activateFromClient(licenseId, token, deviceJkt) {
    const now = nowSeconds();
    sweepExpired();
    return withTransaction(db, () => {
      const license = getLicense(licenseId);
      if (!license) throw new AppError(404, 'license_not_found', 'License not found');
      if (license.deviceThumbprint !== deviceJkt) {
        throw new AppError(403, 'license_device_mismatch', 'License is not assigned to this device');
      }
      if (license.token !== token) {
        throw new AppError(403, 'license_token_mismatch', 'License token does not match the issued license');
      }
      if (!['issued', 'activated'].includes(license.status)) {
        throw conflict('license_not_active', 'License is revoked, transferred, or expired');
      }
      if (license.status === 'issued') {
        db.prepare(`
          UPDATE licenses SET status = 'activated', activation_received_at = ?,
            updated_at = ? WHERE id = ?
        `).run(now, now, licenseId);
        addEvent(db, {
          licenseId,
          eventType: 'license_activated_by_client',
          at: now,
          actor: 'client',
          metadata: { deviceThumbprint: deviceJkt },
        });
      } else if (!license.activationReceivedAt) {
        db.prepare(`
          UPDATE licenses SET activation_received_at = ?, updated_at = ? WHERE id = ?
        `).run(now, now, licenseId);
        addEvent(db, {
          licenseId,
          eventType: 'license_activation_confirmed_by_client',
          at: now,
          actor: 'client',
          metadata: { deviceThumbprint: deviceJkt },
        });
      }
      return getLicense(licenseId);
    });
  }

  function transfer(licenseId, input, actor) {
    const newJkt = validateDeviceThumbprint(input?.newDeviceThumbprint);
    const newLabel = typeof input.newDeviceLabel === 'string' ? input.newDeviceLabel.trim().slice(0, 100) : '';
    const note = requiredText(input.note, 'transfer_note', 500);
    const now = nowSeconds();
    sweepExpired();

    return withTransaction(db, () => {
      const previous = getLicense(licenseId);
      if (!previous) throw new AppError(404, 'license_not_found', 'License not found');
      if (!['issued', 'activated'].includes(previous.status)) {
        throw conflict('license_not_transferable', 'Only a current license can be transferred');
      }
      if (previous.deviceThumbprint === newJkt) {
        throw badRequest('same_device', 'The new device must have a different thumbprint');
      }
      const alreadyAssigned = db.prepare(`
        SELECT id FROM licenses
        WHERE device_jkt = ? AND status IN ('issued', 'activated')
      `).get(newJkt);
      if (alreadyAssigned) {
        throw conflict('device_already_licensed', 'The target device already has a current license');
      }

      const newLicenseId = randomUUID();
      db.prepare(`
        UPDATE licenses SET status = 'transferred', updated_at = ? WHERE id = ?
      `).run(now, licenseId);
      const token = insertLicense({
        id: newLicenseId,
        plan: previous.plan,
        deviceJkt: newJkt,
        deviceLabel: newLabel,
        issuedAt: now,
        expiresAt: previous.expiresAt,
        purchaseId: db.prepare('SELECT purchase_id FROM licenses WHERE id = ?').get(licenseId).purchase_id,
        parentLicenseId: licenseId,
        actor,
      });
      addEvent(db, {
        licenseId,
        eventType: 'license_transferred_out',
        at: now,
        actor,
        note,
        metadata: { replacementLicenseId: newLicenseId, newDeviceThumbprint: newJkt },
      });
      addEvent(db, {
        licenseId: newLicenseId,
        eventType: 'license_transferred_in',
        at: now,
        actor,
        note,
        metadata: { previousLicenseId: licenseId, previousDeviceThumbprint: previous.deviceThumbprint },
      });
      addEvent(db, {
        licenseId: newLicenseId,
        eventType: 'license_issued',
        at: now,
        actor,
        note: 'Replacement token; original expiration preserved',
        metadata: { plan: previous.plan, deviceThumbprint: newJkt },
      });
      return { previous: getLicense(licenseId), replacement: { ...getLicense(newLicenseId), token } };
    });
  }

  function revoke(licenseId, note, actor) {
    const cleanNote = requiredText(note, 'revocation_note', 500);
    const now = nowSeconds();
    sweepExpired();
    return withTransaction(db, () => {
      const license = getLicense(licenseId);
      if (!license) throw new AppError(404, 'license_not_found', 'License not found');
      if (!['issued', 'activated'].includes(license.status)) {
        throw conflict('license_not_revocable', 'Only a current license can be revoked');
      }
      db.prepare('UPDATE licenses SET status = ?, updated_at = ? WHERE id = ?')
        .run('revoked', now, licenseId);
      addEvent(db, {
        licenseId,
        eventType: 'license_revoked',
        at: now,
        actor,
        note: cleanNote,
      });
      return getLicense(licenseId);
    });
  }

  function checkStatus({ deviceThumbprint, token }) {
    const jkt = validateDeviceThumbprint(deviceThumbprint);
    const claims = verifyLicenseToken(
      token,
      new Map([[signingKid, publicKeyFromPrivate(privateKey)]]),
      { nowSeconds: nowSeconds() },
    );
    if (claims.device.jkt !== jkt) {
      return { status: 'invalid' };
    }
    sweepExpired();
    const license = getLicense(claims.jti);
    if (!license || license.token !== token || license.deviceThumbprint !== jkt) {
      return { status: 'unknown' };
    }
    if (license.status === 'issued' || license.status === 'activated') {
      return { status: 'active', plan: license.plan, expiresAt: license.expiresAt };
    }
    return { status: license.status };
  }

  function list() {
    sweepExpired();
    const rows = db.prepare(`
      SELECT l.*, d.label AS device_label, p.provider AS purchase_provider,
        p.external_reference, p.verified_at AS purchase_verified_at
      FROM licenses l
      JOIN devices d ON d.jkt = l.device_jkt
      LEFT JOIN purchases p ON p.id = l.purchase_id
      ORDER BY l.created_at DESC
      LIMIT 500
    `).all();
    return rows.map(asLicense);
  }

  function events(licenseId) {
    if (!getLicense(licenseId)) {
      throw new AppError(404, 'license_not_found', 'License not found');
    }
    return db.prepare(`
      SELECT id, event_type, event_at, actor, note, metadata_json
      FROM license_events WHERE license_id = ? ORDER BY event_at DESC
    `).all(licenseId).map((row) => ({
      id: row.id,
      type: row.event_type,
      at: row.event_at,
      actor: row.actor,
      note: row.note,
      metadata: JSON.parse(row.metadata_json),
    }));
  }

  return {
    issue,
    reportActivation,
    activateFromClient,
    checkStatus,
    transfer,
    revoke,
    list,
    events,
    sweepExpired,
    publicKey: () => publicKeyFromPrivate(privateKey).export({ type: 'spki', format: 'pem' }),
    publicKeyRaw: () => {
      const der = publicKeyFromPrivate(privateKey).export({ type: 'spki', format: 'der' });
      return der.subarray(-32).toString('base64url');
    },
    signingKid,
  };
}
