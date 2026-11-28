import React, { useState } from 'react';
import { X, Search, Plus, Minus, ShoppingBag, Check } from 'lucide-react';
import { Product, Table } from '../../types';
import { formatMoney } from '../../utils/pricing';
import { sound } from '../../utils/audio';

interface AddProductModalProps {
  table: Table;
  products: Product[];
  isOpen: boolean;
  onClose: () => void;
  onAddProductsToTable: (
    table: Table,
    selectedItems: Array<{ product: Product; quantity: number }>
  ) => void;
}

export const AddProductModal: React.FC<AddProductModalProps> = ({
  table,
  products,
  isOpen,
  onClose,
  onAddProductsToTable,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('TODOS');
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  if (!isOpen) return null;

  const categories = ['TODOS', 'Cervezas', 'Bebidas', 'Snacks', 'Otros'];

  const filteredProducts = products.filter((p) => {
    if (!p.isActive) return false;
    const matchCategory =
      selectedCategory === 'TODOS' || p.category === selectedCategory;
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
    return matchCategory && matchSearch;
  });

  const handleQtyChange = (productId: string, delta: number) => {
    sound.playClick();
    setQuantities((prev) => {
      const current = prev[productId] || 0;
      const next = Math.max(0, current + delta);
      return { ...prev, [productId]: next };
    });
  };

  const selectedItems = Object.entries(quantities)
    .filter(([_, qty]) => qty > 0)
    .map(([id, qty]) => {
      const prod = products.find((p) => p.id === id)!;
      return { product: prod, quantity: qty };
    })
    .filter((item) => Boolean(item.product));

  const totalToAddBs = selectedItems.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const totalItemCount = selectedItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const handleConfirm = () => {
    if (selectedItems.length === 0) return;
    sound.playCashRegister();
    onAddProductsToTable(table, selectedItems);
    setQuantities({});
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-[#09150e] border border-emerald-500/30 shadow-2xl text-white overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-slate-900 border-2 border-amber-400 flex items-center justify-center font-digital font-black text-amber-300">
              {table.number}
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-white">
                Agregar Consumo a {table.name}
              </h3>
              <p className="text-xs text-slate-400">
                Bebidas, cervezas y snacks para la mesa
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

        {/* Search & Category Filter */}
        <div className="p-3 border-b border-white/5 space-y-2 shrink-0 bg-black/30">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar refresco, cerveza, snack..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-black/50 border border-emerald-900/60 focus:border-emerald-400 focus:outline-none text-xs sm:text-sm text-white"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  sound.playClick();
                  setSelectedCategory(cat);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-950/40 text-slate-400 hover:text-slate-200 border border-emerald-900/40'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filteredProducts.map((prod) => {
            const qty = quantities[prod.id] || 0;
            return (
              <div
                key={prod.id}
                className={`flex items-center justify-between p-2.5 rounded-xl border transition ${
                  qty > 0
                    ? 'bg-emerald-950/50 border-emerald-500/60'
                    : 'bg-black/30 border-white/5 hover:border-emerald-900/40'
                }`}
              >
                <div className="min-w-0 pr-2">
                  <div className="text-xs sm:text-sm font-bold text-white truncate">
                    {prod.name}
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-amber-400 font-bold font-digital">
                      {formatMoney(prod.price)}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Stock: {prod.stock} disp.
                    </span>
                  </div>
                </div>

                {/* Counter Stepper */}
                <div className="flex items-center gap-2 shrink-0 bg-black/60 rounded-xl p-1 border border-white/10">
                  <button
                    type="button"
                    onClick={() => handleQtyChange(prod.id, -1)}
                    disabled={qty === 0}
                    className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center text-white transition active:scale-95 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  <span className="w-6 text-center font-digital font-extrabold text-sm text-white">
                    {qty}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleQtyChange(prod.id, 1)}
                    className="w-7 h-7 rounded-lg bg-emerald-600 hover:bg-emerald-500 flex items-center justify-center text-white transition active:scale-95 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Confirmation Bar */}
        <div className="p-3.5 border-t border-white/10 bg-black/60 shrink-0 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] text-slate-400">
              {totalItemCount} producto(s) seleccionado(s)
            </div>
            <div className="text-lg font-black text-amber-400 font-digital">
              +{formatMoney(totalToAddBs)}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              onClick={handleConfirm}
              disabled={selectedItems.length === 0}
              className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 disabled:opacity-40 disabled:pointer-events-none text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-emerald-950/60 flex items-center gap-2 transition active:scale-95 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              AGREGAR A LA MESA
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
