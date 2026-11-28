import React, { useState } from 'react';
import { CheckCircle2, Copy, KeyRound, Lock, ShieldAlert, Smartphone } from 'lucide-react';
import { activateLicense } from '../../services/licenseServiceV2';
import type { LicenseInfo } from '../../services/licenseCore';
import { sound } from '../../utils/audio';

interface ClientLicenseGateModalProps {
  licenseInfo: LicenseInfo;
  allowClose: boolean;
  onClose: () => void;
  onActivated: (license: LicenseInfo) => void | Promise<void>;
}

export const ClientLicenseGateModal: React.FC<ClientLicenseGateModalProps> = ({
  licenseInfo,
  allowClose,
  onClose,
  onActivated,
}) => {
  const [licenseCode, setLicenseCode] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const copyDeviceId = async () => {
    sound.playClick();
    try {
      await navigator.clipboard.writeText(licenseInfo.deviceId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMessage('No se pudo copiar el identificador. Puedes seleccionarlo y copiarlo manualmente.');
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    if (!licenseCode.trim()) {
      setErrorMessage('Introduce el código de licencia.');
      sound.playWarning();
      return;
    }

    setLoading(true);
    try {
      const license = await activateLicense(licenseCode);
      await onActivated(license);
      sound.playCashRegister();
      setSuccessMessage('Licencia verificada y activada en este teléfono.');
      setLicenseCode('');
    } catch (error) {
      sound.playWarning();
      setErrorMessage(error instanceof Error ? error.message : 'No se pudo activar la licencia.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/90 p-3 backdrop-blur-xl sm:p-4">
      <div className="my-auto w-full max-w-lg space-y-5 rounded-3xl border border-emerald-500/40 bg-[#08130d] p-5 text-white shadow-2xl sm:p-7">
        <div className="space-y-2 text-center">
          <div className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-950 ring-1 ring-emerald-500/50">
            <ShieldAlert className="h-8 w-8 text-emerald-400" />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
            <Lock className="h-3.5 w-3.5" />
            <span>Licencia Billar Control</span>
          </div>
          <h2 className="text-xl font-black text-white sm:text-2xl">
            {licenseInfo.isTrialActive ? 'Activar antes de terminar el DEMO' : 'Activación requerida'}
          </h2>
          <p className="mx-auto max-w-md text-xs text-slate-300 sm:text-sm">
            {licenseInfo.isTrialActive
              ? `Tu DEMO continúa activo por ${licenseInfo.trialDaysRemaining} días. Puedes activar ahora sin perder tus datos ni reiniciar el DEMO.`
              : 'El DEMO terminó. Introduce el código firmado que recibiste del administrador de licencias.'}
          </p>
        </div>

        <div className="space-y-2 rounded-2xl border border-white/10 bg-black/60 p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
            <Smartphone className="h-4 w-4 text-emerald-400" />
            Identificador criptográfico de este teléfono
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-black/80 p-3">
            <code className="min-w-0 flex-1 break-all font-mono text-xs font-bold text-emerald-300">
              {licenseInfo.deviceId || 'Disponible únicamente en Android'}
            </code>
            {licenseInfo.deviceId && (
              <button
                type="button"
                onClick={copyDeviceId}
                className="shrink-0 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white"
              >
                <Copy className="inline h-4 w-4" /> {copied ? 'Copiado' : 'Copiar'}
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-400">
            Comparte este identificador con el desarrollador para vincular la licencia a este teléfono.
          </p>
        </div>

        {licenseInfo.clockRollbackDetected && (
          <div role="status" className="rounded-xl border border-amber-500/40 bg-amber-950/40 p-3 text-xs text-amber-200">
            Se detectó que el reloj del teléfono retrocedió. La validez se calcula usando la fecha más avanzada registrada.
          </div>
        )}

        {(licenseInfo.validationError || errorMessage) && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-500/50 bg-red-950/60 p-3 text-xs text-red-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{errorMessage || licenseInfo.validationError}</span>
          </div>
        )}

        {successMessage && (
          <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-500/60 bg-emerald-950/70 p-3 text-xs font-bold text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            {successMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-white/10 bg-black/50 p-4">
          <label htmlFor="license-code" className="block text-xs font-bold text-slate-300">
            Código de licencia firmado
          </label>
          <textarea
            id="license-code"
            value={licenseCode}
            onChange={(event) => setLicenseCode(event.target.value)}
            placeholder="Pega aquí el código de licencia"
            rows={3}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="w-full resize-y rounded-xl border border-emerald-500/40 bg-black/90 px-4 py-3 font-mono text-xs text-white placeholder-slate-600 focus:border-emerald-400 focus:outline-none"
          />
          <p className="text-[11px] text-slate-400">
            La primera activación necesita conexión. Luego la app verifica la firma localmente y funciona sin Internet.
          </p>
          <button
            type="submit"
            disabled={loading || !licenseInfo.deviceId}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-xs font-black text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          >
            <KeyRound className="h-4 w-4" />
            {loading ? 'Verificando firma y activando…' : 'VERIFICAR Y ACTIVAR'}
          </button>
        </form>

        {allowClose && (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="w-full rounded-xl border border-white/10 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-white/5"
          >
            Continuar con el DEMO
          </button>
        )}
      </div>
    </div>
  );
};
