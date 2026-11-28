import React, { useState } from 'react';
import { X, Trash2, Save, AlertTriangle } from 'lucide-react';
import { Table, TableType } from '../../types';
import { sound } from '../../utils/audio';
import { TABLE_COLOR_THEMES, getTableColorTheme } from '../../utils/tableColors';

interface TableEditModalProps {
  table: Table | null;
  isOpen: boolean;
  onClose: () => void;
  onSaveTable: (updated: Partial<Table> & { id: string }) => void;
  onDeleteTable: (tableId: string) => void;
  isNew?: boolean;
  nextNumber?: number;
  generalHourlyRate?: number;
}

export const TableEditModal: React.FC<TableEditModalProps> = ({
  table,
  isOpen,
  onClose,
  onSaveTable,
  onDeleteTable,
  isNew = false,
  nextNumber = 1,
  generalHourlyRate = 20,
}) => {
  const [name, setName] = useState(table?.name || `Mesa ${nextNumber} - Pool`);
  const [number, setNumber] = useState(table?.number || nextNumber);
  const [type, setType] = useState<TableType>(table?.type || 'pool');
  const [customRateStr, setCustomRateStr] = useState(
    table?.hourlyRate !== null && table?.hourlyRate !== undefined
      ? table.hourlyRate.toString()
      : ''
  );
  const [selectedColor, setSelectedColor] = useState<string>(table?.color || '');
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    const rateVal = customRateStr.trim() === '' ? null : parseFloat(customRateStr);

    onSaveTable({
      id: table?.id || `tbl-${Date.now()}`,
      number: Number(number) || nextNumber,
      name: name.trim() || `Mesa ${number}`,
      type,
      color: selectedColor || undefined,
      hourlyRate: rateVal,
      isActive: true,
      status: table?.status || 'AVAILABLE',
      currentSession: table?.currentSession || null,
      reservation: table?.reservation || null,
    });
    onClose();
  };

  const handleDeleteClick = () => {
    if (!table) return;
    if (table.status !== 'AVAILABLE') {
      sound.playWarning();
      setErrorMessage('No se puede eliminar una mesa que está ocupada o reservada.');
      return;
    }
    setErrorMessage('');
    setShowConfirmDelete(true);
  };

  const handleConfirmDelete = () => {
    if (!table) return;
    sound.playWarning();
    onDeleteTable(table.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-md rounded-2xl bg-[#09150e] border border-emerald-500/30 shadow-2xl p-5 sm:p-6 text-white space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <h3 className="text-base font-extrabold text-white">
            {isNew ? 'Nueva Mesa de Billar' : `Configurar ${table?.name}`}
          </h3>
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
        <form onSubmit={handleSave} className="space-y-3.5">
          {/* Number & Name */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Número:
              </label>
              <input
                type="number"
                min="1"
                value={number}
                onChange={(e) => setNumber(parseInt(e.target.value) || 1)}
                className="w-full px-3 py-2 rounded-xl bg-black/50 border border-emerald-800 text-white font-digital font-bold text-center"
                required
              />
            </div>

            <div className="col-span-2">
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Nombre de la Mesa:
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: Mesa 6 - Pool VIP"
                className="w-full px-3 py-2 rounded-xl bg-black/50 border border-emerald-800 text-white text-sm"
                required
              />
            </div>
          </div>

          {/* Table Type */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Tipo de Mesa:
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 'pool' as TableType, label: 'Pool' },
                { id: 'carambola' as TableType, label: 'Carambola' },
                { id: 'snooker' as TableType, label: 'Snooker' },
                { id: 'vip' as TableType, label: 'VIP' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id)}
                  className={`py-1.5 px-2 rounded-xl text-xs font-bold border transition ${
                    type === t.id
                      ? 'bg-emerald-600 text-white border-emerald-400'
                      : 'bg-black/40 text-slate-400 border-white/5 hover:border-emerald-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Hourly Rate */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-300">
                Tarifa por Hora (Bs):
              </label>
              <button
                type="button"
                onClick={() => setCustomRateStr('')}
                className="text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
              >
                Usar tarifa general ({generalHourlyRate} Bs/h)
              </button>
            </div>
            <div className="relative">
              <span className="absolute left-3 top-2 text-amber-400 font-bold text-xs">
                Bs
              </span>
              <input
                type="number"
                step="0.5"
                placeholder={`Dejar vacío para usar general (${generalHourlyRate} Bs/h)`}
                value={customRateStr}
                onChange={(e) => setCustomRateStr(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/50 border border-emerald-800 focus:border-amber-400 focus:outline-none text-white text-xs sm:text-sm"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {customRateStr.trim() === ''
                ? `Esta mesa usará la tarifa general de ${generalHourlyRate} Bs/hora configurada en Admin.`
                : `Tarifa especial para esta mesa: ${customRateStr} Bs/hora (general: ${generalHourlyRate} Bs/h).`}
            </p>
          </div>

          {/* Color del Cuadro de la Mesa */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-300">
                Color del Cuadro de la Mesa:
              </label>
              <button
                type="button"
                onClick={() => setSelectedColor('')}
                className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
              >
                Color automático (Mesa #{number})
              </button>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {TABLE_COLOR_THEMES.map((th) => {
                const autoTheme = getTableColorTheme(Number(number) || 1);
                const isSelected = selectedColor ? selectedColor === th.id : autoTheme.id === th.id;

                return (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setSelectedColor(th.id)}
                    className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border text-[10px] font-bold transition cursor-pointer ${
                      isSelected
                        ? 'border-white ring-2 ring-white/60 bg-white/15'
                        : 'border-white/10 hover:border-white/20 bg-black/40 text-slate-400'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-white/30 shadow-sm"
                      style={{ backgroundColor: th.hex }}
                    />
                    <span className="truncate w-full text-center text-[9px] text-slate-300 font-medium">
                      {th.name.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {errorMessage && (
            <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-300 text-xs font-bold">
              {errorMessage}
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
            {!isNew && table && (
              <button
                type="button"
                onClick={handleDeleteClick}
                disabled={table.status !== 'AVAILABLE'}
                className="p-2.5 rounded-xl bg-rose-950/40 hover:bg-rose-900/60 disabled:opacity-30 disabled:pointer-events-none text-rose-300 border border-rose-800/40 transition cursor-pointer"
                title="Eliminar mesa libre"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onClose();
                }}
                className="py-2.5 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-950/50 flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Guardar Mesa</span>
              </button>
            </div>
          </div>
        </form>

        {/* IN-APP TABLE DELETION CONFIRMATION */}
        {showConfirmDelete && table && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl bg-[#09150e] border border-rose-500/50 shadow-2xl p-5 text-white space-y-3">
              <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-400" />
                ¿Eliminar {table.name}?
              </h4>
              <p className="text-xs text-slate-300">
                Esta acción borrará la mesa permanentemente. Solo es posible si la mesa está libre.
              </p>
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowConfirmDelete(false)}
                  className="flex-1 py-2 px-3 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-lg"
                >
                  SÍ, ELIMINAR
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
