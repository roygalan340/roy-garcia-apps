import React, { useState } from 'react';
import { X, CalendarClock, User, Phone, Check } from 'lucide-react';
import { Table, TableReservation } from '../../types';
import { sound } from '../../utils/audio';

interface ReservationModalProps {
  table: Table;
  isOpen: boolean;
  onClose: () => void;
  onConfirmReservation: (table: Table, reservation: TableReservation) => void;
}

export const ReservationModal: React.FC<ReservationModalProps> = ({
  table,
  isOpen,
  onClose,
  onConfirmReservation,
}) => {
  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('');
  const [time, setTime] = useState('19:00');
  const [notes, setNotes] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) return;

    sound.playClick();
    const res: TableReservation = {
      id: `res-${Date.now()}`,
      clientName: clientName.trim(),
      phone: phone.trim(),
      time,
      notes: notes.trim(),
      createdAt: Date.now(),
    };

    onConfirmReservation(table, res);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-md rounded-2xl bg-[#09150e] border border-cyan-500/40 shadow-2xl p-5 sm:p-6 text-white space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-cyan-950 border-2 border-cyan-400 flex items-center justify-center text-cyan-300">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">Reservar {table.name}</h3>
              <p className="text-xs text-slate-400">Bloquear mesa para una hora específica</p>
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
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-cyan-400" />
              Nombre del Cliente:
            </label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Ej: Ing. Jorge Suárez"
              required
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-cyan-900/60 focus:border-cyan-400 focus:outline-none text-white text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5 text-cyan-400" />
                Hora de Llegada:
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-black/50 border border-cyan-900/60 text-white font-digital font-bold text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-cyan-400" />
                Teléfono:
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ej: 71234567"
                className="w-full px-3 py-2 rounded-xl bg-black/50 border border-cyan-900/60 text-white text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Notas u observaciones (Opcional):
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: 4 personas, pide tacos de roble"
              className="w-full px-3.5 py-2 rounded-xl bg-black/50 border border-cyan-900/60 text-white text-xs"
            />
          </div>

          <div className="pt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              className="flex-2 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-cyan-950/50 flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              CONFIRMAR RESERVA
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
