import React, { useState } from 'react';
import { X, Lock, ShieldCheck, UserCheck, Delete } from 'lucide-react';
import { UserRole } from '../../types';
import { sound } from '../../utils/audio';

interface PinModalProps {
  currentRole: UserRole;
  adminPin: string;
  isOpen: boolean;
  onClose: () => void;
  onRoleChanged: (newRole: UserRole) => void;
}

export const PinModal: React.FC<PinModalProps> = ({
  currentRole,
  adminPin,
  isOpen,
  onClose,
  onRoleChanged,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  if (!isOpen) return null;

  const handleDigit = (digit: string) => {
    sound.playClick();
    setError(false);
    if (pin.length < 6) {
      const nextPin = pin + digit;
      setPin(nextPin);

      // Auto check when length reaches 4
      if (nextPin.length === adminPin.length) {
        if (nextPin === adminPin) {
          sound.playCashRegister();
          onRoleChanged('ADMIN');
          setPin('');
          onClose();
        } else {
          sound.playWarning();
          setError(true);
          setTimeout(() => {
            setPin('');
            setError(false);
          }, 800);
        }
      }
    }
  };

  const handleDelete = () => {
    sound.playClick();
    setPin((prev) => prev.slice(0, -1));
    setError(false);
  };

  const handleSwitchToEmployee = () => {
    sound.playClick();
    onRoleChanged('EMPLOYEE');
    setPin('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in">
      <div className="w-full max-w-xs rounded-3xl bg-[#09150e] border border-amber-500/40 shadow-2xl p-6 text-white space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-amber-400" />
            <h3 className="text-sm font-extrabold text-white">Acceso de Seguridad</h3>
          </div>
          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="p-1 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current status info */}
        <div className="text-center space-y-1">
          <div className="text-xs text-slate-400">Modo actual:</div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-amber-300">
            {currentRole === 'ADMIN' ? (
              <>
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span>ADMINISTRADOR (Total)</span>
              </>
            ) : (
              <>
                <UserCheck className="w-4 h-4 text-emerald-400" />
                <span>EMPLEADO (Operativo)</span>
              </>
            )}
          </div>
        </div>

        {/* PIN display dots */}
        <div className="py-2 text-center">
          <p className="text-xs text-slate-400 mb-2">Ingresa el PIN de Administrador:</p>
          <div className="flex items-center justify-center gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`w-4 h-4 rounded-full border-2 transition-all ${
                  error
                    ? 'border-rose-500 bg-rose-500/50 animate-bounce'
                    : idx < pin.length
                    ? 'border-amber-400 bg-amber-400 shadow-sm shadow-amber-400/50 scale-110'
                    : 'border-white/20 bg-black/40'
                }`}
              />
            ))}
          </div>
          {error && (
            <p className="text-xs font-bold text-rose-400 mt-2">PIN Incorrecto</p>
          )}
        </div>

        {/* Numeric keypad */}
        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="h-12 rounded-2xl bg-black/50 hover:bg-emerald-950/60 active:scale-95 border border-white/10 text-xl font-bold font-digital text-white transition flex items-center justify-center cursor-pointer"
            >
              {digit}
            </button>
          ))}

          {/* Switch to employee or clear */}
          {currentRole === 'ADMIN' ? (
            <button
              type="button"
              onClick={handleSwitchToEmployee}
              className="h-12 rounded-2xl bg-rose-950/60 hover:bg-rose-900/60 border border-rose-800/40 text-[10px] font-black text-rose-300 transition flex flex-col items-center justify-center cursor-pointer active:scale-95"
              title="Bloquear a modo Empleado"
            >
              <span>Bloquear</span>
              <span className="text-[9px] text-slate-300">Empleado</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setPin('');
                setError(false);
              }}
              className="h-12 rounded-2xl bg-slate-900 hover:bg-slate-800 text-[10px] font-bold text-slate-400 transition flex items-center justify-center cursor-pointer active:scale-95 border border-white/5"
            >
              Borrar
            </button>
          )}

          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-12 rounded-2xl bg-black/50 hover:bg-emerald-950/60 active:scale-95 border border-white/10 text-xl font-bold font-digital text-white transition flex items-center justify-center cursor-pointer"
          >
            0
          </button>

          <button
            type="button"
            onClick={handleDelete}
            className="h-12 rounded-2xl bg-slate-900 hover:bg-slate-800 active:scale-95 border border-white/10 text-slate-300 transition flex items-center justify-center cursor-pointer"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
