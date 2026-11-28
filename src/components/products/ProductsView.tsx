import React, { useState } from 'react';
import { 
  Plus, 
  Search, 
  ShoppingBag, 
  Edit3, 
  Trash2, 
  Check, 
  X, 
  Minus,
  Sparkles,
  QrCode,
  Banknote,
  Maximize2,
  ZoomIn
} from 'lucide-react';
import { PaymentMethod, Product, UserRole } from '../../types';
import { formatMoney } from '../../utils/pricing';
import { sound } from '../../utils/audio';

interface ProductsViewProps {
  products: Product[];
  userRole: UserRole;
  onSaveProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onDirectSale: (payload: {
    items: Array<{ product: Product; quantity: number }>;
    totalAmount: number;
    paymentMethod: PaymentMethod;
    clientName?: string;
  }) => void;
  customQrUrl?: string;
  salonName?: string;
}

export const ProductsView: React.FC<ProductsViewProps> = ({
  products,
  userRole,
  onSaveProduct,
  onDeleteProduct,
  onDirectSale,
  customQrUrl,
  salonName = 'Billar Control',
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('TODOS');

  // Direct sale modal state
  const [showDirectSale, setShowDirectSale] = useState(false);
  const [directSaleQuantities, setDirectSaleQuantities] = useState<Record<string, number>>({});
  const [directPaymentMethod, setDirectPaymentMethod] = useState<PaymentMethod>('EFECTIVO');
  const [directClientName, setDirectClientName] = useState('');
  const [isDirectQrZoomed, setIsDirectQrZoomed] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  // Add/Edit product modal state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showProductModal, setShowProductModal] = useState(false);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<Product['category']>('Bebidas');
  const [formPrice, setFormPrice] = useState('10');
  const [formStock, setFormStock] = useState('30');

  const categories = ['TODOS', 'Cervezas', 'Bebidas', 'Snacks', 'Otros'];

  const filteredProducts = products.filter((p) => {
    if (!p.isActive) return false;
    const matchCat = selectedCategory === 'TODOS' || p.category === selectedCategory;
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const handleOpenAdd = () => {
    sound.playClick();
    setEditingProduct(null);
    setFormName('');
    setFormCategory('Bebidas');
    setFormPrice('10');
    setFormStock('25');
    setShowProductModal(true);
  };

  const handleOpenEdit = (p: Product) => {
    sound.playClick();
    setEditingProduct(p);
    setFormName(p.name);
    setFormCategory(p.category);
    setFormPrice(p.price.toString());
    setFormStock(p.stock.toString());
    setShowProductModal(true);
  };

  const handleProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    const updated: Product = {
      id: editingProduct?.id || `prod-${Date.now()}`,
      name: formName.trim(),
      category: formCategory,
      price: parseFloat(formPrice) || 1,
      stock: parseInt(formStock) || 0,
      isActive: true,
    };
    onSaveProduct(updated);
    setShowProductModal(false);
  };

  // Direct Sale Calculations
  const directSelectedItems = Object.entries(directSaleQuantities)
    .filter(([_, qty]) => qty > 0)
    .map(([id, qty]) => {
      const prod = products.find((p) => p.id === id)!;
      return { product: prod, quantity: qty };
    })
    .filter((item) => Boolean(item.product));

  const directTotalBs = directSelectedItems.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );

  const handleConfirmDirectSale = () => {
    if (directSelectedItems.length === 0) return;
    sound.playCashRegister();
    onDirectSale({
      items: directSelectedItems,
      totalAmount: directTotalBs,
      paymentMethod: directPaymentMethod,
      clientName: directClientName.trim() || undefined,
    });
    setDirectSaleQuantities({});
    setDirectClientName('');
    setShowDirectSale(false);
  };

  return (
    <div className="space-y-4">
      {/* Top Bar: Action Buttons & Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                sound.playClick();
                setSelectedCategory(cat);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'bg-emerald-950/40 text-slate-300 hover:text-white border border-emerald-900/40'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {/* Direct Sale at Bar Button */}
          <button
            onClick={() => {
              sound.playClick();
              setShowDirectSale(true);
            }}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-black text-xs shadow-md shadow-amber-950/40 transition active:scale-95 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>VENTA DIRECTA EN BARRA</span>
          </button>

          {/* Add Product Button (Admin) */}
          {userRole === 'ADMIN' && (
            <button
              onClick={handleOpenAdd}
              className="flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-white/10 transition active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>Nuevo Producto</span>
            </button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar producto por nombre..."
          className="w-full pl-9 pr-4 py-2 rounded-xl bg-black/50 border border-emerald-900/60 focus:border-emerald-400 focus:outline-none text-xs sm:text-sm text-white"
        />
      </div>

      {/* Products Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredProducts.map((p) => (
          <div
            key={p.id}
            className="p-3.5 rounded-2xl bg-black/40 border border-emerald-950 hover:border-emerald-700/50 transition flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                {p.category}
              </span>
              <h4 className="text-sm font-extrabold text-white truncate">{p.name}</h4>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-base font-black text-amber-300 font-digital">
                  {formatMoney(p.price)}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    p.stock <= 5
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      : 'bg-emerald-950/60 text-slate-300'
                  }`}
                >
                  Stock: {p.stock}
                </span>
              </div>
            </div>

            {userRole === 'ADMIN' && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => handleOpenEdit(p)}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                  title="Editar producto"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    sound.playWarning();
                    setProductToDelete(p);
                  }}
                  className="p-2 rounded-xl text-rose-400 hover:text-rose-200 hover:bg-rose-950/50 active:scale-95 transition cursor-pointer"
                  title="Eliminar producto"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* MODAL: Add / Edit Product */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#09150e] border border-emerald-500/40 shadow-2xl p-5 text-white space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="text-base font-extrabold text-white">
                {editingProduct ? 'Editar Producto' : 'Nuevo Producto'}
              </h3>
              <button
                onClick={() => setShowProductModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleProductSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Nombre del Producto:
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Ej: Cerveza Huari 620ml"
                  required
                  autoFocus
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-emerald-800 text-white text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Categoría:
                </label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as Product['category'])}
                  className="w-full px-3 py-2 rounded-xl bg-black/60 border border-emerald-800 text-white text-sm"
                >
                  <option value="Cervezas">Cervezas</option>
                  <option value="Bebidas">Bebidas</option>
                  <option value="Snacks">Snacks</option>
                  <option value="Otros">Otros</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Precio (Bs):
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl bg-black/60 border border-emerald-800 text-white font-digital font-bold text-base"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Stock Disponible:
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl bg-black/60 border border-emerald-800 text-white font-digital font-bold text-base"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowProductModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-lg"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Direct Sale at Counter */}
      {showDirectSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-[#09150e] border border-amber-500/40 shadow-2xl p-5 text-white space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div>
                <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-amber-400" />
                  Venta Directa de Barra / Mostrador
                </h3>
                <p className="text-xs text-slate-400">
                  Venta de refrescos, cervezas o snacks sin asignar a mesa
                </p>
              </div>
              <button
                onClick={() => setShowDirectSale(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Client name optional */}
            <div>
              <input
                type="text"
                placeholder="Nombre del cliente (opcional)"
                value={directClientName}
                onChange={(e) => setDirectClientName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-black/50 border border-emerald-900 text-xs text-white"
              />
            </div>

            {/* Products picker */}
            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {products.map((p) => {
                const qty = directSaleQuantities[p.id] || 0;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between p-2 rounded-xl bg-black/40 border border-white/5 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">{p.name}</div>
                      <div className="text-amber-400 font-digital">{formatMoney(p.price)}</div>
                    </div>

                    <div className="flex items-center gap-2 bg-black/60 rounded-xl p-1 border border-white/10">
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setDirectSaleQuantities((prev) => ({
                            ...prev,
                            [p.id]: Math.max(0, (prev[p.id] || 0) - 1),
                          }));
                        }}
                        disabled={qty === 0}
                        className="w-6 h-6 rounded bg-slate-800 disabled:opacity-30 flex items-center justify-center text-white"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-5 text-center font-digital font-bold">{qty}</span>
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setDirectSaleQuantities((prev) => ({
                            ...prev,
                            [p.id]: (prev[p.id] || 0) + 1,
                          }));
                        }}
                        className="w-6 h-6 rounded bg-emerald-600 flex items-center justify-center text-white"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Payment Method */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-300">Pago:</span>
              {(['EFECTIVO', 'QR'] as PaymentMethod[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDirectPaymentMethod(m)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                    directPaymentMethod === m
                      ? 'bg-amber-500/20 text-amber-300 border-amber-400'
                      : 'bg-black/30 text-slate-400 border-white/5'
                  }`}
                >
                  {m === 'EFECTIVO' ? 'Efectivo' : 'QR Simple'}
                </button>
              ))}
            </div>

            {/* Clickable QR Preview when QR is selected */}
            {directPaymentMethod === 'QR' && directTotalBs > 0 && (
              <div 
                onClick={() => {
                  sound.playClick();
                  setIsDirectQrZoomed(true);
                }}
                className="group p-2.5 rounded-xl bg-gradient-to-r from-emerald-950/70 to-black/70 border border-emerald-500/40 hover:border-amber-400 flex items-center justify-between gap-3 cursor-pointer transition active:scale-[0.99]"
                title="Toca para agrandar QR en pantalla completa"
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-1 rounded-lg bg-white shrink-0">
                    <img
                      src={
                        customQrUrl ||
                        `https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=8&data=${encodeURIComponent(
                          `PAGO_SIMPLE_BARRA_BS_${directTotalBs.toFixed(2)}`
                        )}`
                      }
                      alt="QR Cobro"
                      className="w-14 h-14 object-contain"
                    />
                  </div>
                  <div className="text-xs">
                    <span className="font-bold text-amber-300">QR Simple ({formatMoney(directTotalBs)})</span>
                    <p className="text-[10px] text-slate-300">
                      Toca aquí para agrandar a pantalla completa
                    </p>
                  </div>
                </div>

                <div className="px-2 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase flex items-center gap-1 group-hover:bg-amber-500 group-hover:text-slate-950 transition">
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Agrandar</span>
                </div>
              </div>
            )}

            {/* Total and Submit */}
            <div className="pt-3 border-t border-white/10 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-400">Total a Cobrar:</span>
                <div className="text-xl font-black text-amber-400 font-digital">
                  {formatMoney(directTotalBs)}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowDirectSale(false)}
                  className="py-2.5 px-3 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={directSelectedItems.length === 0}
                  onClick={handleConfirmDirectSale}
                  className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-black text-xs sm:text-sm shadow-lg flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>COBRAR VENTA</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN DIRECT SALE QR ZOOM MODAL */}
      {isDirectQrZoomed && (
        <div 
          onClick={() => {
            sound.playClick();
            setIsDirectQrZoomed(false);
          }}
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/95 backdrop-blur-lg animate-in fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white text-slate-900 p-6 sm:p-7 shadow-2xl border-4 border-amber-400 flex flex-col items-center text-center space-y-4 animate-in zoom-in-95"
          >
            <div className="w-full flex items-center justify-between pb-2 border-b border-slate-200">
              <div className="text-left">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                  QR SIMPLE BOLIVIA
                </span>
                <h3 className="text-sm font-black text-slate-800 uppercase mt-0.5">
                  {salonName} - Venta de Barra
                </h3>
              </div>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setIsDirectQrZoomed(false);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-500 uppercase">
                Monto Exacto a Pagar
              </div>
              <div className="text-3xl sm:text-4xl font-black font-digital text-slate-950 mt-0.5">
                {formatMoney(directTotalBs)}
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-2xl border-2 border-slate-200 shadow-inner">
              <img
                src={
                  customQrUrl ||
                  `https://api.qrserver.com/v1/create-qr-code/?size=380x380&margin=15&data=${encodeURIComponent(
                    `PAGO_SIMPLE_BARRA_BS_${directTotalBs.toFixed(2)}`
                  )}`
                }
                alt="Código QR Ampliado"
                className="w-64 h-64 sm:w-72 sm:h-72 object-contain rounded-xl select-none"
              />
            </div>

            <p className="text-[11px] text-slate-500 max-w-xs leading-relaxed">
              Escanea desde BNB, BCP, Banco Unión, BancoSol, Fie, Mercantil, Ganadero o cualquier banco boliviano.
            </p>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setIsDirectQrZoomed(false);
              }}
              className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs uppercase tracking-wider transition cursor-pointer shadow-lg"
            >
              CERRAR / VOLVER
            </button>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE PRODUCT MODAL (Replaces blocked window.confirm) */}
      {productToDelete && (
        <div 
          onClick={() => setProductToDelete(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#09150e] border border-rose-500/40 shadow-2xl p-5 sm:p-6 text-white space-y-4 animate-in zoom-in-95"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white">Eliminar Producto</h3>
                <p className="text-xs text-slate-400">Confirmación de seguridad</p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-black/50 border border-white/5 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                {productToDelete.category}
              </span>
              <p className="text-sm font-black text-white">
                {productToDelete.name}
              </p>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-amber-400 font-digital font-bold">
                  {formatMoney(productToDelete.price)}
                </span>
                <span className="text-slate-400">Stock: {productToDelete.stock}</span>
              </div>
            </div>

            <p className="text-xs text-slate-300">
              ¿Estás seguro de que deseas eliminar permanentemente este producto del inventario?
            </p>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProductToDelete(null)}
                className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playWarning();
                  onDeleteProduct(productToDelete.id);
                  setProductToDelete(null);
                }}
                className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white text-xs font-black shadow-lg shadow-rose-950/60 transition active:scale-95 cursor-pointer"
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
