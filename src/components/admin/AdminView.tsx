import React, { useState } from 'react';
import { 
  BarChart3, 
  DollarSign, 
  Shield, 
  Store, 
  Database, 
  Download, 
  Upload, 
  RefreshCcw, 
  Check, 
  Clock, 
  Award,
  CircleAlert,
  Save,
  Lock,
  ShieldCheck,
  KeyRound,
  Code2,
  Smartphone,
  Sparkles
} from 'lucide-react';
import { BillingMode, PricingConfig, SaleRecord, SalonSettings, Table } from '../../types';
import { formatDurationHMS, formatDurationHuman, formatMoney } from '../../utils/pricing';
import { sound } from '../../utils/audio';

interface AdminViewProps {
  settings: SalonSettings;
  pricingConfig: PricingConfig;
  tables: Table[];
  sales: SaleRecord[];
  onSaveSettings: (settings: SalonSettings) => void;
  onSavePricing: (pricing: PricingConfig, applyToAllTables?: boolean) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonStr: string) => boolean;
  onResetFactoryData: () => void;
  onLockToEmployee?: () => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  settings,
  pricingConfig,
  tables,
  sales,
  onSaveSettings,
  onSavePricing,
  onExportBackup,
  onImportBackup,
  onResetFactoryData,
  onLockToEmployee,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'informes' | 'tarifas' | 'salon' | 'seguridad' | 'backup'>('informes');

  // Pricing form
  const [generalRate, setGeneralRate] = useState(pricingConfig.generalHourlyRate.toString());
  const [billingMode, setBillingMode] = useState<BillingMode>(pricingConfig.billingMode);
  const [minMinutes, setMinMinutes] = useState(pricingConfig.minChargeMinutes.toString());
  const [applyToAll, setApplyToAll] = useState(true);
  const [pricingSaved, setPricingSaved] = useState(false);

  // Salon form
  const [salonName, setSalonName] = useState(settings.salonName);
  const [salonSubtitle, setSalonSubtitle] = useState(settings.salonSubtitle);
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [qrCodeUrl, setQrCodeUrl] = useState(settings.qrCodeUrl || '');
  const [salonSaved, setSalonSaved] = useState(false);

  const handleQrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result as string;
      setQrCodeUrl(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  // PIN security form
  const [adminPin, setAdminPin] = useState(settings.adminPin);
  const [employeePin, setEmployeePin] = useState(settings.employeePin);
  const [pinSaved, setPinSaved] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  // File import state & Reset modal
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Aggregated analytics for Informes
  const totalRecaudadoTotal = sales.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalHorasMs = sales.reduce((sum, s) => sum + (s.playTimeMs || 0), 0);
  const totalPartidas = sales.filter((s) => Boolean(s.tableNumber)).length;

  // Usage by table ranking
  const tableStats = tables.map((t) => {
    const tableSales = sales.filter((s) => s.tableNumber === t.number);
    const revenue = tableSales.reduce((sum, s) => sum + s.tableCost, 0);
    const timeMs = tableSales.reduce((sum, s) => sum + (s.playTimeMs || 0), 0);
    return {
      tableNumber: t.number,
      tableName: t.name,
      gamesCount: tableSales.length,
      revenue,
      timeMs
    };
  }).sort((a, b) => b.revenue - a.revenue);

  const handlePricingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sound.playCashRegister();
    onSavePricing({
      generalHourlyRate: parseFloat(generalRate) || 20,
      billingMode,
      minChargeMinutes: parseInt(minMinutes) || 0
    }, applyToAll);
    setPricingSaved(true);
    setTimeout(() => setPricingSaved(false), 3000);
  };

  const handleSalonSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    onSaveSettings({
      ...settings,
      salonName: salonName.trim() || 'BILLAR CONTROL',
      salonSubtitle: salonSubtitle.trim(),
      address: address.trim(),
      phone: phone.trim(),
      qrCodeUrl: qrCodeUrl.trim() || undefined
    });
    setSalonSaved(true);
    setTimeout(() => setSalonSaved(false), 2500);
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    setPinError(null);
    if (adminPin.length < 4) {
      setPinError('El PIN de administrador debe tener al menos 4 dígitos.');
      sound.playWarning();
      return;
    }
    onSaveSettings({
      ...settings,
      adminPin: adminPin.trim(),
      employeePin: employeePin.trim() || '0000'
    });
    setPinSaved(true);
    setTimeout(() => setPinSaved(false), 2500);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      const success = onImportBackup(content);
      if (success) {
        sound.playCashRegister();
        setImportStatus('¡Copia de seguridad restaurada correctamente!');
        setTimeout(() => setImportStatus(null), 4000);
      } else {
        sound.playWarning();
        setImportStatus('Error al leer el archivo JSON.');
      }
    };
    reader.readAsText(file);
  };

  const subTabs = [
    { id: 'informes' as const, label: 'Informes & Estadísticas', icon: BarChart3, iconOnly: false },
    { id: 'tarifas' as const, label: 'Configuración de Precios', icon: DollarSign, iconOnly: false },
    { id: 'salon' as const, label: '🏷️ Nombre y Datos del Local', icon: Store, iconOnly: false },
    { id: 'seguridad' as const, label: 'Usuarios & PIN', icon: Shield, iconOnly: false },
    { id: 'backup' as const, label: 'Copia de Seguridad', icon: Database, iconOnly: false },
  ];

  return (
    <div className="space-y-4">
      {/* Security Status Banner for Owner */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-emerald-950/40 to-black/60 border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-amber-300 uppercase tracking-wider">
                👑 Modo Dueño Desbloqueado
              </span>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                ACTIVO
              </span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Acceso total concedido. Al retirarte, bloquea para que los empleados no modifiquen datos ni vean la recaudación.
            </p>
          </div>
        </div>

        {onLockToEmployee && (
          <button
            type="button"
            onClick={() => {
              sound.playWarning();
              onLockToEmployee();
            }}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-lg shadow-rose-950/60 flex items-center justify-center gap-2 transition active:scale-95 cursor-pointer shrink-0"
            title="Bloquear de inmediato a modo Empleado"
          >
            <Lock className="w-4 h-4" />
            <span>BLOQUEAR (MODO EMPLEADO)</span>
          </button>
        )}
      </div>

      {/* Sub-tabs header */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none border-b border-emerald-950">
        {subTabs.map((st) => {
          const Icon = st.icon;
          const isActive = activeSubTab === st.id;
          return (
            <button
              key={st.id}
              onClick={() => {
                sound.playClick();
                setActiveSubTab(st.id);
              }}
              title={st.iconOnly ? 'Acceso Desarrollador' : st.label}
              aria-label={st.label}
              className={`flex items-center justify-center gap-1.5 ${
                st.iconOnly ? 'px-2.5 py-2' : 'px-3 py-2'
              } rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                  : 'bg-black/30 text-slate-400 hover:text-white border border-white/5'
              }`}
            >
              <Icon className={st.iconOnly ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
              {!st.iconOnly && <span>{st.label}</span>}
            </button>
          );
        })}
      </div>

      {/* SUBTAB 1: INFORMES */}
      {activeSubTab === 'informes' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-black/40 border border-emerald-950">
              <div className="text-xs text-slate-400 font-bold uppercase tracking-wider">
                Recaudación Histórica
              </div>
              <div className="text-2xl font-black text-amber-300 font-digital mt-1">
                {formatMoney(totalRecaudadoTotal)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Todas las ventas registradas
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-black/40 border border-emerald-950">
              <div className="text-xs text-slate-400 font-bold uppercase tracking-wider">
                Total Partidas Jugadas
              </div>
              <div className="text-2xl font-black text-white font-digital mt-1">
                {totalPartidas}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Sesiones de mesa finalizadas
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-black/40 border border-emerald-950">
              <div className="text-xs text-slate-400 font-bold uppercase tracking-wider">
                Tiempo Total de Juego
              </div>
              <div className="text-2xl font-black text-emerald-400 font-digital mt-1">
                {formatDurationHuman(totalHorasMs)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Horas acumuladas en el salón
              </div>
            </div>
          </div>

          {/* Ranking de Mesas más utilizadas */}
          <div className="p-4 sm:p-5 rounded-2xl bg-black/40 border border-emerald-950 space-y-3">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" />
              <h3 className="text-sm sm:text-base font-extrabold text-white">
                Rendimiento y Mesas Más Utilizadas
              </h3>
            </div>

            <div className="space-y-2">
              {tableStats.map((stat, idx) => (
                <div
                  key={stat.tableNumber}
                  className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 text-center font-black text-amber-400 font-digital text-base">
                      #{idx + 1}
                    </span>
                    <div>
                      <div className="font-bold text-white text-sm">{stat.tableName}</div>
                      <div className="text-slate-400 text-[11px]">
                        {stat.gamesCount} partidas • {formatDurationHuman(stat.timeMs)} de juego
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-digital font-black text-amber-300 text-sm sm:text-base">
                      {formatMoney(stat.revenue)}
                    </div>
                    <div className="text-[10px] text-slate-500">Recaudado mesa</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: CONFIGURACIÓN DE PRECIOS */}
      {activeSubTab === 'tarifas' && (
        <form onSubmit={handlePricingSubmit} className="max-w-xl p-5 rounded-2xl bg-black/40 border border-emerald-950 space-y-4">
          <div>
            <h3 className="text-base font-extrabold text-white">Tarifas y Modalidad de Cobro</h3>
            <p className="text-xs text-slate-400">
              Define el precio por hora estándar en Bolivianos (Bs) y cómo se redondean los tiempos de juego.
            </p>
          </div>

          {/* Tarifa General */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Tarifa General por Hora (Bs):
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-2.5 text-amber-400 font-bold text-sm">Bs</span>
              <input
                type="number"
                step="0.5"
                min="1"
                value={generalRate}
                onChange={(e) => setGeneralRate(e.target.value)}
                required
                className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-black/60 border border-emerald-800 text-white font-digital font-bold text-base"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Las mesas que no tengan tarifa especial usarán este precio.
            </p>
          </div>

          {/* Modalidad de Cálculo */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Modo de Cálculo del Cobro:
            </label>
            <div className="space-y-2">
              {[
                {
                  id: 'PROPORTIONAL' as BillingMode,
                  title: 'Cobro Proporcional (Recomendado)',
                  desc: 'Calcula proporcionalmente al minuto exacto (ej. 30 min = mitad de tarifa).',
                },
                {
                  id: 'BLOCKS_15' as BillingMode,
                  title: 'Bloques de 15 Minutos',
                  desc: 'Redondea hacia arriba al bloque de 15 minutos más cercano (1-15m, 16-30m, etc.).',
                },
                {
                  id: 'BLOCKS_30' as BillingMode,
                  title: 'Bloques de 30 Minutos (Media Hora)',
                  desc: 'Redondea hacia arriba en intervalos de 30 minutos.',
                },
                {
                  id: 'STARTED_HOUR' as BillingMode,
                  title: 'Hora Iniciada',
                  desc: 'Cobra la hora completa una vez transcurrido el tiempo (ej. 5 min = 1 hora completa).',
                },
                {
                  id: 'EXACT_MINUTE' as BillingMode,
                  title: 'Minuto a Minuto Exacto',
                  desc: 'Tarifa dividida estrictamente entre 60.',
                },
              ].map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-start gap-3 p-3 rounded-xl border transition cursor-pointer ${
                    billingMode === opt.id
                      ? 'bg-emerald-950/50 border-emerald-500/60'
                      : 'bg-black/30 border-white/5 hover:border-emerald-900/40'
                  }`}
                >
                  <input
                    type="radio"
                    name="billingMode"
                    value={opt.id}
                    checked={billingMode === opt.id}
                    onChange={() => setBillingMode(opt.id)}
                    className="mt-1 text-emerald-500"
                  />
                  <div>
                    <div className="text-xs font-bold text-white">{opt.title}</div>
                    <div className="text-[11px] text-slate-400">{opt.desc}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Tiempo Mínimo */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Tiempo Mínimo de Cobro (Minutos):
            </label>
            <input
              type="number"
              min="0"
              step="5"
              value={minMinutes}
              onChange={(e) => setMinMinutes(e.target.value)}
              placeholder="0 (Sin mínimo)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-emerald-800 text-white font-digital text-sm"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Si se fija en 15 minutos, cualquier partida menor a 15 min pagará como mínimo 15 minutos.
            </p>
          </div>

          {/* Aplicar a todas las mesas automáticamente */}
          <div 
            onClick={() => setApplyToAll(!applyToAll)}
            className={`p-3.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-3 ${
              applyToAll 
                ? 'bg-emerald-950/60 border-emerald-500/60 shadow-md' 
                : 'bg-black/30 border-white/10 opacity-70'
            }`}
          >
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="applyToAllTablesCheck"
                checked={applyToAll}
                onChange={(e) => setApplyToAll(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 cursor-pointer rounded shrink-0"
              />
              <div>
                <label htmlFor="applyToAllTablesCheck" className="text-xs font-bold text-white cursor-pointer block">
                  Aplicar de inmediato a todas las mesas del salón
                </label>
                <span className="text-[11px] text-emerald-300 block">
                  Si pones {generalRate || 20} Bs, todas las mesas (Mesa 1, 2, 3...) tendrán {generalRate || 20} Bs/h automáticamente.
                </span>
              </div>
            </div>
            <span className="text-xs font-black text-amber-300 font-digital shrink-0 bg-black/50 px-2 py-1 rounded-lg border border-amber-400/30">
              Bs {generalRate || 20}/h
            </span>
          </div>

          {/* Policy Note */}
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
            Los cambios de tarifa se aplican de inmediato para todas las mesas libres y nuevas partidas. Las partidas actualmente abiertas conservan la tarifa con la que iniciaron.
          </div>

          <button
            type="submit"
            className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-black text-xs sm:text-sm shadow-xl shadow-emerald-950/50 flex items-center justify-center gap-2 cursor-pointer transition active:scale-95"
          >
            {pricingSaved ? <Check className="w-5 h-5 text-amber-300" /> : <Save className="w-5 h-5" />}
            <span>{pricingSaved ? `¡PRECIO DE ${generalRate} Bs APLICADO A TODAS LAS MESAS!` : `GUARDAR Y APLICAR ${generalRate} Bs/h A TODAS LAS MESAS`}</span>
          </button>
        </form>
      )}

      {/* SUBTAB 3: DATOS DEL SALÓN */}
      {activeSubTab === 'salon' && (
        <form onSubmit={handleSalonSubmit} className="max-w-xl p-5 rounded-2xl bg-black/40 border border-emerald-950 space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                🏷️ Nombre y Datos del Local
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
                EDITABLE
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Aquí puedes cambiar el nombre de tu negocio, eslogan, dirección y teléfono. Se actualizarán inmediatamente en la cabecera y en los tickets.
            </p>
          </div>

          {/* Live Preview */}
          <div className="p-3.5 rounded-2xl bg-black/60 border border-amber-500/30 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-amber-300">
              <span>Vista previa en la cabecera:</span>
              <span className="text-slate-400 font-normal">Se actualiza en tiempo real</span>
            </div>
            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#07100b] border border-emerald-900">
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-800 border border-emerald-600 font-digital font-black text-amber-300 text-sm shrink-0">
                8
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-white uppercase truncate tracking-wide">
                  {salonName.trim() || 'NOMBRE DE TU LOCAL'}
                </div>
                <div className="text-[10px] text-emerald-400 truncate">
                  {salonSubtitle.trim() || 'Salón de Billar & Pool Bar'}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-amber-300 mb-1">
              NOMBRE COMERCIAL DEL LOCAL (OBLIGATORIO):
            </label>
            <input
              type="text"
              value={salonName}
              onChange={(e) => setSalonName(e.target.value)}
              required
              placeholder="Ej: BILLAR CLUB IMPERIAL"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/70 border-2 border-amber-500/60 focus:border-amber-400 focus:outline-none text-white text-base font-extrabold uppercase"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Nombre principal que verán los clientes y que saldrá en la parte superior.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Subtítulo / Eslogan:
            </label>
            <input
              type="text"
              value={salonSubtitle}
              onChange={(e) => setSalonSubtitle(e.target.value)}
              placeholder="Ej: Salón de Billar & Pool Bar"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-emerald-800 text-white text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Dirección:
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Ej: Av. Heroínas #450, Bolivia"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-emerald-800 text-white text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Teléfono / Celular de Contacto:
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Ej: 77889900"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-emerald-800 text-white text-sm"
            />
          </div>

          {/* QR Code configuration for payments */}
          <div className="p-3.5 rounded-2xl bg-black/50 border border-emerald-900/50 space-y-3">
            <div>
              <label className="block text-xs font-bold text-amber-300">
                Código QR de Cobro (Simple QR Bolivia)
              </label>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Sube la foto de tu QR bancario (BNB, BCP, Banco Unión, etc.) para que se muestre en pantalla gigante al cobrar.
              </p>
            </div>

            <div className="flex items-center gap-3">
              {/* Preview */}
              <div className="p-1.5 rounded-xl bg-white shrink-0 shadow-md">
                <img
                  src={
                    qrCodeUrl ||
                    'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=COBRO_SIMPLE_BILLAR'
                  }
                  alt="QR del Salón"
                  className="w-20 h-20 object-contain"
                />
              </div>

              <div className="space-y-2 flex-1">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-900/40 hover:bg-emerald-800/60 border border-emerald-700/50 text-emerald-300 text-xs font-bold cursor-pointer transition">
                  <span>Subir foto de mi QR bancario</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleQrUpload}
                    className="hidden"
                  />
                </label>

                {qrCodeUrl && (
                  <button
                    type="button"
                    onClick={() => setQrCodeUrl('')}
                    className="block text-[11px] text-rose-400 hover:underline"
                  >
                    Restablecer al QR automático
                  </button>
                )}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm shadow-lg flex items-center justify-center gap-2"
          >
            {salonSaved ? <Check className="w-4 h-4 text-amber-300" /> : <Save className="w-4 h-4" />}
            <span>{salonSaved ? '¡Datos Guardados!' : 'GUARDAR DATOS DEL SALÓN'}</span>
          </button>
        </form>
      )}

      {/* SUBTAB 4: USUARIOS & PIN */}
      {activeSubTab === 'seguridad' && (
        <form onSubmit={handlePinSubmit} className="max-w-xl p-5 rounded-2xl bg-black/40 border border-emerald-950 space-y-4">
          <div>
            <h3 className="text-base font-extrabold text-white">Seguridad y Códigos PIN</h3>
            <p className="text-xs text-slate-400">
              Protege el panel de administración, el cierre de caja y las tarifas contra accesos no autorizados.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-amber-300 mb-1">
                PIN de Administrador (4 dígitos):
              </label>
              <input
                type="password"
                maxLength={6}
                value={adminPin}
                onChange={(e) => setAdminPin(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-amber-500/50 text-white font-digital font-bold text-lg tracking-widest text-center"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                PIN por defecto: <span className="text-white font-bold">1234</span>
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                PIN de Empleado (Opcional):
              </label>
              <input
                type="password"
                maxLength={6}
                value={employeePin}
                onChange={(e) => setEmployeePin(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-emerald-800 text-white font-digital font-bold text-lg tracking-widest text-center"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                PIN por defecto: <span className="text-white font-bold">0000</span>
              </p>
            </div>
          </div>

          {pinError && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-200 text-xs font-bold">
              {pinError}
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm shadow-lg flex items-center justify-center gap-2"
          >
            {pinSaved ? <Check className="w-4 h-4 text-amber-300" /> : <Save className="w-4 h-4" />}
            <span>{pinSaved ? '¡PIN Actualizado!' : 'GUARDAR CÓDIGOS PIN'}</span>
          </button>
        </form>
      )}

      {/* SUBTAB 5: COPIA DE SEGURIDAD */}
      {activeSubTab === 'backup' && (
        <div className="max-w-xl p-5 rounded-2xl bg-black/40 border border-emerald-950 space-y-4">
          <div>
            <h3 className="text-base font-extrabold text-white">Copias de Seguridad & Restauración</h3>
            <p className="text-xs text-slate-400">
              Guarda toda la información de mesas, productos, ventas y caja en un archivo descargable.
            </p>
          </div>

          {importStatus && (
            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500 text-emerald-300 text-xs font-bold">
              {importStatus}
            </div>
          )}

          <div className="space-y-3">
            {/* Export */}
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-white">Descargar Copia de Respaldo</div>
                <div className="text-xs text-slate-400">
                  Exporta un archivo JSON con todas tus ventas, mesas y configuración.
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onExportBackup();
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>Exportar JSON</span>
              </button>
            </div>

            {/* Import */}
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-white">Restaurar Copia de Seguridad</div>
                <div className="text-xs text-slate-400">
                  Sube un archivo JSON de respaldo anterior para recuperar todos los datos.
                </div>
              </div>

              <label className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-white/10 cursor-pointer shrink-0">
                <Upload className="w-4 h-4" />
                <span>Restaurar</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {/* Reset */}
            <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-900/30 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-rose-300">Restablecer Valores de Fábrica</div>
                <div className="text-xs text-slate-400">
                  Reinicia las 5 mesas por defecto y borra el historial de pruebas.
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  sound.playWarning();
                  setShowResetConfirm(true);
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shrink-0"
              >
                <RefreshCcw className="w-4 h-4" />
                <span>Restablecer</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMAR RESET DE FÁBRICA */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-zinc-900 border border-rose-600/50 p-5 shadow-2xl text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 mx-auto flex items-center justify-center">
              <RefreshCcw className="w-6 h-6 animate-spin-slow" />
            </div>
            <div>
              <h4 className="text-base font-extrabold text-white">¿Restablecer de Fábrica?</h4>
              <p className="text-xs text-slate-300 mt-1">
                Esta acción reiniciará las 5 mesas iniciales y borrará el historial de partidas y ventas de prueba.
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="flex-1 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-slate-300 font-bold text-xs"
              >
                CANCELAR
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playCashRegister();
                  setShowResetConfirm(false);
                  onResetFactoryData();
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs shadow-lg shadow-rose-950/50"
              >
                SÍ, RESTABLECER
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
