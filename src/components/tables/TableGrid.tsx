import React, { useState } from 'react';
import { Plus, Filter, CircleDot, AlertCircle } from 'lucide-react';
import { PricingConfig, Table, TableStatus } from '../../types';
import { TableCard } from './TableCard';
import { sound } from '../../utils/audio';

interface TableGridProps {
  tables: Table[];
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
  onAddNewTable: () => void;
}

export const TableGrid: React.FC<TableGridProps> = ({
  tables,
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
  onAddNewTable,
}) => {
  const [filter, setFilter] = useState<TableStatus | 'ALL'>('ALL');

  const activeTables = tables.filter((t) => t.isActive);

  const filteredTables = activeTables.filter((table) => {
    if (filter === 'ALL') return true;
    return table.status === filter;
  });

  const countByStatus = {
    ALL: activeTables.length,
    AVAILABLE: activeTables.filter((t) => t.status === 'AVAILABLE').length,
    PLAYING: activeTables.filter((t) => t.status === 'PLAYING').length,
    PAUSED: activeTables.filter((t) => t.status === 'PAUSED').length,
    RESERVED: activeTables.filter((t) => t.status === 'RESERVED').length,
  };

  const filterButtons: Array<{ id: TableStatus | 'ALL'; label: string; count: number; activeClass: string }> = [
    { id: 'ALL', label: 'Todas', count: countByStatus.ALL, activeClass: 'bg-slate-700 text-white' },
    { id: 'AVAILABLE', label: 'Libres', count: countByStatus.AVAILABLE, activeClass: 'bg-emerald-600 text-white' },
    { id: 'PLAYING', label: 'Ocupadas', count: countByStatus.PLAYING, activeClass: 'bg-rose-600 text-white' },
    { id: 'PAUSED', label: 'Pausadas', count: countByStatus.PAUSED, activeClass: 'bg-amber-600 text-white' },
    { id: 'RESERVED', label: 'Reservas', count: countByStatus.RESERVED, activeClass: 'bg-cyan-600 text-white' },
  ];

  return (
    <div className="space-y-4">
      {/* Top Filter and Add Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        {/* Horizontal scrollable status filter pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {filterButtons.map((btn) => (
            <button
              key={btn.id}
              onClick={() => {
                sound.playClick();
                setFilter(btn.id);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap active:scale-95 cursor-pointer ${
                filter === btn.id
                  ? `${btn.activeClass} shadow-md`
                  : 'bg-emerald-950/40 text-slate-300 hover:bg-emerald-900/50 border border-emerald-900/40'
              }`}
            >
              <span>{btn.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  filter === btn.id ? 'bg-black/30 text-white' : 'bg-emerald-900/60 text-slate-300'
                }`}
              >
                {btn.count}
              </span>
            </button>
          ))}
        </div>

        {/* Add New Table Button */}
        <button
          onClick={() => {
            sound.playClick();
            onAddNewTable();
          }}
          className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs shadow-lg shadow-amber-950/40 transition active:scale-95 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>AGREGAR MESA</span>
        </button>
      </div>

      {/* Tables Grid - Responsive 1 column on mobile, 2 on tablet, 3 on large desktop */}
      {filteredTables.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {filteredTables.map((table) => (
            <TableCard
              key={table.id}
              table={table}
              pricingConfig={pricingConfig}
              now={now}
              onStartGame={onStartGame}
              onPauseGame={onPauseGame}
              onResumeGame={onResumeGame}
              onOpenAddProduct={onOpenAddProduct}
              onOpenCheckout={onOpenCheckout}
              onOpenReservation={onOpenReservation}
              onCancelReservation={onCancelReservation}
              onEditTable={onEditTable}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-12 px-4 rounded-2xl bg-emerald-950/20 border border-emerald-900/30 text-center">
          <AlertCircle className="w-10 h-10 text-slate-500 mb-2" />
          <h4 className="text-base font-bold text-slate-300">No hay mesas en este estado</h4>
          <p className="text-xs text-slate-500 mt-1 max-w-sm">
            Prueba cambiando el filtro superior o agrega una nueva mesa para comenzar a controlar partidas.
          </p>
        </div>
      )}
    </div>
  );
};
