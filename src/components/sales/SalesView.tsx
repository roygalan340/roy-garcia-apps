import React, { useState } from 'react';
import { 
  Search, 
  Receipt, 
  Download, 
  Calendar, 
  Filter, 
  Clock, 
  ShoppingBag, 
  Trash2, 
  QrCode, 
  Banknote, 
  CreditCard 
} from 'lucide-react';
import { SaleRecord, UserRole } from '../../types';
import { formatDateTime, formatDurationHMS, formatDurationHuman, formatMoney } from '../../utils/pricing';
import { sound } from '../../utils/audio';

interface SalesViewProps {
  sales: SaleRecord[];
  userRole: UserRole;
  onOpenReceipt: (sale: SaleRecord) => void;
  onDeleteSale: (saleId: string) => void;
}

export const SalesView: React.FC<SalesViewProps> = ({
  sales,
  userRole,
  onOpenReceipt,
  onDeleteSale,
}) => {
  const [search, setSearch] = useState('');
  const [selectedRange, setSelectedRange] = useState<'HOY' | 'AYER' | '7DIAS' | 'MES' | 'TODO'>('HOY');
  const [tableFilter, setTableFilter] = useState<string>('TODAS');
  const [saleToDelete, setSaleToDelete] = useState<SaleRecord | null>(null);

  // Filter logic
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86400000;
  const startOf7DaysAgo = startOfToday - 86400000 * 7;
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const filteredSales = sales.filter((s) => {
    // Date range
    if (selectedRange === 'HOY' && s.timestamp < startOfToday) return false;
    if (selectedRange === 'AYER' && (s.timestamp < startOfYesterday || s.timestamp >= startOfToday)) return false;
    if (selectedRange === '7DIAS' && s.timestamp < startOf7DaysAgo) return false;
    if (selectedRange === 'MES' && s.timestamp < startOfMonth) return false;

    // Table filter
    if (tableFilter !== 'TODAS') {
      if (s.tableNumber?.toString() !== tableFilter) return false;
    }

    // Text search
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchOp = s.opNumber.toLowerCase().includes(q);
      const matchClient = s.clientName?.toLowerCase().includes(q);
      const matchTable = s.tableName?.toLowerCase().includes(q);
      if (!matchOp && !matchClient && !matchTable) return false;
    }

    return true;
  });

  // Financial aggregates
  const totalRecaudado = filteredSales.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalMesas = filteredSales.reduce((sum, s) => sum + s.tableCost, 0);
  const totalProductos = filteredSales.reduce((sum, s) => sum + s.productsCost, 0);
  const totalEfectivo = filteredSales
    .filter((s) => s.paymentMethod === 'EFECTIVO')
    .reduce((sum, s) => sum + s.totalAmount, 0);
  const totalQR = filteredSales
    .filter((s) => s.paymentMethod === 'QR' || s.paymentMethod === 'TRANSFERENCIA')
    .reduce((sum, s) => sum + s.totalAmount, 0);

  // Export CSV
  const handleExportCSV = () => {
    sound.playClick();
    const headers = ['Operacion', 'Fecha', 'Mesa', 'Cliente', 'Tiempo', 'Costo_Mesa_Bs', 'Costo_Consumos_Bs', 'Total_Bs', 'Metodo_Pago', 'Atendido_Por'];
    const rows = filteredSales.map((s) => [
      s.opNumber,
      formatDateTime(s.timestamp),
      `"${s.tableName || 'Venta Directa'}"`,
      `"${s.clientName || 'General'}"`,
      s.playTimeMs ? `"${formatDurationHuman(s.playTimeMs)}"` : '0m',
      s.tableCost.toFixed(2),
      s.productsCost.toFixed(2),
      s.totalAmount.toFixed(2),
      s.paymentMethod,
      `"${s.cashierName}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `billar_ventas_${selectedRange.toLowerCase()}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const uniqueTables = Array.from(
    new Set(sales.map((s) => s.tableNumber).filter(Boolean))
  ).sort((a, b) => (a as number) - (b as number));

  return (
    <div className="space-y-4">
      {/* Metrics Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 sm:p-4 rounded-2xl bg-gradient-to-br from-emerald-950/70 to-emerald-900/30 border border-emerald-500/30 shadow-lg">
          <div className="text-[11px] font-bold text-emerald-400 uppercase tracking-wide">
            Total Recaudado
          </div>
          <div className="text-xl sm:text-2xl font-black text-white font-digital mt-1">
            {formatMoney(totalRecaudado)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {filteredSales.length} cobro(s) en este filtro
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-2xl bg-gradient-to-br from-black/60 to-emerald-950/30 border border-emerald-900/40">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
            Uso de Mesas
          </div>
          <div className="text-xl sm:text-2xl font-black text-amber-300 font-digital mt-1">
            {formatMoney(totalMesas)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Horas de juego
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-2xl bg-gradient-to-br from-black/60 to-emerald-950/30 border border-emerald-900/40">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
            Consumos / Barra
          </div>
          <div className="text-xl sm:text-2xl font-black text-emerald-400 font-digital mt-1">
            {formatMoney(totalProductos)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Bebidas y snacks
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-2xl bg-gradient-to-br from-black/60 to-emerald-950/30 border border-emerald-900/40">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
            Efectivo vs QR
          </div>
          <div className="text-sm font-bold text-white mt-1 space-y-0.5">
            <div className="flex justify-between">
              <span className="text-slate-400">Efec:</span>
              <span className="font-digital text-emerald-400">{formatMoney(totalEfectivo)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">QR:</span>
              <span className="font-digital text-cyan-400">{formatMoney(totalQR)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Controls */}
      <div className="p-3.5 rounded-2xl bg-black/40 border border-emerald-950 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          {/* Date range pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            {[
              { id: 'HOY' as const, label: 'Hoy' },
              { id: 'AYER' as const, label: 'Ayer' },
              { id: '7DIAS' as const, label: 'Últimos 7 días' },
              { id: 'MES' as const, label: 'Este Mes' },
              { id: 'TODO' as const, label: 'Todo el Historial' },
            ].map((btn) => (
              <button
                key={btn.id}
                onClick={() => {
                  sound.playClick();
                  setSelectedRange(btn.id);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  selectedRange === btn.id
                    ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                    : 'bg-emerald-950/40 text-slate-300 hover:text-white border border-emerald-900/40'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          {/* Export to Excel */}
          <button
            onClick={handleExportCSV}
            className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-900/40 hover:bg-emerald-800/60 border border-emerald-700/50 text-emerald-300 text-xs font-bold transition active:scale-95 cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar Excel (CSV)</span>
          </button>
        </div>

        {/* Search bar & Table select */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por #OP, cliente, mesa..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-black/60 border border-emerald-900/60 focus:border-emerald-400 focus:outline-none text-xs sm:text-sm text-white"
            />
          </div>

          <div>
            <select
              value={tableFilter}
              onChange={(e) => setTableFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-black/60 border border-emerald-900/60 text-xs sm:text-sm text-white focus:outline-none"
            >
              <option value="TODAS">Todas las Mesas</option>
              {uniqueTables.map((num) => (
                <option key={num} value={num?.toString()}>
                  Mesa {num}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Sales List */}
      <div className="space-y-2.5">
        {filteredSales.length > 0 ? (
          filteredSales.map((sale) => (
            <div
              key={sale.id}
              className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-b from-black/50 to-emerald-950/20 border border-emerald-900/30 hover:border-emerald-600/50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-digital font-bold text-amber-400 text-xs bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                    {sale.opNumber}
                  </span>
                  <span className="text-xs text-slate-400">
                    {formatDateTime(sale.timestamp)}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      sale.paymentMethod === 'EFECTIVO'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-cyan-500/20 text-cyan-300'
                    }`}
                  >
                    {sale.paymentMethod === 'EFECTIVO' ? (
                      <Banknote className="w-3 h-3" />
                    ) : (
                      <QrCode className="w-3 h-3" />
                    )}
                    {sale.paymentMethod}
                  </span>
                </div>

                <div className="text-sm font-extrabold text-white">
                  {sale.tableName || 'Venta en Barra'}
                  {sale.clientName && (
                    <span className="text-slate-400 font-normal ml-2">
                      • Cliente: {sale.clientName}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                  {sale.playTimeMs && (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-amber-400/80" />
                      {formatDurationHMS(sale.playTimeMs)} ({formatMoney(sale.tableCost)})
                    </span>
                  )}

                  {sale.products && sale.products.length > 0 && (
                    <span className="flex items-center gap-1 text-emerald-400">
                      <ShoppingBag className="w-3.5 h-3.5" />
                      {sale.products.length} consumos ({formatMoney(sale.productsCost)})
                    </span>
                  )}

                  <span className="text-slate-500">
                    Atendido por: {sale.cashierName}
                  </span>
                </div>
              </div>

              {/* Amount and Action */}
              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/5">
                <div className="text-right">
                  <div className="text-[10px] uppercase text-slate-400 font-semibold">
                    Total Cobrado
                  </div>
                  <div className="text-lg sm:text-xl font-black text-amber-300 font-digital">
                    {formatMoney(sale.totalAmount)}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      sound.playClick();
                      onOpenReceipt(sale);
                    }}
                    className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition cursor-pointer"
                    title="Ver e imprimir ticket"
                  >
                    <Receipt className="w-4 h-4 text-amber-400" />
                    <span className="hidden sm:inline">Ticket</span>
                  </button>

                  {userRole === 'ADMIN' && (
                    <button
                      onClick={() => {
                        sound.playWarning();
                        setSaleToDelete(sale);
                      }}
                      className="p-2 rounded-xl text-rose-400 hover:text-rose-200 hover:bg-rose-950/50 transition cursor-pointer"
                      title="Eliminar venta (Admin)"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="p-8 rounded-2xl bg-black/30 border border-emerald-950 text-center text-slate-400 text-xs">
            No se encontraron ventas para este rango de fecha o búsqueda.
          </div>
        )}
      </div>

      {/* IN-APP SALE DELETION CONFIRMATION */}
      {saleToDelete && (
        <div 
          onClick={() => setSaleToDelete(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#09150e] border border-rose-500/40 shadow-2xl p-5 sm:p-6 text-white space-y-3.5 animate-in zoom-in-95"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">Eliminar Venta</h3>
                <p className="text-xs text-slate-400">Operación {saleToDelete.opNumber}</p>
              </div>
            </div>

            <p className="text-xs text-slate-300">
              ¿Estás seguro de que deseas eliminar permanentemente esta venta de <strong className="text-amber-400">{formatMoney(saleToDelete.totalAmount)}</strong> ({saleToDelete.tableName || 'Barra'})?
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSaleToDelete(null)}
                className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playWarning();
                  onDeleteSale(saleToDelete.id);
                  setSaleToDelete(null);
                }}
                className="flex-1 py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-lg transition active:scale-95"
              >
                SÍ, ELIMINAR
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
