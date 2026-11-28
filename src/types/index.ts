export type TableStatus = 'AVAILABLE' | 'PLAYING' | 'PAUSED' | 'RESERVED';

export type TableType = 'pool' | 'carambola' | 'snooker' | 'vip';

export type BillingMode = 
  | 'PROPORTIONAL'   // Proporcional al minuto exacto
  | 'BLOCKS_15'      // Fracciones de 15 minutos redondeado arriba
  | 'BLOCKS_30'      // Fracciones de 30 minutos redondeado arriba
  | 'STARTED_HOUR'   // Hora iniciada cobra hora completa
  | 'EXACT_MINUTE';  // Minuto a minuto

export type PaymentMethod = 'EFECTIVO' | 'QR' | 'TRANSFERENCIA' | 'OTROS';

export interface OrderItem {
  id: string;
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  addedAt: number;
}

export interface TableSession {
  id: string;
  tableId: string;
  tableNumber: number;
  tableName: string;
  clientName?: string;
  startTime: number;              // Timestamp de inicio
  pausedAt: number | null;         // Timestamp del momento en que se pausó (si está pausada)
  accumulatedPauseMs: number;      // Milisegundos totales transcurridos en pausas anteriores
  hourlyRateApplied: number;       // Tarifa congelada al momento de iniciar la partida
  billingModeApplied: BillingMode; // Modalidad de cobro fijada al inicio
  minChargeMinutesApplied: number; // Mínimo fijado al inicio
  orders: OrderItem[];             // Consumos de productos
  notes?: string;
}

export interface TableReservation {
  id: string;
  clientName: string;
  phone?: string;
  time: string; // Ej: "18:30"
  notes?: string;
  createdAt: number;
}

export interface Table {
  id: string;
  number: number;
  name: string;
  type: TableType;
  color?: string; // ID del tema de color (emerald, blue, ruby, amber, etc.)
  hourlyRate: number | null; // null = usa la tarifa general del salón
  status: TableStatus;
  currentSession: TableSession | null;
  reservation: TableReservation | null;
  isActive: boolean;
}

export interface Product {
  id: string;
  name: string;
  category: 'Bebidas' | 'Cervezas' | 'Snacks' | 'Otros';
  price: number; // en Bs
  stock: number;
  isActive: boolean;
}

export interface SaleRecord {
  id: string;
  opNumber: string;               // Ej: "#OP-1042"
  timestamp: number;
  tableNumber?: number;
  tableName?: string;
  clientName?: string;
  startTime?: number;
  endTime?: number;
  playTimeMs?: number;
  hourlyRateApplied?: number;
  billingModeApplied?: BillingMode;
  tableCost: number;               // Costo mesa en Bs
  productsCost: number;            // Costo consumos en Bs
  totalAmount: number;             // Total cobrado en Bs
  paymentMethod: PaymentMethod;
  amountPaid?: number;             // Monto entregado por cliente
  changeGiven?: number;            // Cambio devuelto
  products: OrderItem[];
  cashierName: string;
  notes?: string;
}

export type MovementType = 'INCOME' | 'EXPENSE';

export interface CashMovement {
  id: string;
  timestamp: number;
  type: MovementType;
  amount: number;
  reason: string;
  registeredBy: string;
}

export interface CashShift {
  id: string;
  status: 'OPEN' | 'CLOSED';
  openedAt: number;
  closedAt?: number;
  initialBalance: number;          // Monto inicial en caja (Bs)
  totalCashSales: number;          // Cobrado en efectivo
  totalQRSales: number;            // Cobrado con QR
  totalTransferSales: number;      // Cobrado por transferencia
  totalOtherSales: number;         // Cobrado otros
  totalIncomes: number;            // Ingresos extras
  totalExpenses: number;           // Gastos/retiros de caja
  expectedCash: number;            // Saldo esperado en efectivo
  actualCashCounted?: number;      // Efectivo real contado al cierre
  difference?: number;             // Diferencia (+ sobrante, - faltante)
  openedBy: string;
  closedBy?: string;
  notes?: string;
  movements: CashMovement[];
}

export interface PricingConfig {
  generalHourlyRate: number;       // Tarifa general por hora (ej. 20 Bs)
  billingMode: BillingMode;        // Modalidad de cálculo
  minChargeMinutes: number;        // Tiempo mínimo cobrado (ej. 15 min o 0)
}

export type UserRole = 'ADMIN' | 'EMPLOYEE';

export interface SalonSettings {
  salonName: string;
  salonSubtitle: string;
  address: string;
  phone: string;
  adminPin: string;
  employeePin: string;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  qrCodeUrl?: string; // QR para cobrar pagos rápidos en Bolivia
}
