import React, { useState } from 'react';
import { 
  Vault, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Lock, 
  Unlock, 
  AlertCircle, 
  Plus, 
  Minus, 
  Printer, 
  CheckCircle2, 
  DollarSign,
  Banknote,
  QrCode
} from 'lucide-react';
import { CashMovement, CashShift, UserRole } from '../../types';
import { formatDateTime, formatMoney } from '../../utils/pricing';
import { sound } from '../../utils/audio';

interface CashViewProps {
  cashShift: CashShift;
  userRole: UserRole;
  onOpenShift: (initialBalance: number, notes: string) => void;
  onCloseShift: (countedCash: number, notes: string) => void;
  onAddMovement: (type: 'INCOME' | 'EXPENSE', amount: number, reason: string) => void;
}

export const CashView: React.FC<CashViewProps> = ({
  cashShift,
  userRole,
  onOpenShift,
  onCloseShift,
  onAddMovement,
}) => {
  const isOpen = cashShift.status === 'OPEN';

  // Modals state
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [movementType, setMovementType] = useState<'INCOME' | 'EXPENSE'>('EXPENSE');

  // Form states
  const [initialBalanceInput, setInitialBalanceInput] = useState('150');
  const [countedCashInput, setCountedCashInput] = useState('');
  const [movementAmountInput, setMovementAmountInput] = useState('');
  const [movementReasonInput, setMovementReasonInput] = useState('');
  const [notesInput, setNotesInput] = useState('');

  // Expected cash in register
  const expectedCash =
    cashShift.initialBalance +
    cashShift.totalCashSales +
    cashShift.totalIncomes -
    cashShift.totalExpenses;

  const handleOpenSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sound.playCashRegister();
    onOpenShift(parseFloat(initialBalanceInput) || 0, notesInput.trim());
    setShowOpenModal(false);
    setNotesInput('');
  };

  const handleCloseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sound.playCashRegister();
    const counted = parseFloat(countedCashInput) || 0;
    onCloseShift(counted, notesInput.trim());
    setShowCloseModal(false);
    setNotesInput('');
    setCountedCashInput('');
  };

  const handleMovementSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    const amount = parseFloat(movementAmountInput) || 0;
    if (amount <= 0 || !movementReasonInput.trim()) return;

    onAddMovement(movementType, amount, movementReasonInput.trim());
    setShowMovementModal(false);
    setMovementAmountInput('');
    setMovementReasonInput('');
  };

  return (
    <div className="space-y-4">
      {/* Top Status Banner */}
      <div
        className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg ${
          isOpen
            ? 'bg-gradient-to-r from-emerald-950/70 via-emerald-900/40 to-black/60 border-emerald-500/40'
            : 'bg-gradient-to-r from-slate-900 via-slate-800 to-black border-slate-700'
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
              isOpen ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-400'
            }`}
          >
            <Vault className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black text-white">Control de Caja y Turnos</h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-black uppercase ${
                  isOpen
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-700 text-slate-300 border border-slate-600'
                }`}
              >
                {isOpen ? 'Caja Abierta' : 'Caja Cerrada'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {isOpen
                ? `Abierta el ${formatDateTime(cashShift.openedAt)} por ${cashShift.openedBy}`
                : 'Debes realizar la apertura de caja para el nuevo turno de trabajo.'}
            </p>
          </div>
        </div>

        {/* Action button */}
        <div>
          {isOpen ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  sound.playClick();
                  setMovementType('EXPENSE');
                  setShowMovementModal(true);
                }}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-white/10 transition active:scale-95 cursor-pointer flex items-center gap-1.5"
              >
                <Minus className="w-3.5 h-3.5 text-rose-400" />
                <span>Registrar Gasto</span>
              </button>

              <button
                onClick={() => {
                  sound.playClick();
                  setMovementType('INCOME');
                  setShowMovementModal(true);
                }}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-white/10 transition active:scale-95 cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-400" />
                <span>Ingreso Extra</span>
              </button>

              <button
                onClick={() => {
                  sound.playWarning();
                  setShowCloseModal(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold shadow-md shadow-rose-950/50 transition active:scale-95 cursor-pointer flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>CERRAR CAJA</span>
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                sound.playClick();
                setShowOpenModal(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-emerald-950/60 transition active:scale-95 cursor-pointer flex items-center gap-2"
            >
              <Unlock className="w-4 h-4" />
              <span>APERTURAR NUEVO TURNO</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Cash Balance Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Fondo Inicial */}
        <div className="p-4 rounded-2xl bg-black/40 border border-emerald-900/40">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wide">
            Fondo Inicial en Gaveta
          </div>
          <div className="text-xl sm:text-2xl font-black text-white font-digital mt-1">
            {formatMoney(cashShift.initialBalance)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Monto de cambio inicial
          </div>
        </div>

        {/* Ventas Efectivo */}
        <div className="p-4 rounded-2xl bg-black/40 border border-emerald-900/40">
          <div className="text-xs font-bold text-emerald-400 uppercase tracking-wide flex items-center gap-1">
            <Banknote className="w-3.5 h-3.5" />
            Ventas en Efectivo
          </div>
          <div className="text-xl sm:text-2xl font-black text-emerald-300 font-digital mt-1">
            {formatMoney(cashShift.totalCashSales)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Ingresado a la gaveta
          </div>
        </div>

        {/* Ventas QR / Bancos */}
        <div className="p-4 rounded-2xl bg-black/40 border border-emerald-900/40">
          <div className="text-xs font-bold text-cyan-400 uppercase tracking-wide flex items-center gap-1">
            <QrCode className="w-3.5 h-3.5" />
            Ventas QR / Transferencia
          </div>
          <div className="text-xl sm:text-2xl font-black text-cyan-300 font-digital mt-1">
            {formatMoney(cashShift.totalQRSales + cashShift.totalTransferSales)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Directo a cuenta bancaria
          </div>
        </div>

        {/* Expected Cash in drawer */}
        <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/20 to-black border border-amber-500/40 shadow-lg">
          <div className="text-xs font-bold text-amber-300 uppercase tracking-wide">
            Efectivo Esperado en Gaveta
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-400 font-digital mt-1">
            {formatMoney(expectedCash)}
          </div>
          <div className="text-[10px] text-slate-300 mt-0.5">
            Inicial + Ventas Efec. + Ingresos - Gastos
          </div>
        </div>
      </div>

      {/* Movements breakdown & expenses */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Movements History */}
        <div className="lg:col-span-2 p-4 rounded-2xl bg-black/40 border border-emerald-950 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-white">
              Movimientos del Turno (Ingresos y Gastos)
            </h3>
            <div className="text-xs text-slate-400">
              {cashShift.movements.length} registro(s)
            </div>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {cashShift.movements.length > 0 ? (
              cashShift.movements.map((mov) => (
                <div
                  key={mov.id}
                  className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        mov.type === 'INCOME'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-rose-500/20 text-rose-400'
                      }`}
                    >
                      {mov.type === 'INCOME' ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{mov.reason}</div>
                      <div className="text-[10px] text-slate-400">
                        {formatDateTime(mov.timestamp)} • Por: {mov.registeredBy}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`font-digital font-bold text-sm shrink-0 ${
                      mov.type === 'INCOME' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {mov.type === 'INCOME' ? '+' : '-'}
                    {formatMoney(mov.amount)}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-xs text-slate-400">
                No hay ingresos ni gastos adicionales registrados en este turno.
              </div>
            )}
          </div>
        </div>

        {/* Shift Cash Balance Summary Card */}
        <div className="p-4 rounded-2xl bg-black/40 border border-emerald-950 space-y-3">
          <h3 className="text-sm font-extrabold text-white">Arqueo Rápido de Gaveta</h3>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between text-slate-300">
              <span>(+) Monto Apertura:</span>
              <span className="font-mono text-white">{formatMoney(cashShift.initialBalance)}</span>
            </div>
            <div className="flex justify-between text-emerald-400 font-semibold">
              <span>(+) Ventas Efectivo:</span>
              <span className="font-mono">{formatMoney(cashShift.totalCashSales)}</span>
            </div>
            <div className="flex justify-between text-emerald-300">
              <span>(+) Ingresos Extras:</span>
              <span className="font-mono">{formatMoney(cashShift.totalIncomes)}</span>
            </div>
            <div className="flex justify-between text-rose-400">
              <span>(-) Gastos y Retiros:</span>
              <span className="font-mono">-{formatMoney(cashShift.totalExpenses)}</span>
            </div>

            <div className="pt-2 border-t border-white/10 flex justify-between font-bold text-sm text-amber-300">
              <span>(=) Total en Gaveta:</span>
              <span className="font-digital text-base">{formatMoney(expectedCash)}</span>
            </div>

            <div className="pt-2 border-t border-white/10 flex justify-between text-xs text-cyan-400">
              <span>En Banco (QR/Transf):</span>
              <span className="font-mono font-bold">
                {formatMoney(cashShift.totalQRSales + cashShift.totalTransferSales)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL 1: Apertura de Caja */}
      {showOpenModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#09150e] border border-emerald-500/40 shadow-2xl p-5 text-white space-y-4">
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <Unlock className="w-5 h-5 text-emerald-400" />
              Apertura de Turno de Caja
            </h3>
            <p className="text-xs text-slate-400">
              Ingresa el dinero en efectivo que hay en la gaveta como base para cambio.
            </p>

            <form onSubmit={handleOpenSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Monto Inicial de Apertura (Bs):
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-amber-400 font-bold">Bs</span>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={initialBalanceInput}
                    onChange={(e) => setInitialBalanceInput(e.target.value)}
                    required
                    autoFocus
                    className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-black/60 border border-emerald-800 text-white font-digital font-bold text-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Observaciones / Notas (Opcional):
                </label>
                <input
                  type="text"
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Ej: Turno tarde, billetes de 10 y 20 Bs"
                  className="w-full px-3.5 py-2 rounded-xl bg-black/60 border border-emerald-800 text-xs text-white"
                />
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowOpenModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-lg"
                >
                  ABRIR CAJA
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Registrar Gasto o Ingreso */}
      {showMovementModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#09150e] border border-emerald-500/40 shadow-2xl p-5 text-white space-y-4">
            <h3 className="text-base font-extrabold text-white">
              {movementType === 'INCOME' ? 'Registrar Ingreso Extra' : 'Registrar Gasto o Retiro'}
            </h3>

            <form onSubmit={handleMovementSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Monto en Bolivianos (Bs):
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-amber-400 font-bold">Bs</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={movementAmountInput}
                    onChange={(e) => setMovementAmountInput(e.target.value)}
                    required
                    autoFocus
                    className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-black/60 border border-emerald-800 text-white font-digital font-bold text-base"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Motivo o Concepto:
                </label>
                <input
                  type="text"
                  value={movementReasonInput}
                  onChange={(e) => setMovementReasonInput(e.target.value)}
                  placeholder={
                    movementType === 'INCOME'
                      ? 'Ej: Aporte extra para cambio'
                      : 'Ej: Compra de 2 bolsas de hielo, servilletas, etc.'
                  }
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-emerald-800 text-white text-sm"
                />
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowMovementModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={`flex-1 py-2.5 rounded-xl text-white text-xs font-extrabold shadow-lg ${
                    movementType === 'INCOME'
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  GUARDAR MOVIMIENTO
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Cierre de Caja y Arqueo */}
      {showCloseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-[#09150e] border border-rose-500/40 shadow-2xl p-5 sm:p-6 text-white space-y-4">
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <Lock className="w-5 h-5 text-rose-400" />
              Cierre de Turno y Arqueo de Caja
            </h3>

            <div className="p-3 rounded-xl bg-black/50 border border-white/10 space-y-1 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Efectivo Esperado en Gaveta:</span>
                <span className="font-digital font-bold text-amber-300 text-sm">
                  {formatMoney(expectedCash)}
                </span>
              </div>
              <div className="flex justify-between text-slate-400 text-[11px]">
                <span>Cobros con QR/Banco:</span>
                <span className="font-digital">
                  {formatMoney(cashShift.totalQRSales + cashShift.totalTransferSales)}
                </span>
              </div>
            </div>

            <form onSubmit={handleCloseSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-200 mb-1">
                  Efectivo Real Contado en Gaveta (Bs):
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-amber-400 font-bold">Bs</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    placeholder={expectedCash.toFixed(2)}
                    value={countedCashInput}
                    onChange={(e) => setCountedCashInput(e.target.value)}
                    required
                    autoFocus
                    className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-black/60 border border-rose-900 focus:border-rose-400 text-white font-digital font-bold text-xl"
                  />
                </div>
              </div>

              {/* Difference Calculation */}
              {countedCashInput !== '' && (
                <div
                  className={`p-3 rounded-xl border flex items-center justify-between text-xs font-bold ${
                    parseFloat(countedCashInput) - expectedCash === 0
                      ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                      : parseFloat(countedCashInput) - expectedCash > 0
                      ? 'bg-cyan-950/40 border-cyan-500/40 text-cyan-300'
                      : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                  }`}
                >
                  <span>Diferencia de Caja:</span>
                  <span className="font-digital text-sm">
                    {parseFloat(countedCashInput) - expectedCash === 0
                      ? 'EXACTO (Bs 0.00)'
                      : parseFloat(countedCashInput) - expectedCash > 0
                      ? `SOBRANTE: +${formatMoney(parseFloat(countedCashInput) - expectedCash)}`
                      : `FALTANTE: ${formatMoney(parseFloat(countedCashInput) - expectedCash)}`}
                  </span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Observaciones de Cierre (Opcional):
                </label>
                <input
                  type="text"
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Ej: Se dejan 100 Bs para el turno noche"
                  className="w-full px-3.5 py-2 rounded-xl bg-black/60 border border-emerald-800 text-xs text-white"
                />
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCloseModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-lg"
                >
                  CONFIRMAR CIERRE
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
