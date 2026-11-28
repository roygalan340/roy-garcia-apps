import { BillingMode, TableSession } from '../types';

/**
 * Calculates active play time in milliseconds, taking into account
 * current pause state and past pauses.
 * This guarantees exact time recovery even after app close, phone lock or reboot.
 */
export function calculateActivePlayTimeMs(session: TableSession, now: number = Date.now()): number {
  if (!session || !session.startTime) return 0;

  if (session.pausedAt !== null) {
    // If table is currently paused, elapsed time is frozen at the moment of pause
    const rawElapsed = session.pausedAt - session.startTime;
    return Math.max(0, rawElapsed - session.accumulatedPauseMs);
  }

  // If table is actively playing
  const rawElapsed = now - session.startTime;
  return Math.max(0, rawElapsed - session.accumulatedPauseMs);
}

export interface CostCalculationResult {
  cost: number;
  billableMinutes: number;
  actualMinutes: number;
  formulaDescription: string;
}

/**
 * Calculates table play cost according to the billing mode and minimum charge time.
 */
export function calculateTableCost(
  playTimeMs: number,
  hourlyRate: number,
  billingMode: BillingMode = 'PROPORTIONAL',
  minChargeMinutes: number = 0
): CostCalculationResult {
  const actualMinutes = Math.max(0, Math.floor(playTimeMs / 60000));
  const ratePerMinute = hourlyRate / 60;

  // Apply minimum charge constraint
  let effectiveMinutes = Math.max(actualMinutes, minChargeMinutes);
  let billableMinutes = effectiveMinutes;
  let formulaDescription = '';

  switch (billingMode) {
    case 'PROPORTIONAL': {
      // Proportional per minute
      billableMinutes = Math.max(minChargeMinutes, actualMinutes);
      const cost = Math.max(0, (billableMinutes * ratePerMinute));
      formulaDescription = `${billableMinutes} min a Bs ${(ratePerMinute).toFixed(2)}/min`;
      return {
        cost: Math.round(cost * 100) / 100,
        billableMinutes,
        actualMinutes,
        formulaDescription
      };
    }

    case 'EXACT_MINUTE': {
      billableMinutes = Math.max(minChargeMinutes, actualMinutes);
      const cost = (billableMinutes / 60) * hourlyRate;
      formulaDescription = `${billableMinutes} min exactos (Bs ${hourlyRate}/h)`;
      return {
        cost: Math.round(cost * 100) / 100,
        billableMinutes,
        actualMinutes,
        formulaDescription
      };
    }

    case 'BLOCKS_15': {
      // Rounded up to next 15-minute chunk
      // e.g. 1 min -> 15 min, 16 min -> 30 min
      const chunk = 15;
      const targetMin = Math.max(actualMinutes, minChargeMinutes);
      billableMinutes = targetMin === 0 ? 0 : Math.ceil(targetMin / chunk) * chunk;
      const cost = (billableMinutes / 60) * hourlyRate;
      formulaDescription = `${billableMinutes} min (${billableMinutes / 15} bloques de 15m)`;
      return {
        cost: Math.round(cost * 100) / 100,
        billableMinutes,
        actualMinutes,
        formulaDescription
      };
    }

    case 'BLOCKS_30': {
      // Rounded up to next 30-minute chunk
      const chunk = 30;
      const targetMin = Math.max(actualMinutes, minChargeMinutes);
      billableMinutes = targetMin === 0 ? 0 : Math.ceil(targetMin / chunk) * chunk;
      const cost = (billableMinutes / 60) * hourlyRate;
      formulaDescription = `${billableMinutes} min (${billableMinutes / 30} bloques de 30m)`;
      return {
        cost: Math.round(cost * 100) / 100,
        billableMinutes,
        actualMinutes,
        formulaDescription
      };
    }

    case 'STARTED_HOUR': {
      // Any started hour counts as a full hour
      // e.g. 5 min = 1 hour, 62 min = 2 hours
      const targetMin = Math.max(actualMinutes, minChargeMinutes);
      const hours = targetMin === 0 ? 0 : Math.ceil(targetMin / 60);
      billableMinutes = hours * 60;
      const cost = hours * hourlyRate;
      formulaDescription = `${hours} hora(s) iniciada(s) (Bs ${hourlyRate}/h)`;
      return {
        cost: Math.round(cost * 100) / 100,
        billableMinutes,
        actualMinutes,
        formulaDescription
      };
    }

    default: {
      const cost = (actualMinutes / 60) * hourlyRate;
      return {
        cost: Math.round(cost * 100) / 100,
        billableMinutes: actualMinutes,
        actualMinutes,
        formulaDescription: `${actualMinutes} minutos`
      };
    }
  }
}

/**
 * Formats milliseconds into HH:MM:SS
 */
export function formatDurationHMS(ms: number): string {
  if (ms < 0) ms = 0;
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Formats milliseconds into human friendly Spanish "1h 25m" or "45m"
 */
export function formatDurationHuman(ms: number): string {
  if (ms < 0) ms = 0;
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0) {
    return `${hours}h ${minutes.toString().padStart(2, '0')}m`;
  }
  return `${minutes} min`;
}

/**
 * Formats a Bolivian Bolivianos amount: "Bs 25.00"
 */
export function formatMoney(amount: number): string {
  const safe = isNaN(amount) ? 0 : amount;
  return `Bs ${safe.toFixed(2)}`;
}

/**
 * Format timestamp into local HH:mm (e.g. "14:35")
 */
export function formatTimeHHMM(timestamp: number): string {
  if (!timestamp) return '--:--';
  const d = new Date(timestamp);
  return d.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', hour12: false });
}

/**
 * Format timestamp into local readable date (e.g. "05/11/2026 14:35")
 */
export function formatDateTime(timestamp: number): string {
  if (!timestamp) return '--';
  const d = new Date(timestamp);
  return d.toLocaleString('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}
