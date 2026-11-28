import React from 'react';
import { 
  X, 
  CheckCircle2, 
  HelpCircle,
  Play,
  ShoppingBag,
  Pause,
  DollarSign,
  ShieldCheck
} from 'lucide-react';
import { sound } from '../../utils/audio';

interface TestGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TestGuideModal: React.FC<TestGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  const guideItems = [
    {
      icon: Play,
      title: '1. Iniciar una Mesa',
      desc: 'En la pestaña "Mesas", pulsa "INICIAR PARTIDA" sobre cualquier mesa libre. Puedes anotar el nombre del cliente o empezar de inmediato.',
    },
    {
      icon: ShoppingBag,
      title: '2. Agregar Bebidas o Snacks',
      desc: 'Toca "+ PRODUCTO" en la mesa activa para sumar cervezas, gaseosas o snacks. El stock se descuenta automáticamente.',
    },
    {
      icon: Pause,
      title: '3. Pausar, Continuar o Reservar',
      desc: 'Usa "PAUSAR" para detener temporalmente el cobro por tiempo sin perder la cuenta, o "RESERVAR" en mesas libres.',
    },
    {
      icon: DollarSign,
      title: '4. Cobrar y Emitir Ticket',
      desc: 'Toca "COBRAR", elige Efectivo, Pago QR o Transferencia, calcula el cambio al instante y genera el ticket para compartir o imprimir.',
    },
    {
      icon: ShieldCheck,
      title: '5. Control de Caja y Administración',
      desc: 'En "Caja" registra ingresos, egresos y cierre de turno. El panel "Admin" está protegido con el PIN del propietario para precios, informes y copias de seguridad.',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto animate-in fade-in">
      <div className="w-full max-w-lg my-auto rounded-3xl bg-[#09150e] border border-emerald-500/40 shadow-2xl p-5 sm:p-6 text-white space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white">
                Guía Rápida de Operación
              </h3>
              <p className="text-xs text-slate-400">
                Manual de uso diario para el salón de billar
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

        {/* Operational Steps */}
        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
          {guideItems.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="p-3 rounded-2xl bg-black/40 border border-white/5 space-y-1 text-xs"
              >
                <div className="font-bold text-white flex items-center gap-2">
                  <Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{item.title}</span>
                </div>
                <p className="text-[11px] text-slate-300 pl-6 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Persistence Notice */}
        <div className="p-3 rounded-2xl bg-emerald-950/30 border border-emerald-500/25 text-[11px] text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            Todos los tiempos de juego, consumos y ventas se guardan automáticamente en el dispositivo sin requerir conexión a internet.
          </span>
        </div>

        {/* Close Button */}
        <div className="pt-1">
          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition cursor-pointer"
          >
            Entendido / Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
