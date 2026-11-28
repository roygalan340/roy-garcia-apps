import React, { useState } from 'react';
import { 
  X, 
  Clock, 
  CheckCircle, 
  ShoppingBag, 
  Receipt, 
  QrCode, 
  Banknote, 
  CreditCard,
  Printer,
  Maximize2,
  ZoomIn
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { PaymentMethod, Table } from '../../types';
import { 
  calculateActivePlayTimeMs, 
  calculateTableCost, 
  formatDateTime, 
  formatDurationHMS, 
  formatDurationHuman, 
  formatMoney, 
  formatTimeHHMM 
} from '../../utils/pricing';
import { sound } from '../../utils/audio';

interface CheckoutModalProps {
  table: Table;
  isOpen: boolean;
  onClose: () => void;
  onConfirmCheckout: (payload: {
    table: Table;
    playTimeMs: number;
    tableCost: number;
    productsCost: number;
    totalAmount: number;
    paymentMethod: PaymentMethod;
    amountPaid: number;
    changeGiven: number;
    notes: string;
  }) => void;
  onPreviewReceipt: (payload: {
    table: Table;
    playTimeMs: number;
    tableCost: number;
    productsCost: number;
    totalAmount: number;
    paymentMethod: PaymentMethod;
    amountPaid: number;
    changeGiven: number;
  }) => void;
  customQrUrl?: string;
  salonName?: string;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  table,
  isOpen,
  onClose,
  onConfirmCheckout,
  onPreviewReceipt,
  customQrUrl,
  salonName = 'Billar Control',
}) => {
  const session = table.currentSession;
  const now = Date.now();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('EFECTIVO');
  const [amountPaidStr, setAmountPaidStr] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [isQrZoomed, setIsQrZoomed] = useState(false);

  if (!isOpen || !session) return null;

  const playTimeMs = calculateActivePlayTimeMs(session, now);
  const tableCalc = calculateTableCost(
    playTimeMs,
    session.hourlyRateApplied,
    session.billingModeApplied,
    session.minChargeMinutesApplied
  );
  const productsCost = session.orders.reduce((sum, ord) => sum + ord.subtotal, 0);
  const totalAmount = tableCalc.cost + productsCost;

  // Tender / Change calculation
  const amountPaid = parseFloat(amountPaidStr) || totalAmount;
  const changeGiven = Math.max(0, amountPaid - totalAmount);

  const handleQuickCash = (amount: number) => {
    sound.playClick();
    setAmountPaidStr(amount.toString());
  };

  const handleFinalize = () => {
    sound.playCashRegister();
    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.8 },
        colors: ['#22c55e', '#eab308', '#38bdf8']
      });
    } catch {
      // Confetti fallback
    }

    onConfirmCheckout({
      table,
      playTimeMs,
      tableCost: tableCalc.cost,
      productsCost,
      totalAmount,
      paymentMethod,
      amountPaid: paymentMethod === 'EFECTIVO' ? amountPaid : totalAmount,
      changeGiven: paymentMethod === 'EFECTIVO' ? changeGiven : 0,
      notes,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto animate-in fade-in">
      <div className="w-full max-w-lg my-auto rounded-2xl bg-[#09150e] border border-amber-500/40 shadow-2xl text-white overflow-hidden space-y-4 p-5 sm:p-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-slate-900 border-2 border-amber-400 flex items-center justify-center font-digital font-black text-amber-300 text-lg">
              {table.number}
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-white">
                Cuenta y Cobro - {table.name}
              </h3>
              <p className="text-xs text-slate-400">
                Resumen final de partida y consumos
              </p>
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

        {/* Breakdown Card */}
        <div className="rounded-xl bg-black/40 border border-emerald-950 p-3.5 space-y-3">
          {/* Table time info */}
          <div className="flex items-center justify-between text-xs pb-2 border-b border-white/5">
            <div className="flex items-center gap-1.5 text-slate-300">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>Tiempo de Juego:</span>
              <span className="font-bold text-white font-digital text-sm">
                {formatDurationHMS(playTimeMs)}
              </span>
              <span className="text-slate-400">({formatDurationHuman(playTimeMs)})</span>
            </div>
            <div className="text-slate-400 text-[11px]">
              {formatTimeHHMM(session.startTime)} - {formatTimeHHMM(now)}
            </div>
          </div>

          {/* Subtotal Mesa */}
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <div>
              <span className="font-semibold text-slate-200">Uso de Mesa:</span>
              <p className="text-[11px] text-slate-400">{tableCalc.formulaDescription}</p>
            </div>
            <span className="font-bold font-digital text-white">
              {formatMoney(tableCalc.cost)}
            </span>
          </div>

          {/* Subtotal Products */}
          {session.orders.length > 0 && (
            <div className="pt-2 border-t border-white/5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-400">
                <span className="flex items-center gap-1">
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Consumos de Barra ({session.orders.length}):
                </span>
                <span className="font-digital font-bold">
                  {formatMoney(productsCost)}
                </span>
              </div>

              <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                {session.orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="flex items-center justify-between text-[11px] text-slate-300 bg-white/5 px-2 py-1 rounded-lg"
                  >
                    <span>
                      {ord.quantity}x {ord.name}
                    </span>
                    <span className="font-mono text-slate-200">
                      {formatMoney(ord.subtotal)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Grand Total Highlight */}
          <div className="pt-2 border-t border-amber-500/30 flex items-center justify-between bg-amber-500/10 -mx-3.5 -mb-3.5 p-3.5 rounded-b-xl">
            <span className="text-sm font-black text-amber-300 uppercase tracking-wide">
              TOTAL A COBRAR:
            </span>
            <span className="text-2xl font-black text-amber-400 font-digital tracking-wide">
              {formatMoney(totalAmount)}
            </span>
          </div>
        </div>

        {/* Payment Method Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide">
            Forma de Pago:
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { id: 'EFECTIVO' as PaymentMethod, label: 'Efectivo', icon: Banknote },
              { id: 'QR' as PaymentMethod, label: 'QR Simple', icon: QrCode },
              { id: 'TRANSFERENCIA' as PaymentMethod, label: 'Transf.', icon: CreditCard },
              { id: 'OTROS' as PaymentMethod, label: 'Otros', icon: Receipt },
            ].map((m) => {
              const Icon = m.icon;
              const isSelected = paymentMethod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setPaymentMethod(m.id);
                  }}
                  className={`flex flex-col items-center justify-center p-2 rounded-xl border text-xs font-bold transition active:scale-95 cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500/20 text-amber-300 border-amber-400 shadow-sm'
                      : 'bg-black/30 text-slate-400 border-white/5 hover:border-emerald-900/40'
                  }`}
                >
                  <Icon className="w-4 h-4 mb-1" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Payment Detail: Cash Tender & Change */}
        {paymentMethod === 'EFECTIVO' && (
          <div className="p-3 rounded-xl bg-black/40 border border-emerald-900/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-300">
                Paga con (Bs):
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleQuickCash(totalAmount)}
                  className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-700/50 text-[10px] font-bold"
                >
                  Exacto
                </button>
                {[20, 50, 100, 200].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleQuickCash(val)}
                    className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 text-[10px] font-bold"
                  >
                    {val} Bs
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <span className="absolute left-3 top-2 text-amber-400 font-bold">Bs</span>
              <input
                type="number"
                step="0.5"
                placeholder={totalAmount.toFixed(2)}
                value={amountPaidStr}
                onChange={(e) => setAmountPaidStr(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-black/60 border border-emerald-800 focus:border-amber-400 focus:outline-none text-white font-digital font-bold text-base"
              />
            </div>

            {/* Change Display */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-semibold text-slate-300">Cambio a Devolver:</span>
              <span
                className={`text-lg font-black font-digital ${
                  changeGiven > 0 ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                {formatMoney(changeGiven)}
              </span>
            </div>
          </div>
        )}

        {/* Payment Detail: QR Code */}
        {paymentMethod === 'QR' && (
          <div className="space-y-2">
            <div 
              onClick={() => {
                sound.playClick();
                setIsQrZoomed(true);
              }}
              className="group p-3 rounded-2xl bg-gradient-to-r from-emerald-950/60 to-black/60 border border-emerald-500/40 hover:border-amber-400 flex items-center justify-between gap-3 cursor-pointer transition active:scale-[0.99] shadow-lg"
              title="Haz clic para agrandar el código QR"
            >
              <div className="flex items-center gap-3">
                <div className="relative p-2 rounded-xl bg-white shrink-0 shadow-md transition-transform group-hover:scale-105">
                  <img
                    src={
                      customQrUrl ||
                      `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=10&data=${encodeURIComponent(
                        `PAGO_SIMPLE_BILLAR_${table.name.replace(/\s+/g, '_')}_BS_${totalAmount.toFixed(2)}`
                      )}`
                    }
                    alt="QR Cobro"
                    className="w-20 h-20 sm:w-24 sm:h-24 object-contain"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 rounded-xl transition-opacity flex items-center justify-center text-white">
                    <ZoomIn className="w-6 h-6 text-amber-300 drop-shadow" />
                  </div>
                </div>

                <div className="text-xs space-y-1">
                  <div className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    <QrCode className="w-3 h-3 text-emerald-400" />
                    <span>QR Simple Bolivia</span>
                  </div>
                  <p className="font-bold text-white text-sm">
                    {formatMoney(totalAmount)}
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Compatible con cualquier banca móvil (BNB, BCP, Banco Unión, Fie, etc.).
                  </p>
                </div>
              </div>

              {/* Click to expand badge */}
              <div className="flex flex-col items-center justify-center gap-1 shrink-0 px-2 py-2 rounded-xl bg-amber-500/20 text-amber-300 group-hover:bg-amber-500 group-hover:text-slate-950 border border-amber-500/30 transition">
                <Maximize2 className="w-5 h-5 animate-pulse" />
                <span className="text-[10px] font-black uppercase text-center leading-tight">
                  Toca para<br/>agrandar
                </span>
              </div>
            </div>

            <p className="text-center text-[11px] text-amber-400/90 font-medium">
              👉 <strong>Toca el código QR</strong> para agrandarlo a pantalla completa y que el cliente pueda escanearlo fácilmente desde su celular.
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="pt-2 flex flex-col sm:flex-row items-center gap-2">
          {/* Ticket preview button */}
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onPreviewReceipt({
                table,
                playTimeMs,
                tableCost: tableCalc.cost,
                productsCost,
                totalAmount,
                paymentMethod,
                amountPaid: paymentMethod === 'EFECTIVO' ? amountPaid : totalAmount,
                changeGiven: paymentMethod === 'EFECTIVO' ? changeGiven : 0,
              });
            }}
            className="w-full sm:w-auto py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Printer className="w-4 h-4 text-amber-400" />
            <span>Ver Ticket</span>
          </button>

          <button
            type="button"
            onClick={handleFinalize}
            className="w-full sm:flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 via-green-600 to-emerald-600 hover:from-emerald-500 hover:to-green-500 text-white font-black text-sm shadow-xl shadow-emerald-950/70 flex items-center justify-center gap-2 transition active:scale-95 cursor-pointer"
          >
            <CheckCircle className="w-5 h-5 text-amber-300" />
            <span>COBRAR Y LIBERAR MESA</span>
          </button>
        </div>
      </div>

      {/* FULLSCREEN ENLARGED QR MODAL */}
      {isQrZoomed && (
        <div 
          onClick={() => {
            sound.playClick();
            setIsQrZoomed(false);
          }}
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/95 backdrop-blur-lg animate-in fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white text-slate-900 p-6 sm:p-7 shadow-2xl border-4 border-amber-400 flex flex-col items-center text-center space-y-4 animate-in zoom-in-95"
          >
            {/* Top close button */}
            <div className="w-full flex items-center justify-between pb-2 border-b border-slate-200">
              <div className="text-left">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                  QR SIMPLE BOLIVIA
                </span>
                <h3 className="text-sm font-black text-slate-800 uppercase mt-0.5">
                  {salonName}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setIsQrZoomed(false);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition cursor-pointer"
                title="Cerrar vista ampliada"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Table & Total Amount */}
            <div>
              <div className="text-xs font-bold text-slate-500 uppercase">
                {table.name}
              </div>
              <div className="text-3xl sm:text-4xl font-black font-digital text-slate-950 mt-0.5">
                {formatMoney(totalAmount)}
              </div>
            </div>

            {/* Giant QR Code */}
            <div className="p-3.5 bg-slate-50 rounded-2xl border-2 border-slate-200 shadow-inner">
              <img
                src={
                  customQrUrl ||
                  `https://api.qrserver.com/v1/create-qr-code/?size=380x380&margin=15&data=${encodeURIComponent(
                    `PAGO_SIMPLE_BILLAR_${table.name.replace(/\s+/g, '_')}_BS_${totalAmount.toFixed(2)}`
                  )}`
                }
                alt="Código QR Ampliado"
                className="w-64 h-64 sm:w-72 sm:h-72 object-contain rounded-xl select-none"
              />
            </div>

            {/* Banking instructions */}
            <div className="space-y-1">
              <p className="text-xs font-extrabold text-slate-800">
                Apunta la cámara de tu app bancaria
              </p>
              <p className="text-[11px] text-slate-500 max-w-xs leading-relaxed">
                Compatible con BNB, BCP, Banco Unión, BancoSol, Fie, Mercantil, Ganadero o cualquier banco con QR Simple.
              </p>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setIsQrZoomed(false);
              }}
              className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs uppercase tracking-wider transition active:scale-95 cursor-pointer shadow-lg"
            >
              CERRAR / VOLVER AL COBRO
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
