import React from 'react';
import { 
  Layers, 
  ReceiptText, 
  Coffee, 
  Vault, 
  Settings,
  Lock
} from 'lucide-react';
import { UserRole } from '../types';
import { sound } from '../utils/audio';

export type TabType = 'mesas' | 'ventas' | 'productos' | 'caja' | 'admin';

interface BottomNavProps {
  activeTab: TabType;
  onChangeTab: (tab: TabType) => void;
  activeTablesCount: number;
  cashShiftStatus: 'OPEN' | 'CLOSED';
  userRole?: UserRole;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onChangeTab,
  activeTablesCount,
  cashShiftStatus,
  userRole = 'EMPLOYEE'
}) => {
  const tabs = [
    {
      id: 'mesas' as TabType,
      label: 'Mesas',
      icon: Layers,
      badge: activeTablesCount > 0 ? activeTablesCount : null,
      badgeColor: 'bg-rose-500'
    },
    {
      id: 'ventas' as TabType,
      label: 'Ventas',
      icon: ReceiptText,
      badge: null
    },
    {
      id: 'productos' as TabType,
      label: 'Productos',
      icon: Coffee,
      badge: null
    },
    {
      id: 'caja' as TabType,
      label: 'Caja',
      icon: Vault,
      badge: cashShiftStatus === 'OPEN' ? 'ABIERTA' : 'CERRADA',
      badgeColor: cashShiftStatus === 'OPEN' ? 'bg-emerald-600' : 'bg-slate-600'
    },
    {
      id: 'admin' as TabType,
      label: userRole === 'ADMIN' ? 'Admin' : 'Admin 🔒',
      icon: userRole === 'ADMIN' ? Settings : Lock,
      badge: userRole === 'ADMIN' ? 'DUEÑO' : null,
      badgeColor: 'bg-amber-500 text-slate-950 font-black'
    }
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#08120c]/98 backdrop-blur-lg border-t border-emerald-950 pb-[env(safe-area-inset-bottom,0px)] shadow-2xl">
      <div className="max-w-md mx-auto grid grid-cols-5 h-16">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => {
                sound.playClick();
                onChangeTab(tab.id);
              }}
              className={`relative flex flex-col items-center justify-center gap-1 transition-all select-none active:scale-95 cursor-pointer ${
                isActive
                  ? 'text-amber-400 font-bold'
                  : 'text-slate-400 hover:text-slate-200 font-medium'
              }`}
            >
              {/* Active pill background indicator */}
              {isActive && (
                <div className="absolute top-1 w-10 h-1 bg-amber-400 rounded-full shadow-sm shadow-amber-400/50" />
              )}

              <div className="relative">
                <Icon
                  className={`w-5 h-5 transition-transform ${
                    isActive ? 'scale-110 text-amber-400' : 'text-slate-400'
                  }`}
                />
                
                {/* Numeric or status badge */}
                {tab.badge !== null && (
                  <span
                    className={`absolute -top-1.5 -right-2.5 px-1 min-w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black text-white ${
                      tab.badgeColor || 'bg-emerald-600'
                    } shadow-md`}
                  >
                    {tab.badge}
                  </span>
                )}
              </div>

              <span className="text-[10px] tracking-tight">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
