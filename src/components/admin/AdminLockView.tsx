import React, { useState } from 'react';
import { Lock, ShieldCheck, Delete, ArrowLeft, KeyRound } from 'lucide-react';
import { sound } from '../../utils/audio';

interface AdminLockViewProps {
  adminPin: string;
  onUnlock: () => void;
  onGoToTables: () => void;
}

export const AdminLockView: React.FC<AdminLockViewProps> = ({
  adminPin,
  onUnlock,
  onGoToTables,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = (digit: string) => {
    sound.playClick();
    setError(false);
    if (pin.length < 6) {
      const nextPin = pin + digit;
      setPin(nextPin);

      // Auto check when length reaches the configured PIN length
      if (nextPin.length === adminPin.length) {
        if (nextPin === adminPin) {
          sound.playCashRegister();
          setPin('');
          onUnlock();
        } else {
          sound.playWarning();
          setError(true);
          setTimeout(() => {
            setPin('');
            setError(false);
          }, 850);
        }
      }
    }
  };

  const handleDelete = () => {
    sound.playClick();
    setPin((prev) => prev.slice(0, -1));
    setError(false);
  };

  const handleClear = () => {
    sound.playClick();
    setPin('');
    setError(false);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] px-4 py-6 animate-in fade-in">
      <div className="w-full max-w-sm rounded-3xl bg-[#09150e]/95 border-2 border-amber-500/40 shadow-2xl p-6 sm:p-7 text-white space-y-5">
        {/* Header Icon & Title */}
        <div className="text-center space-y-2">
          <div className="relative inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500/20 via-amber-600/10 to-transparent border border-amber-500/40 shadow-xl shadow-amber-950/50 mx-auto">
            <Lock className="w-8 h-8 text-amber-400" />
            <span className="absolute -top-1 -right-1 flex h-4 w-4">
              <span className="relative inline-flex rounded-full h-4 w-4 bg-rose-500 items-center justify-center text-[9px] font-bold text-white">
                🔒
              </span>
            </span>
          </div>

          <div>
            <h2 className="text-lg sm:text-xl font-black text-white tracking-wide">
              Panel del Dueño / Admin
            </h2>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-[11px] font-bold text-rose-300 mt-1">
              <span>ACCESO BLOQUEADO</span>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed max-w-xs mx-auto">
            Este sector está protegido para el personal. Ingrese el PIN de administrador para consultar ventas, caja o configurar tarifas.
          </p>
        </div>

        {/* PIN Display Dots */}
        <div className="py-2 text-center bg-black/40 rounded-2xl border border-white/5 p-3">
          <div className="flex items-center justify-center gap-3.5 my-1">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`w-4 h-4 rounded-full border-2 transition-all duration-150 ${
                  error
                    ? 'border-rose-500 bg-rose-500 animate-bounce'
                    : idx < pin.length
                    ? 'border-amber-400 bg-amber-400 shadow-md shadow-amber-400/50 scale-125'
                    : 'border-white/20 bg-black/60'
                }`}
              />
            ))}
          </div>

          {error ? (
            <p className="text-xs font-black text-rose-400 mt-2 animate-pulse">
              PIN Incorrecto. Intente nuevamente.
            </p>
          ) : (
            <p className="text-[11px] text-slate-400 mt-2 flex items-center justify-center gap-1">
              <KeyRound className="w-3 h-3 text-amber-400" />
              <span>Ingresa el PIN de 4 dígitos</span>
            </p>
          )}
        </div>

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="h-13 rounded-2xl bg-black/60 hover:bg-emerald-950/60 active:scale-95 border border-white/10 text-2xl font-black font-digital text-white transition flex items-center justify-center cursor-pointer shadow-md"
            >
              {digit}
            </button>
          ))}

          {/* Clear button */}
          <button
            type="button"
            onClick={handleClear}
            className="h-13 rounded-2xl bg-slate-900/80 hover:bg-slate-800 text-[11px] font-bold text-slate-400 transition flex items-center justify-center cursor-pointer active:scale-95 border border-white/5"
            title="Borrar todo"
          >
            BORRAR
          </button>

          {/* Digit 0 */}
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-13 rounded-2xl bg-black/60 hover:bg-emerald-950/60 active:scale-95 border border-white/10 text-2xl font-black font-digital text-white transition flex items-center justify-center cursor-pointer shadow-md"
          >
            0
          </button>

          {/* Delete backspace */}
          <button
            type="button"
            onClick={handleDelete}
            className="h-13 rounded-2xl bg-slate-900/80 hover:bg-slate-800 active:scale-95 border border-white/5 text-slate-300 transition flex items-center justify-center cursor-pointer"
            title="Borrar último"
          >
            <Delete className="w-5 h-5 text-amber-400" />
          </button>
        </div>

        {/* Exit back to tables button */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onGoToTables();
            }}
            className="w-full py-3 px-4 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer active:scale-95 border border-white/5"
          >
            <ArrowLeft className="w-4 h-4 text-emerald-400" />
            <span>Volver al Control de Mesas (Empleado)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
