import React from 'react';
import { 
  Play, 
  Pause, 
  CheckCircle2, 
  PlusCircle, 
  Clock, 
  CalendarClock, 
  ShoppingBag, 
  Settings2,
  DollarSign
} from 'lucide-react';
import { PricingConfig, Table } from '../../types';
import { 
  calculateActivePlayTimeMs, 
  calculateTableCost, 
  formatDurationHMS, 
  formatDurationHuman, 
  formatMoney, 
  formatTimeHHMM 
} from '../../utils/pricing';
import { sound } from '../../utils/audio';
import { getTableColorTheme } from '../../utils/tableColors';

interface TableCardProps {
  table: Table;
  pricingConfig: PricingConfig;
  now: number;
  onStartGame: (table: Table) => void;
  onPauseGame: (table: Table) => void;
  onResumeGame: (table: Table) => void;
  onOpenAddProduct: (table: Table) => void;
  onOpenCheckout: (table: Table) => void;
  onOpenReservation: (table: Table) => void;
  onCancelReservation: (table: Table) => void;
  onEditTable: (table: Table) => void;
}

export const TableCard: React.FC<TableCardProps> = ({
  table,
  pricingConfig,
  now,
  onStartGame,
  onPauseGame,
  onResumeGame,
  onOpenAddProduct,
  onOpenCheckout,
  onOpenReservation,
  onCancelReservation,
  onEditTable,
}) => {
  const { status, currentSession, reservation } = table;

  // Active rate
  const effectiveHourlyRate =
    currentSession?.hourlyRateApplied ??
    table.hourlyRate ??
    pricingConfig.generalHourlyRate;

  // Real-time calculated play time (ms)
  const activePlayTimeMs = currentSession
    ? calculateActivePlayTimeMs(currentSession, now)
    : 0;

  // Table charge
  const tableCostCalc = currentSession
    ? calculateTableCost(
        activePlayTimeMs,
        currentSession.hourlyRateApplied,
        currentSession.billingModeApplied,
        currentSession.minChargeMinutesApplied
      )
    : { cost: 0, billableMinutes: 0, actualMinutes: 0, formulaDescription: '' };

  // Products charge
  const productsCost = currentSession
    ? currentSession.orders.reduce((sum, ord) => sum + ord.subtotal, 0)
    : 0;

  const totalCurrentCost = tableCostCalc.cost + productsCost;

  // Distinct Color Theme for each table
  const theme = getTableColorTheme(table.number, table.color);

  // Theme styling based on table state
  const getStatusStyles = () => {
    switch (status) {
      case 'PLAYING':
        return {
          cardBorder: theme.playingBorder,
          badgeBg: 'bg-rose-500/20 text-rose-300 border-rose-500/50',
          statusText: 'OCUPADA',
          accentColor: 'text-rose-400',
          bgGradient: theme.playingBg,
          pulseDot: 'bg-rose-500 animate-ping'
        };
      case 'PAUSED':
        return {
          cardBorder: theme.pausedBorder,
          badgeBg: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
          statusText: 'PAUSADA',
          accentColor: 'text-amber-400',
          bgGradient: theme.pausedBg,
          pulseDot: 'bg-amber-500'
        };
      case 'RESERVED':
        return {
          cardBorder: theme.reservedBorder,
          badgeBg: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50',
          statusText: 'RESERVADA',
          accentColor: 'text-cyan-400',
          bgGradient: theme.reservedBg,
          pulseDot: 'bg-cyan-400'
        };
      case 'AVAILABLE':
      default:
        return {
          cardBorder: theme.availableBorder,
          badgeBg: theme.lightPillBg,
          statusText: 'LIBRE',
          accentColor: theme.accentText,
          bgGradient: theme.availableBg,
          pulseDot: 'bg-emerald-400'
        };
    }
  };

  const st = getStatusStyles();

  const getTableTypeLabel = (type: string) => {
    switch (type) {
      case 'carambola':
        return 'Carambola';
      case 'snooker':
        return 'Snooker';
      case 'vip':
        return 'Pool VIP';
      default:
        return 'Pool Estándar';
    }
  };

  return (
    <div
      className={`relative flex flex-col rounded-2xl border bg-gradient-to-b ${st.bgGradient} ${st.cardBorder} ${theme.ambientGlow} p-3.5 sm:p-4.5 transition-all duration-300 overflow-hidden shadow-xl`}
    >
      {/* Top Table Accent Stripe */}
      <div className={`h-1.5 w-full ${theme.topStripe} -mt-3.5 sm:-mt-4.5 -mx-3.5 sm:-mx-4.5 mb-3 sm:mb-3.5`} />

      {/* Top Bar: Table Number Ball + Name + Status + Settings */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Billiard Ball Number icon with custom theme color */}
          <div className={`relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full ${theme.ballBg} border-2 ${theme.ballBorder} shadow-md shadow-black shrink-0`}>
            <span className={`text-sm sm:text-base font-black ${theme.ballText} font-digital`}>
              {table.number}
            </span>
          </div>

          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-white truncate leading-tight">
              {table.name}
            </h3>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
              <span className="font-medium">
                {getTableTypeLabel(table.type)}
              </span>
              <span>•</span>
              <span className="text-amber-300 font-semibold">
                Bs {effectiveHourlyRate}/h
              </span>
            </div>
          </div>
        </div>

        {/* Status Badge & Settings Gear */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black tracking-wide border uppercase ${st.badgeBg}`}
          >
            <span className={`w-2 h-2 rounded-full ${st.pulseDot}`} />
            {st.statusText}
          </span>

          <button
            onClick={() => {
              sound.playClick();
              onEditTable(table);
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            title="Configurar mesa"
          >
            <Settings2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Middle Section: Content depending on Status */}
      <div className="py-3 flex-1 flex flex-col justify-center">
        {/* CASE 1: AVAILABLE (LIBRE) */}
        {status === 'AVAILABLE' && (
          <div className="flex flex-col items-center justify-center py-4 text-center">
            <div className={`w-12 h-12 rounded-2xl ${theme.lightPillBg} flex items-center justify-center mb-2 shadow-inner`}>
              <CheckCircle2 className={`w-6 h-6 ${theme.accentText}`} />
            </div>
            <p className="text-slate-200 text-xs sm:text-sm font-semibold">
              Mesa lista y disponible para jugar
            </p>
            <p className="text-slate-300 text-xs mt-0.5">
              Tarifa: <span className="text-amber-400 font-bold">Bs {effectiveHourlyRate}.00</span> por hora
            </p>
          </div>
        )}

        {/* CASE 2: RESERVED (AZUL) */}
        {status === 'RESERVED' && reservation && (
          <div className="p-3 rounded-xl bg-cyan-950/30 border border-cyan-800/30 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-cyan-300 font-semibold flex items-center gap-1">
                <CalendarClock className="w-3.5 h-3.5" />
                Reserva programada
              </span>
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 font-bold">
                {reservation.time}
              </span>
            </div>
            <div className="text-sm font-bold text-white">
              Cliente: {reservation.clientName}
            </div>
            {reservation.notes && (
              <div className="text-xs text-slate-300 italic">
                "{reservation.notes}"
              </div>
            )}
          </div>
        )}

        {/* CASE 3: PLAYING or PAUSED (ROJO o AMARILLO) */}
        {(status === 'PLAYING' || status === 'PAUSED') && currentSession && (
          <div className="space-y-2.5">
            {/* Stopwatch Display */}
            <div className="flex items-baseline justify-between bg-black/50 p-2.5 rounded-xl border border-white/5">
              <div className="min-w-0">
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-amber-400" />
                  <span>Tiempo transcurrido</span>
                </div>
                <div className={`font-digital text-2xl sm:text-3xl font-black tracking-wider ${st.accentColor}`}>
                  {formatDurationHMS(activePlayTimeMs)}
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-[10px] text-slate-400">
                  Inicio: <span className="text-white font-semibold">{formatTimeHHMM(currentSession.startTime)}</span>
                </div>
                <div className="text-xs text-slate-300 font-medium">
                  {formatDurationHuman(activePlayTimeMs)}
                </div>
              </div>
            </div>

            {/* Client name if present */}
            {currentSession.clientName && (
              <div className="flex items-center gap-1.5 text-xs text-slate-300 bg-white/5 px-2.5 py-1 rounded-lg">
                <span className="text-slate-400 font-semibold">Jugador:</span>
                <span className="font-bold text-white truncate">{currentSession.clientName}</span>
              </div>
            )}

            {/* Price breakdown & Grand Total */}
            <div className="bg-black/30 p-2.5 rounded-xl border border-white/5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Tiempo mesa ({tableCostCalc.billableMinutes} min):</span>
                <span className="font-semibold text-white">{formatMoney(tableCostCalc.cost)}</span>
              </div>

              {productsCost > 0 && (
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="flex items-center gap-1 text-emerald-400">
                    <ShoppingBag className="w-3 h-3" />
                    Consumos ({currentSession.orders.reduce((acc, o) => acc + o.quantity, 0)} items):
                  </span>
                  <span className="font-semibold text-emerald-400">{formatMoney(productsCost)}</span>
                </div>
              )}

              {/* Grand Total Bs */}
              <div className="pt-1.5 border-t border-white/10 flex items-center justify-between">
                <span className="text-xs font-bold text-amber-300 uppercase tracking-wide">
                  Total a pagar:
                </span>
                <span className="text-lg sm:text-xl font-black text-amber-400 font-digital">
                  {formatMoney(totalCurrentCost)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Buttons */}
      <div className="pt-2 border-t border-white/5">
        {/* IF AVAILABLE: Start match or Reserve */}
        {status === 'AVAILABLE' && (
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                sound.playBallHit();
                onStartGame(table);
              }}
              className={`col-span-2 sm:col-span-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl ${theme.startBtnBg} ${theme.startBtnText} font-extrabold text-xs sm:text-sm shadow-lg active:scale-95 transition cursor-pointer`}
            >
              <Play className={`w-4 h-4 ${theme.startBtnText === 'text-white' ? 'fill-white' : 'fill-slate-950'}`} />
              INICIAR PARTIDA
            </button>

            <button
              onClick={() => {
                sound.playClick();
                onOpenReservation(table);
              }}
              className={`col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-black/40 hover:bg-white/10 ${theme.accentText} border border-white/15 text-xs font-bold active:scale-95 transition cursor-pointer`}
            >
              <CalendarClock className="w-3.5 h-3.5" />
              RESERVAR
            </button>
          </div>
        )}

        {/* IF RESERVED: Activate or Cancel */}
        {status === 'RESERVED' && (
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                sound.playBallHit();
                onStartGame(table);
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-xs shadow-lg shadow-cyan-950/40 active:scale-95 transition cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              INICIAR AHORA
            </button>

            <button
              onClick={() => {
                sound.playWarning();
                onCancelReservation(table);
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs active:scale-95 transition cursor-pointer"
            >
              CANCELAR
            </button>
          </div>
        )}

        {/* IF PLAYING: Pause, Add Product, Finalize/Cobrar */}
        {status === 'PLAYING' && (
          <div className="grid grid-cols-3 gap-1.5">
            <button
              onClick={() => {
                sound.playClick();
                onPauseGame(table);
              }}
              className="flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold text-xs transition active:scale-95 cursor-pointer"
              title="Pausar cronómetro"
            >
              <Pause className="w-3.5 h-3.5" />
              PAUSAR
            </button>

            <button
              onClick={() => {
                sound.playClick();
                onOpenAddProduct(table);
              }}
              className="flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/50 font-bold text-xs transition active:scale-95 cursor-pointer"
              title="Añadir consumo a la mesa"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              PRODUCTO
            </button>

            <button
              onClick={() => {
                sound.playClick();
                onOpenCheckout(table);
              }}
              className="flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-black text-xs shadow-md shadow-rose-950/50 transition active:scale-95 cursor-pointer"
              title="Finalizar partida y cobrar"
            >
              <DollarSign className="w-3.5 h-3.5" />
              COBRAR
            </button>
          </div>
        )}

        {/* IF PAUSED: Resume, Add Product, Finalize/Cobrar */}
        {status === 'PAUSED' && (
          <div className="grid grid-cols-3 gap-1.5">
            <button
              onClick={() => {
                sound.playBallHit();
                onResumeGame(table);
              }}
              className="flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md transition active:scale-95 cursor-pointer"
              title="Continuar partida"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              CONTINUAR
            </button>

            <button
              onClick={() => {
                sound.playClick();
                onOpenAddProduct(table);
              }}
              className="flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/50 font-bold text-xs transition active:scale-95 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              PRODUCTO
            </button>

            <button
              onClick={() => {
                sound.playClick();
                onOpenCheckout(table);
              }}
              className="flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-black text-xs shadow-md shadow-rose-950/50 transition active:scale-95 cursor-pointer"
            >
              <DollarSign className="w-3.5 h-3.5" />
              COBRAR
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
