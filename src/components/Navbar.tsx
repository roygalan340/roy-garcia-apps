import React from 'react';
import { 
  CircleDot, 
  Clock, 
  Lock, 
  Volume2, 
  VolumeX, 
  Maximize2, 
  UserCheck,
  HelpCircle
} from 'lucide-react';
import { Table, UserRole } from '../types';
import { sound } from '../utils/audio';

interface NavbarProps {
  salonName: string;
  tables: Table[];
  userRole: UserRole;
  onOpenPinModal: () => void;
  onOpenTestGuide: () => void;
  onLockToEmployee?: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  activeTab: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  salonName,
  tables,
  userRole,
  onOpenPinModal,
  onOpenTestGuide,
  onLockToEmployee,
  soundEnabled,
  onToggleSound
}) => {
  const [timeStr, setTimeStr] = React.useState('');

  React.useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(
        now.toLocaleTimeString('es-BO', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const activeTablesCount = tables.filter(
    (t) => t.isActive && (t.status === 'PLAYING' || t.status === 'PAUSED')
  ).length;
  const totalTablesCount = tables.filter((t) => t.isActive).length;

  const toggleFullscreen = () => {
    sound.playClick();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#07100b]/95 backdrop-blur-md border-b border-emerald-950/80 px-2.5 sm:px-4 py-2 sm:py-2.5 transition-all">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Brand / Logo + Salon Name */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          <div className="relative flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-emerald-600 via-emerald-800 to-green-950 border border-emerald-500/30 shadow-lg shadow-emerald-950/50 shrink-0">
            <span className="text-base sm:text-xl font-black text-amber-300 font-digital">8</span>
            <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h1 className="text-xs sm:text-sm md:text-base font-extrabold tracking-tight sm:tracking-wide text-white uppercase leading-snug line-clamp-2 break-words">
                {salonName}
              </h1>
              <span className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 shrink-0">
                Bs (BOLIVIA)
              </span>
            </div>
            
            {/* Mesas activas indicator */}
            <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-slate-400 mt-0.5">
              <span className="flex items-center gap-1">
                <CircleDot className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-400 fill-emerald-400/20 shrink-0" />
                <span className="font-semibold text-emerald-400">{activeTablesCount}</span>
                <span className="truncate">/ {totalTablesCount} mesas activas</span>
              </span>
            </div>
          </div>
        </div>

        {/* Center: Digital Clock on larger screens */}
        <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-lg bg-black/40 border border-emerald-900/40 text-amber-300 font-digital text-sm shrink-0">
          <Clock className="w-4 h-4 text-amber-400/80" />
          <span>{timeStr}</span>
        </div>

        {/* Right Action buttons */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Ayuda / Guía de Operación button */}
          <button
            onClick={() => {
              sound.playClick();
              onOpenTestGuide();
            }}
            className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-700/40 text-xs font-bold transition active:scale-95 cursor-pointer"
            title="Guía rápida de uso"
          >
            <HelpCircle className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            <span className="hidden sm:inline font-bold">Ayuda</span>
          </button>

          {/* Sound toggle */}
          <button
            onClick={() => {
              sound.playClick();
              onToggleSound();
            }}
            className="p-1.5 sm:p-2 rounded-lg bg-emerald-950/40 hover:bg-emerald-900/50 text-slate-300 hover:text-white border border-emerald-900/30 transition cursor-pointer"
            title={soundEnabled ? 'Silenciar sonidos' : 'Activar sonidos'}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500" />
            )}
          </button>

          {/* Fullscreen toggle on larger screens */}
          <button
            onClick={toggleFullscreen}
            className="hidden sm:flex p-2 rounded-lg bg-emerald-950/40 hover:bg-emerald-900/50 text-slate-300 hover:text-white border border-emerald-900/30 transition cursor-pointer"
            title="Pantalla completa"
          >
            <Maximize2 className="w-4 h-4 text-slate-400" />
          </button>

          {/* User Role & PIN / Quick Lock button */}
          {userRole === 'ADMIN' ? (
            <button
              onClick={() => {
                sound.playWarning();
                if (onLockToEmployee) onLockToEmployee();
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-black bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 transition active:scale-95 cursor-pointer shadow-sm"
              title="Bloquear de inmediato a modo Empleado"
            >
              <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="hidden sm:inline">Bloquear Admin</span>
              <span className="sm:hidden font-bold">Bloquear</span>
            </button>
          ) : (
            <button
              onClick={() => {
                sound.playClick();
                onOpenPinModal();
              }}
              className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-950/60 hover:bg-emerald-900/50 text-slate-300 border border-emerald-800/40 transition active:scale-95 cursor-pointer"
              title="Acceso Dueño / Administrador (Requiere PIN)"
            >
              <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="hidden sm:inline">Empleado</span>
              <Lock className="w-3 h-3 text-amber-400 shrink-0" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
