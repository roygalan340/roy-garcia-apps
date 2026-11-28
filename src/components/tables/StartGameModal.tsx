import React, { useState, useEffect } from 'react';
import { X, Play, User, DollarSign, Clock, RotateCcw } from 'lucide-react';
import { PricingConfig, Table } from '../../types';
import { sound } from '../../utils/audio';

interface StartGameModalProps {
  table: Table;
  pricingConfig: PricingConfig;
  isOpen: boolean;
  onClose: () => void;
  onConfirmStart: (
    table: Table,
    clientName: string,
    customHourlyRate: number,
    notes: string
  ) => void;
}

export const StartGameModal: React.FC<StartGameModalProps> = ({
  table,
  pricingConfig,
  isOpen,
  onClose,
  onConfirmStart,
}) => {
  const generalRate = pricingConfig.generalHourlyRate;
  const initialRate = table.hourlyRate ?? generalRate;

  const [clientName, setClientName] = useState(table.reservation?.clientName || '');
  const [rate, setRate] = useState<number>(initialRate);
  const [notes, setNotes] = useState('');

  // Sincronizar automáticamente la tarifa cada vez que se abre la ventana o cambia la mesa/configuración
  useEffect(() => {
    if (isOpen) {
      const activeRate = table.hourlyRate ?? pricingConfig.generalHourlyRate;
      setRate(activeRate);
      setClientName(table.reservation?.clientName || '');
      setNotes('');
    }
  }, [isOpen, table, pricingConfig]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sound.playBallHit();
    onConfirmStart(table, clientName.trim(), Number(rate) || initialRate, notes.trim());
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-md rounded-2xl bg-[#09150e] border border-emerald-500/30 shadow-2xl p-5 sm:p-6 text-white space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-900 border-2 border-amber-400 flex items-center justify-center font-digital font-black text-amber-300 text-lg">
              {table.number}
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">Iniciar Partida</h3>
              <p className="text-xs text-slate-400">{table.name}</p>
            </div>
          </div>

          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Client / Player Name */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-emerald-400" />
              Nombre del Cliente o Jugador (Opcional):
            </label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Ej: Marcelo, Mesa Amigos, etc."
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-emerald-800/60 focus:border-emerald-400 focus:outline-none text-white text-sm"
            />
          </div>

          {/* Rate per Hour in Bs */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-amber-400" />
                Tarifa por Hora (Bs):
              </label>
              <button
                type="button"
                onClick={() => setRate(pricingConfig.generalHourlyRate)}
                className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-semibold cursor-pointer"
                title="Usar tarifa general configurada en administración"
              >
                <RotateCcw className="w-3 h-3" />
                General: {pricingConfig.generalHourlyRate} Bs/h
              </button>
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-2.5 text-amber-400 font-bold text-sm">
                Bs
              </span>
              <input
                type="number"
                step="0.5"
                min="1"
                value={rate}
                onChange={(e) => setRate(parseFloat(e.target.value) || 0)}
                className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-black/50 border border-emerald-800/60 focus:border-amber-400 focus:outline-none text-white font-digital font-bold text-base"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {rate === pricingConfig.generalHourlyRate 
                ? `Usando la tarifa general del salón (${pricingConfig.generalHourlyRate} Bs/h).` 
                : `Tarifa ajustada para esta partida (Tarifa general: ${pricingConfig.generalHourlyRate} Bs/h).`}
            </p>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Notas u observaciones (Opcional):
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Torneo, promoción 2x1, taco propio"
              className="w-full px-3.5 py-2 rounded-xl bg-black/50 border border-emerald-800/60 focus:border-emerald-400 focus:outline-none text-white text-xs"
            />
          </div>

          {/* Rate Policy Reminder */}
          <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-800/30 flex items-start gap-2.5">
            <Clock className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-[11px] text-slate-300 space-y-0.5">
              <p className="font-semibold text-white">Cronómetro Automático Seguro</p>
              <p>
                Al iniciar, se guardará la marca de tiempo exacta. Si se cierra la app o se reinicia el teléfono, el tiempo y el monto seguirán calculándose fielmente.
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="pt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              className="flex-1 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              className="flex-2 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-extrabold text-sm shadow-lg shadow-emerald-950/60 flex items-center justify-center gap-2 transition active:scale-95 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              INICIAR CRONÓMETRO
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
