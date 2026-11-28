import React from 'react';
import { X, Printer, Share2, Check, Copy } from 'lucide-react';
import { SaleRecord, SalonSettings } from '../../types';
import { formatDateTime, formatDurationHMS, formatDurationHuman, formatMoney } from '../../utils/pricing';
import { sound } from '../../utils/audio';

interface ReceiptModalProps {
  sale: SaleRecord | null;
  settings: SalonSettings;
  isOpen: boolean;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  sale,
  settings,
  isOpen,
  onClose,
}) => {
  const [copied, setCopied] = React.useState(false);

  if (!isOpen || !sale) return null;

  const handlePrint = () => {
    sound.playClick();
    window.print();
  };

  const handleCopyText = () => {
    sound.playClick();
    const lines = [
      `🎱 *${settings.salonName}*`,
      `${settings.salonSubtitle}`,
      `📍 ${settings.address}`,
      `📞 Tel: ${settings.phone}`,
      `---------------------------------`,
      `*COMPROBANTE:* ${sale.opNumber}`,
      `*FECHA:* ${formatDateTime(sale.timestamp)}`,
      `*MESA:* ${sale.tableName || 'Venta de Barra'}`,
      sale.playTimeMs ? `*TIEMPO:* ${formatDurationHMS(sale.playTimeMs)} (${formatDurationHuman(sale.playTimeMs)})` : null,
      sale.playTimeMs ? `*USO MESA:* ${formatMoney(sale.tableCost)}` : null,
      sale.products && sale.products.length > 0 ? `\n*CONSUMOS:*` : null,
      ...(sale.products || []).map((p) => `• ${p.quantity}x ${p.name} = ${formatMoney(p.subtotal)}`),
      `---------------------------------`,
      `*TOTAL COBRADO:* ${formatMoney(sale.totalAmount)}`,
      `*MÉTODO DE PAGO:* ${sale.paymentMethod}`,
      sale.paymentMethod === 'EFECTIVO' ? `*PAGÓ CON:* ${formatMoney(sale.amountPaid || sale.totalAmount)}` : null,
      sale.paymentMethod === 'EFECTIVO' && sale.changeGiven ? `*CAMBIO:* ${formatMoney(sale.changeGiven)}` : null,
      `*ATENDIDO POR:* ${sale.cashierName}`,
      `---------------------------------`,
      `¡Gracias por su preferencia! 🎱`
    ].filter(Boolean).join('\n');

    navigator.clipboard.writeText(lines).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto animate-in fade-in">
      <div className="w-full max-w-sm my-auto space-y-4">
        {/* Actions bar above receipt */}
        <div className="flex items-center justify-between text-white">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
            <Printer className="w-4 h-4 text-amber-400" />
            <span>Ticket de Venta</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyText}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-700/50 text-emerald-300 text-xs font-bold transition cursor-pointer"
              title="Copiar texto para WhatsApp"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copiado' : 'WhatsApp'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition cursor-pointer shadow-md"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir</span>
            </button>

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
        </div>

        {/* Authentic Thermal Receipt Paper */}
        <div className="receipt-paper p-5 sm:p-6 rounded-lg text-slate-800 font-mono text-xs select-text">
          {/* Salon Header */}
          <div className="text-center pb-3 border-b border-dashed border-slate-400 space-y-0.5">
            <h2 className="text-base font-black tracking-wider text-slate-900">
              {settings.salonName}
            </h2>
            <p className="text-[10px] text-slate-600">{settings.salonSubtitle}</p>
            <p className="text-[10px] text-slate-500">{settings.address}</p>
            <p className="text-[10px] text-slate-500">Tel: {settings.phone}</p>
          </div>

          {/* Operation & Date */}
          <div className="py-2.5 border-b border-dashed border-slate-300 space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="font-bold">No. Ticket:</span>
              <span className="font-black text-slate-900">{sale.opNumber}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Fecha/Hora:</span>
              <span>{formatDateTime(sale.timestamp)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Atendido por:</span>
              <span>{sale.cashierName}</span>
            </div>
            {sale.clientName && (
              <div className="flex justify-between text-slate-600">
                <span>Cliente:</span>
                <span className="font-bold">{sale.clientName}</span>
              </div>
            )}
          </div>

          {/* Table section if table match */}
          {sale.tableCost > 0 && (
            <div className="py-2.5 border-b border-dashed border-slate-300 space-y-1 text-[11px]">
              <div className="flex justify-between font-bold text-slate-900">
                <span>{sale.tableName || 'Mesa de Billar'}</span>
                <span>{formatMoney(sale.tableCost)}</span>
              </div>
              {sale.playTimeMs && (
                <div className="flex justify-between text-slate-600 text-[10px]">
                  <span>Tiempo jugado:</span>
                  <span>{formatDurationHMS(sale.playTimeMs)} ({formatDurationHuman(sale.playTimeMs)})</span>
                </div>
              )}
              {sale.hourlyRateApplied && (
                <div className="flex justify-between text-slate-500 text-[10px]">
                  <span>Tarifa aplicada:</span>
                  <span>Bs {sale.hourlyRateApplied}.00/h</span>
                </div>
              )}
            </div>
          )}

          {/* Consumos section */}
          {sale.products && sale.products.length > 0 && (
            <div className="py-2.5 border-b border-dashed border-slate-300 space-y-1.5">
              <div className="font-bold text-[11px] text-slate-800">
                PRODUCTOS & CONSUMOS:
              </div>
              {sale.products.map((item) => (
                <div key={item.id} className="flex justify-between text-[11px]">
                  <span className="truncate pr-2">
                    {item.quantity}x {item.name}
                  </span>
                  <span className="font-bold shrink-0">{formatMoney(item.subtotal)}</span>
                </div>
              ))}
            </div>
          )}

          {/* Totals */}
          <div className="pt-3 space-y-1">
            <div className="flex justify-between text-sm font-black text-slate-950 border-t-2 border-slate-900 pt-2">
              <span>TOTAL PAGADO:</span>
              <span className="text-base">{formatMoney(sale.totalAmount)}</span>
            </div>

            <div className="flex justify-between text-[11px] text-slate-600 pt-1">
              <span>Método de pago:</span>
              <span className="font-bold">{sale.paymentMethod}</span>
            </div>

            {sale.paymentMethod === 'EFECTIVO' && (
              <>
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>Efectivo entregado:</span>
                  <span>{formatMoney(sale.amountPaid || sale.totalAmount)}</span>
                </div>
                {sale.changeGiven !== undefined && sale.changeGiven > 0 && (
                  <div className="flex justify-between text-[11px] text-slate-900 font-bold">
                    <span>Cambio / Vuelto:</span>
                    <span>{formatMoney(sale.changeGiven)}</span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer barcode & greeting */}
          <div className="text-center pt-4 border-t border-dashed border-slate-400 space-y-1">
            <p className="text-[10px] text-slate-500">
              ¡Gracias por su visita al salón!
            </p>
            <p className="text-[9px] text-slate-400 tracking-widest font-mono">
              ||| ||||| |||| |||||| |||||
            </p>
            <p className="text-[8px] text-slate-400">Billar Control v1.0 • Bolivia</p>
          </div>
        </div>
      </div>
    </div>
  );
};
