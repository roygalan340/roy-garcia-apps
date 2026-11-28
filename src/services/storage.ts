import { CashShift, PricingConfig, Product, SaleRecord, SalonSettings, Table } from '../types';

const STORAGE_KEYS = {
  TABLES: 'billar_control_tables_v1',
  PRODUCTS: 'billar_control_products_v1',
  SALES: 'billar_control_sales_v1',
  CASH_SHIFT: 'billar_control_cash_shift_v1',
  PRICING: 'billar_control_pricing_v1',
  SETTINGS: 'billar_control_settings_v1',
  CURRENT_USER_ROLE: 'billar_control_user_role_v1',
};

const DEFAULT_SETTINGS: SalonSettings = {
  salonName: 'BILLAR CLUB IMPERIAL',
  salonSubtitle: 'Salón de Billar & Pool Bar',
  address: 'Av. Heroínas #450, Bolivia',
  phone: '77889900',
  adminPin: '1234',
  employeePin: '0000',
  soundEnabled: true,
  vibrationEnabled: true,
  qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=PAGO_QR_BILLAR_BOLIVIA_SIMPLE'
};

const DEFAULT_PRICING: PricingConfig = {
  generalHourlyRate: 20, // 20 Bs por hora
  billingMode: 'PROPORTIONAL', // Proporcional
  minChargeMinutes: 0
};

const DEFAULT_TABLES: Table[] = [
  {
    id: 'tbl-1',
    number: 1,
    name: 'Mesa 1 - Carambola',
    type: 'carambola',
    color: 'emerald',
    hourlyRate: null, // Usa la tarifa general del salón
    status: 'AVAILABLE',
    currentSession: null,
    reservation: null,
    isActive: true
  },
  {
    id: 'tbl-2',
    number: 2,
    name: 'Mesa 2 - Pool Estándar',
    type: 'pool',
    color: 'blue',
    hourlyRate: null, // Usa la tarifa general del salón
    status: 'AVAILABLE',
    currentSession: null,
    reservation: null,
    isActive: true
  },
  {
    id: 'tbl-3',
    number: 3,
    name: 'Mesa 3 - Pool Estándar',
    type: 'pool',
    color: 'ruby',
    hourlyRate: null, // Usa la tarifa general del salón
    status: 'AVAILABLE',
    currentSession: null,
    reservation: null,
    isActive: true
  },
  {
    id: 'tbl-4',
    number: 4,
    name: 'Mesa 4 - Pool VIP',
    type: 'vip',
    color: 'amber',
    hourlyRate: null, // Usa la tarifa general del salón
    status: 'AVAILABLE',
    currentSession: null,
    reservation: null,
    isActive: true
  },
  {
    id: 'tbl-5',
    number: 5,
    name: 'Mesa 5 - Snooker / Pool',
    type: 'snooker',
    color: 'purple',
    hourlyRate: null, // Usa la tarifa general del salón
    status: 'AVAILABLE',
    currentSession: null,
    reservation: null,
    isActive: true
  }
];

const DEFAULT_PRODUCTS: Product[] = [
  { id: 'prod-1', name: 'Cerveza Paceña 620ml', category: 'Cervezas', price: 18, stock: 45, isActive: true },
  { id: 'prod-2', name: 'Cerveza Huari 620ml', category: 'Cervezas', price: 20, stock: 32, isActive: true },
  { id: 'prod-3', name: 'Cerveza Corona 355ml', category: 'Cervezas', price: 16, stock: 24, isActive: true },
  { id: 'prod-4', name: 'Coca-Cola 500ml', category: 'Bebidas', price: 7, stock: 60, isActive: true },
  { id: 'prod-5', name: 'Agua Vital sin Gas 600ml', category: 'Bebidas', price: 5, stock: 40, isActive: true },
  { id: 'prod-6', name: 'Energizante Red Bull 250ml', category: 'Bebidas', price: 15, stock: 18, isActive: true },
  { id: 'prod-7', name: 'Papas Fritas Lays 85g', category: 'Snacks', price: 10, stock: 30, isActive: true },
  { id: 'prod-8', name: 'Maní Salado Tostado', category: 'Snacks', price: 6, stock: 50, isActive: true },
  { id: 'prod-9', name: 'Chicharrón de Cuero crocante', category: 'Snacks', price: 12, stock: 25, isActive: true }
];

export const storageService = {
  // Settings
  getSettings(): SalonSettings {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return data ? { ...DEFAULT_SETTINGS, ...JSON.parse(data) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  },
  saveSettings(settings: SalonSettings): void {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  },

  // Pricing
  getPricing(): PricingConfig {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PRICING);
      return data ? { ...DEFAULT_PRICING, ...JSON.parse(data) } : DEFAULT_PRICING;
    } catch {
      return DEFAULT_PRICING;
    }
  },
  savePricing(pricing: PricingConfig): void {
    localStorage.setItem(STORAGE_KEYS.PRICING, JSON.stringify(pricing));
  },

  // Tables
  getTables(): Table[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.TABLES);
      if (!data) {
        this.saveTables(DEFAULT_TABLES);
        return DEFAULT_TABLES;
      }
      const parsed: Table[] = JSON.parse(data);
      // Migrate legacy hardcoded rates on default initial tables
      let hasLegacyDefaults = false;
      const sanitized = parsed.map((t) => {
        if ((t.id === 'tbl-1' && t.hourlyRate === 25) || (t.id === 'tbl-4' && t.hourlyRate === 30)) {
          hasLegacyDefaults = true;
          return { ...t, hourlyRate: null };
        }
        return t;
      });
      if (hasLegacyDefaults) {
        this.saveTables(sanitized);
        return sanitized;
      }
      return parsed;
    } catch {
      return DEFAULT_TABLES;
    }
  },
  saveTables(tables: Table[]): void {
    localStorage.setItem(STORAGE_KEYS.TABLES, JSON.stringify(tables));
  },

  // Products
  getProducts(): Product[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
      if (!data) {
        this.saveProducts(DEFAULT_PRODUCTS);
        return DEFAULT_PRODUCTS;
      }
      return JSON.parse(data);
    } catch {
      return DEFAULT_PRODUCTS;
    }
  },
  saveProducts(products: Product[]): void {
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
  },

  // Sales
  getSales(): SaleRecord[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SALES);
      if (!data) {
        // Seed 3 sample past sales for instant visual feedback on reports
        const now = Date.now();
        const hour = 3600000;
        const initialSales: SaleRecord[] = [
          {
            id: 'sale-101',
            opNumber: '#OP-001',
            timestamp: now - hour * 5,
            tableNumber: 1,
            tableName: 'Mesa 1 - Carambola',
            clientName: 'Juan Carlos',
            startTime: now - hour * 6.5,
            endTime: now - hour * 5,
            playTimeMs: hour * 1.5,
            hourlyRateApplied: 25,
            billingModeApplied: 'PROPORTIONAL',
            tableCost: 37.50,
            productsCost: 36.00,
            totalAmount: 73.50,
            paymentMethod: 'EFECTIVO',
            amountPaid: 100,
            changeGiven: 26.50,
            products: [
              { id: 'ord-1', productId: 'prod-1', name: 'Cerveza Paceña 620ml', quantity: 2, unitPrice: 18, subtotal: 36, addedAt: now - hour * 6 }
            ],
            cashierName: 'Administrador'
          },
          {
            id: 'sale-102',
            opNumber: '#OP-002',
            timestamp: now - hour * 3,
            tableNumber: 2,
            tableName: 'Mesa 2 - Pool Estándar',
            clientName: 'Grupo Torneo',
            startTime: now - hour * 4.2,
            endTime: now - hour * 3,
            playTimeMs: hour * 1.2,
            hourlyRateApplied: 20,
            billingModeApplied: 'PROPORTIONAL',
            tableCost: 24.00,
            productsCost: 14.00,
            totalAmount: 38.00,
            paymentMethod: 'QR',
            products: [
              { id: 'ord-2', productId: 'prod-4', name: 'Coca-Cola 500ml', quantity: 2, unitPrice: 7, subtotal: 14, addedAt: now - hour * 4 }
            ],
            cashierName: 'Administrador'
          },
          {
            id: 'sale-103',
            opNumber: '#OP-003',
            timestamp: now - hour * 1.5,
            tableNumber: 4,
            tableName: 'Mesa 4 - Pool VIP',
            clientName: 'Marco Antonio',
            startTime: now - hour * 2.5,
            endTime: now - hour * 1.5,
            playTimeMs: hour * 1.0,
            hourlyRateApplied: 30,
            billingModeApplied: 'PROPORTIONAL',
            tableCost: 30.00,
            productsCost: 20.00,
            totalAmount: 50.00,
            paymentMethod: 'EFECTIVO',
            amountPaid: 50,
            changeGiven: 0,
            products: [
              { id: 'ord-3', productId: 'prod-2', name: 'Cerveza Huari 620ml', quantity: 1, unitPrice: 20, subtotal: 20, addedAt: now - hour * 2 }
            ],
            cashierName: 'Administrador'
          }
        ];
        this.saveSales(initialSales);
        return initialSales;
      }
      return JSON.parse(data);
    } catch {
      return [];
    }
  },
  saveSales(sales: SaleRecord[]): void {
    localStorage.setItem(STORAGE_KEYS.SALES, JSON.stringify(sales));
  },
  addSale(sale: SaleRecord): void {
    const list = this.getSales();
    list.unshift(sale); // Add newest first
    this.saveSales(list);
  },

  // Cash shift (Caja)
  getCashShift(): CashShift {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CASH_SHIFT);
      if (!data) {
        // Initialize an active opened cash shift with 150 Bs starting balance
        const initialShift: CashShift = {
          id: `shift-${Date.now()}`,
          status: 'OPEN',
          openedAt: Date.now() - 3600000 * 6, // Opened 6 hours ago
          initialBalance: 150, // 150 Bs inicial
          totalCashSales: 123.50, // from seed sales 1 & 3
          totalQRSales: 38.00,    // from seed sale 2
          totalTransferSales: 0,
          totalOtherSales: 0,
          totalIncomes: 0,
          totalExpenses: 25.00,   // e.g. Hielo y servilletas
          expectedCash: 150 + 123.50 - 25.00,
          openedBy: 'Administrador',
          movements: [
            {
              id: 'mov-1',
              timestamp: Date.now() - 3600000 * 4,
              type: 'EXPENSE',
              amount: 25.00,
              reason: 'Compra de 2 bolsas de hielo y servilletas',
              registeredBy: 'Administrador'
            }
          ]
        };
        this.saveCashShift(initialShift);
        return initialShift;
      }
      return JSON.parse(data);
    } catch {
      const fallback: CashShift = {
        id: `shift-${Date.now()}`,
        status: 'OPEN',
        openedAt: Date.now(),
        initialBalance: 100,
        totalCashSales: 0,
        totalQRSales: 0,
        totalTransferSales: 0,
        totalOtherSales: 0,
        totalIncomes: 0,
        totalExpenses: 0,
        expectedCash: 100,
        openedBy: 'Administrador',
        movements: []
      };
      return fallback;
    }
  },
  saveCashShift(shift: CashShift): void {
    localStorage.setItem(STORAGE_KEYS.CASH_SHIFT, JSON.stringify(shift));
  },

  // Full Backup and Restore
  exportFullBackup(): string {
    const payload = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      settings: this.getSettings(),
      pricing: this.getPricing(),
      tables: this.getTables(),
      products: this.getProducts(),
      sales: this.getSales(),
      cashShift: this.getCashShift()
    };
    return JSON.stringify(payload, null, 2);
  },

  importFullBackup(jsonString: string): boolean {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed.tables && Array.isArray(parsed.tables)) {
        this.saveTables(parsed.tables);
      }
      if (parsed.products && Array.isArray(parsed.products)) {
        this.saveProducts(parsed.products);
      }
      if (parsed.sales && Array.isArray(parsed.sales)) {
        this.saveSales(parsed.sales);
      }
      if (parsed.pricing) {
        this.savePricing(parsed.pricing);
      }
      if (parsed.settings) {
        this.saveSettings(parsed.settings);
      }
      if (parsed.cashShift) {
        this.saveCashShift(parsed.cashShift);
      }
      return true;
    } catch (err) {
      console.error('Failed to import backup:', err);
      return false;
    }
  },

  resetToDefaultData(): void {
    localStorage.removeItem(STORAGE_KEYS.TABLES);
    localStorage.removeItem(STORAGE_KEYS.PRODUCTS);
    localStorage.removeItem(STORAGE_KEYS.SALES);
    localStorage.removeItem(STORAGE_KEYS.CASH_SHIFT);
    localStorage.removeItem(STORAGE_KEYS.PRICING);
    localStorage.removeItem(STORAGE_KEYS.SETTINGS);
  }
};
