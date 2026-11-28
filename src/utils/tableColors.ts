/**
 * Paleta de colores temáticos distintivos para las mesas de billar.
 * Permite que cada mesa tenga un fondo de color propio y único,
 * fácilmente reconocible a simple vista en el salón.
 */

export interface TableColorTheme {
  id: string;
  name: string;
  hex: string;
  // Gradientes de fondo para cada estado
  availableBg: string;
  playingBg: string;
  pausedBg: string;
  reservedBg: string;
  // Bordes y resplandores
  availableBorder: string;
  playingBorder: string;
  pausedBorder: string;
  reservedBorder: string;
  // Bolilla con número de mesa
  ballBg: string;
  ballBorder: string;
  ballText: string;
  // Acentos y brillos
  accentText: string;
  lightPillBg: string;
  ambientGlow: string;
  topStripe: string;
  startBtnBg: string;
  startBtnText: string;
}

export const TABLE_COLOR_THEMES: TableColorTheme[] = [
  // 1: Verde Esmeralda Clásico (Paño tradicional de Billar)
  {
    id: 'emerald',
    name: 'Verde Esmeralda',
    hex: '#10b981',
    availableBg: 'from-[#083820] via-[#042415] to-[#02130b]',
    playingBg: 'from-[#330c18] via-[#092b19] to-[#03130c]',
    pausedBg: 'from-[#2e1d05] via-[#082717] to-[#03120b]',
    reservedBg: 'from-[#052833] via-[#062416] to-[#02130a]',
    availableBorder: 'border-emerald-500/70 hover:border-emerald-400 shadow-emerald-950/50',
    playingBorder: 'border-rose-500/90 ring-2 ring-rose-500/50 shadow-rose-950/60',
    pausedBorder: 'border-amber-500/90 ring-2 ring-amber-500/50 shadow-amber-950/60',
    reservedBorder: 'border-cyan-500/80 shadow-cyan-950/50',
    ballBg: 'bg-emerald-950',
    ballBorder: 'border-emerald-400',
    ballText: 'text-emerald-300',
    accentText: 'text-emerald-400',
    lightPillBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    ambientGlow: 'shadow-[0_0_35px_rgba(16,185,129,0.22)]',
    topStripe: 'bg-gradient-to-r from-emerald-500 via-green-400 to-emerald-600',
    startBtnBg: 'bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 shadow-emerald-950/60',
    startBtnText: 'text-white',
  },

  // 2: Azul Zafiro Real (Paño Azul Torneo / Simonis Blue)
  {
    id: 'blue',
    name: 'Azul Zafiro',
    hex: '#3b82f6',
    availableBg: 'from-[#0a336e] via-[#062045] to-[#021024]',
    playingBg: 'from-[#300c1c] via-[#07244d] to-[#021025]',
    pausedBg: 'from-[#2b1c06] via-[#072248] to-[#021025]',
    reservedBg: 'from-[#06334a] via-[#072248] to-[#021024]',
    availableBorder: 'border-blue-500/70 hover:border-blue-400 shadow-blue-950/50',
    playingBorder: 'border-rose-500/90 ring-2 ring-rose-500/50 shadow-rose-950/60',
    pausedBorder: 'border-amber-500/90 ring-2 ring-amber-500/50 shadow-amber-950/60',
    reservedBorder: 'border-cyan-500/80 shadow-cyan-950/50',
    ballBg: 'bg-blue-950',
    ballBorder: 'border-blue-400',
    ballText: 'text-blue-300',
    accentText: 'text-blue-400',
    lightPillBg: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
    ambientGlow: 'shadow-[0_0_35px_rgba(59,130,246,0.22)]',
    topStripe: 'bg-gradient-to-r from-blue-500 via-sky-400 to-indigo-600',
    startBtnBg: 'bg-gradient-to-r from-blue-600 to-sky-600 hover:from-blue-500 hover:to-sky-500 shadow-blue-950/60',
    startBtnText: 'text-white',
  },

  // 3: Rojo Borgoña / Rubí Imperial (Paño Borgoña de Torneo)
  {
    id: 'ruby',
    name: 'Rojo Rubí / Borgoña',
    hex: '#f43f5e',
    availableBg: 'from-[#520e23] via-[#350716] to-[#1c030b]',
    playingBg: 'from-[#5e0921] via-[#3a0515] to-[#1c020a]',
    pausedBg: 'from-[#3a1d06] via-[#310715] to-[#1a030a]',
    reservedBg: 'from-[#141d3e] via-[#300714] to-[#19030a]',
    availableBorder: 'border-rose-500/70 hover:border-rose-400 shadow-rose-950/50',
    playingBorder: 'border-rose-500/95 ring-2 ring-rose-500/60 shadow-rose-950/70',
    pausedBorder: 'border-amber-500/90 ring-2 ring-amber-500/50 shadow-amber-950/60',
    reservedBorder: 'border-cyan-500/80 shadow-cyan-950/50',
    ballBg: 'bg-rose-950',
    ballBorder: 'border-rose-400',
    ballText: 'text-rose-300',
    accentText: 'text-rose-400',
    lightPillBg: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    ambientGlow: 'shadow-[0_0_35px_rgba(244,63,94,0.25)]',
    topStripe: 'bg-gradient-to-r from-rose-500 via-red-400 to-pink-600',
    startBtnBg: 'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 shadow-rose-950/60',
    startBtnText: 'text-white',
  },

  // 4: Ámbar Dorado / Oro VIP (Mesa VIP / Bronce)
  {
    id: 'amber',
    name: 'Ámbar Dorado',
    hex: '#f59e0b',
    availableBg: 'from-[#482b06] via-[#2f1c03] to-[#180e01]',
    playingBg: 'from-[#3f0f1b] via-[#301c03] to-[#180e01]',
    pausedBg: 'from-[#4d2f06] via-[#321c03] to-[#180e01]',
    reservedBg: 'from-[#082a3c] via-[#2d1c03] to-[#160d01]',
    availableBorder: 'border-amber-500/70 hover:border-amber-400 shadow-amber-950/50',
    playingBorder: 'border-rose-500/90 ring-2 ring-rose-500/50 shadow-rose-950/60',
    pausedBorder: 'border-amber-500/95 ring-2 ring-amber-500/60 shadow-amber-950/70',
    reservedBorder: 'border-cyan-500/80 shadow-cyan-950/50',
    ballBg: 'bg-amber-950',
    ballBorder: 'border-amber-400',
    ballText: 'text-amber-300',
    accentText: 'text-amber-400',
    lightPillBg: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    ambientGlow: 'shadow-[0_0_35px_rgba(245,158,11,0.22)]',
    topStripe: 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600',
    startBtnBg: 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 shadow-amber-950/60',
    startBtnText: 'text-slate-950 font-black',
  },

  // 5: Púrpura Real / Amatista (Paño Morado Premium)
  {
    id: 'purple',
    name: 'Púrpura Real',
    hex: '#a855f7',
    availableBg: 'from-[#3e115c] via-[#27093b] to-[#14031f]',
    playingBg: 'from-[#3c0926] via-[#28093d] to-[#140320]',
    pausedBg: 'from-[#331e07] via-[#27093b] to-[#13031f]',
    reservedBg: 'from-[#09263c] via-[#26083a] to-[#13031e]',
    availableBorder: 'border-purple-500/70 hover:border-purple-400 shadow-purple-950/50',
    playingBorder: 'border-rose-500/90 ring-2 ring-rose-500/50 shadow-rose-950/60',
    pausedBorder: 'border-amber-500/90 ring-2 ring-amber-500/50 shadow-amber-950/60',
    reservedBorder: 'border-cyan-500/80 shadow-cyan-950/50',
    ballBg: 'bg-purple-950',
    ballBorder: 'border-purple-400',
    ballText: 'text-purple-300',
    accentText: 'text-purple-400',
    lightPillBg: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    ambientGlow: 'shadow-[0_0_35px_rgba(168,85,247,0.25)]',
    topStripe: 'bg-gradient-to-r from-purple-500 via-fuchsia-400 to-indigo-600',
    startBtnBg: 'bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 shadow-purple-950/60',
    startBtnText: 'text-white',
  },

  // 6: Turquesa Caribe / Verde Azulado (Paño Cyan Tournament)
  {
    id: 'teal',
    name: 'Turquesa Caribe',
    hex: '#14b8a6',
    availableBg: 'from-[#084144] via-[#042a2d] to-[#021719]',
    playingBg: 'from-[#330c1b] via-[#052b2e] to-[#021719]',
    pausedBg: 'from-[#2e1d06] via-[#05292c] to-[#021618]',
    reservedBg: 'from-[#053243] via-[#05292c] to-[#021517]',
    availableBorder: 'border-teal-500/70 hover:border-teal-400 shadow-teal-950/50',
    playingBorder: 'border-rose-500/90 ring-2 ring-rose-500/50 shadow-rose-950/60',
    pausedBorder: 'border-amber-500/90 ring-2 ring-amber-500/50 shadow-amber-950/60',
    reservedBorder: 'border-cyan-500/80 shadow-cyan-950/50',
    ballBg: 'bg-teal-950',
    ballBorder: 'border-teal-400',
    ballText: 'text-teal-300',
    accentText: 'text-teal-400',
    lightPillBg: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
    ambientGlow: 'shadow-[0_0_35px_rgba(20,184,166,0.22)]',
    topStripe: 'bg-gradient-to-r from-teal-500 via-cyan-400 to-emerald-600',
    startBtnBg: 'bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 shadow-teal-950/60',
    startBtnText: 'text-white',
  },

  // 7: Naranja Mandarina / Terracota (Paño Sunset / Camel)
  {
    id: 'orange',
    name: 'Naranja Sunset',
    hex: '#f97316',
    availableBg: 'from-[#4e1d08] via-[#341203] to-[#1c0901]',
    playingBg: 'from-[#460918] via-[#331103] to-[#1b0801]',
    pausedBg: 'from-[#3e1f06] via-[#321203] to-[#1a0801]',
    reservedBg: 'from-[#09263c] via-[#311203] to-[#1a0801]',
    availableBorder: 'border-orange-500/70 hover:border-orange-400 shadow-orange-950/50',
    playingBorder: 'border-rose-500/90 ring-2 ring-rose-500/50 shadow-rose-950/60',
    pausedBorder: 'border-amber-500/90 ring-2 ring-amber-500/50 shadow-amber-950/60',
    reservedBorder: 'border-cyan-500/80 shadow-cyan-950/50',
    ballBg: 'bg-orange-950',
    ballBorder: 'border-orange-400',
    ballText: 'text-orange-300',
    accentText: 'text-orange-400',
    lightPillBg: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    ambientGlow: 'shadow-[0_0_35px_rgba(249,115,22,0.22)]',
    topStripe: 'bg-gradient-to-r from-orange-500 via-amber-400 to-red-600',
    startBtnBg: 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 shadow-orange-950/60',
    startBtnText: 'text-slate-950 font-black',
  },

  // 8: Azul Índigo Profundo (Paño Midnight Blue)
  {
    id: 'indigo',
    name: 'Azul Índigo',
    hex: '#6366f1',
    availableBg: 'from-[#1c1c68] via-[#121245] to-[#080824]',
    playingBg: 'from-[#350b24] via-[#121245] to-[#080824]',
    pausedBg: 'from-[#2e1b07] via-[#111142] to-[#080823]',
    reservedBg: 'from-[#072740] via-[#111141] to-[#080822]',
    availableBorder: 'border-indigo-500/70 hover:border-indigo-400 shadow-indigo-950/50',
    playingBorder: 'border-rose-500/90 ring-2 ring-rose-500/50 shadow-rose-950/60',
    pausedBorder: 'border-amber-500/90 ring-2 ring-amber-500/50 shadow-amber-950/60',
    reservedBorder: 'border-cyan-500/80 shadow-cyan-950/50',
    ballBg: 'bg-indigo-950',
    ballBorder: 'border-indigo-400',
    ballText: 'text-indigo-300',
    accentText: 'text-indigo-400',
    lightPillBg: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    ambientGlow: 'shadow-[0_0_35px_rgba(99,102,241,0.22)]',
    topStripe: 'bg-gradient-to-r from-indigo-500 via-purple-400 to-blue-600',
    startBtnBg: 'bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 shadow-indigo-950/60',
    startBtnText: 'text-white',
  },

  // 9: Verde Lima / Chartreuse (Verde Brillante Eléctrico)
  {
    id: 'lime',
    name: 'Verde Lima',
    hex: '#84cc16',
    availableBg: 'from-[#30480b] via-[#1e2f06] to-[#0e1702]',
    playingBg: 'from-[#3b0b1a] via-[#1e2f06] to-[#0e1702]',
    pausedBg: 'from-[#342106] via-[#1e2f06] to-[#0e1702]',
    reservedBg: 'from-[#082939] via-[#1d2d06] to-[#0d1602]',
    availableBorder: 'border-lime-500/70 hover:border-lime-400 shadow-lime-950/50',
    playingBorder: 'border-rose-500/90 ring-2 ring-rose-500/50 shadow-rose-950/60',
    pausedBorder: 'border-amber-500/90 ring-2 ring-amber-500/50 shadow-amber-950/60',
    reservedBorder: 'border-cyan-500/80 shadow-cyan-950/50',
    ballBg: 'bg-lime-950',
    ballBorder: 'border-lime-400',
    ballText: 'text-lime-300',
    accentText: 'text-lime-400',
    lightPillBg: 'bg-lime-500/20 text-lime-300 border-lime-500/40',
    ambientGlow: 'shadow-[0_0_35px_rgba(132,204,22,0.22)]',
    topStripe: 'bg-gradient-to-r from-lime-500 via-green-400 to-emerald-600',
    startBtnBg: 'bg-gradient-to-r from-lime-500 to-green-500 hover:from-lime-400 hover:to-green-400 shadow-lime-950/60',
    startBtnText: 'text-slate-950 font-black',
  },

  // 10: Rosa Fucsia Neón (Mesa Magenta / Fiesta)
  {
    id: 'fuchsia',
    name: 'Rosa Fucsia Neón',
    hex: '#d946ef',
    availableBg: 'from-[#4a1145] via-[#2f0a2c] to-[#180416]',
    playingBg: 'from-[#4c0923] via-[#30092c] to-[#180416]',
    pausedBg: 'from-[#321c07] via-[#2e092b] to-[#170415]',
    reservedBg: 'from-[#08263a] via-[#2d092a] to-[#160415]',
    availableBorder: 'border-fuchsia-500/70 hover:border-fuchsia-400 shadow-fuchsia-950/50',
    playingBorder: 'border-rose-500/90 ring-2 ring-rose-500/50 shadow-rose-950/60',
    pausedBorder: 'border-amber-500/90 ring-2 ring-amber-500/50 shadow-amber-950/60',
    reservedBorder: 'border-cyan-500/80 shadow-cyan-950/50',
    ballBg: 'bg-fuchsia-950',
    ballBorder: 'border-fuchsia-400',
    ballText: 'text-fuchsia-300',
    accentText: 'text-fuchsia-400',
    lightPillBg: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40',
    ambientGlow: 'shadow-[0_0_35px_rgba(217,70,239,0.25)]',
    topStripe: 'bg-gradient-to-r from-fuchsia-500 via-pink-400 to-rose-600',
    startBtnBg: 'bg-gradient-to-r from-fuchsia-600 to-pink-600 hover:from-fuchsia-500 hover:to-pink-500 shadow-fuchsia-950/60',
    startBtnText: 'text-white',
  },
];

/**
 * Retorna el tema de color para una mesa específica.
 * Si la mesa tiene un color explícito asignado, lo busca.
 * Si no, usa el número de mesa de forma determinista para que cada mesa tenga su propio color.
 */
export function getTableColorTheme(tableNumber: number, customColorId?: string): TableColorTheme {
  if (customColorId) {
    const found = TABLE_COLOR_THEMES.find((t) => t.id === customColorId);
    if (found) return found;
  }

  // Por defecto según número de mesa (1-indexed)
  const index = Math.abs(tableNumber - 1) % TABLE_COLOR_THEMES.length;
  return TABLE_COLOR_THEMES[index];
}
