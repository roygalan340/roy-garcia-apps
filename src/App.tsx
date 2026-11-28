import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { BottomNav, TabType } from './components/BottomNav';
import { TableGrid } from './components/tables/TableGrid';
import { StartGameModal } from './components/tables/StartGameModal';
import { AddProductModal } from './components/tables/AddProductModal';
import { CheckoutModal } from './components/tables/CheckoutModal';
import { TableEditModal } from './components/tables/TableEditModal';
import { ReservationModal } from './components/tables/ReservationModal';
import { SalesView } from './components/sales/SalesView';
import { ReceiptModal } from './components/sales/ReceiptModal';
import { CashView } from './components/cash/CashView';
import { ProductsView } from './components/products/ProductsView';
import { AdminView } from './components/admin/AdminView';
import { AdminLockView } from './components/admin/AdminLockView';
import { ClientLicenseGateModal } from './components/license/ClientLicenseGateModal';
import { PinModal } from './components/common/PinModal';
import { TestGuideModal } from './components/common/TestGuideModal';
import { syncLicenseStatus } from './services/licenseServiceV2';
import type { LicenseInfo } from './services/licenseCore';

import { 
  CashShift, 
  PaymentMethod, 
  PricingConfig, 
  Product, 
  SaleRecord, 
  SalonSettings, 
  Table, 
  TableReservation, 
  TableSession, 
  UserRole 
} from './types';
import { storageService } from './services/storage';
import { sound } from './utils/audio';

export default function App() {
  // Global State
  const [tables, setTables] = useState<Table[]>(() => storageService.getTables());
  const [products, setProducts] = useState<Product[]>(() => storageService.getProducts());
  const [sales, setSales] = useState<SaleRecord[]>(() => storageService.getSales());
  const [cashShift, setCashShift] = useState<CashShift>(() => storageService.getCashShift());
  const [pricingConfig, setPricingConfig] = useState<PricingConfig>(() => storageService.getPricing());
  const [settings, setSettings] = useState<SalonSettings>(() => storageService.getSettings());
  const [userRole, setUserRole] = useState<UserRole>('EMPLOYEE');

  // Navigation
  const [activeTab, setActiveTab] = useState<TabType>('mesas');

  // Auto-lock when leaving Admin tab so it never remains exposed
  const handleTabChange = (newTab: TabType) => {
    if (activeTab === 'admin' && newTab !== 'admin' && userRole === 'ADMIN') {
      setUserRole('EMPLOYEE');
    }
    setActiveTab(newTab);
  };

  // Master Clock tick for real-time timers
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Update sound preference
  useEffect(() => {
    sound.setPreferences(settings.soundEnabled, settings.vibrationEnabled);
  }, [settings.soundEnabled, settings.vibrationEnabled]);

  // Modal States
  const [startGameTable, setStartGameTable] = useState<Table | null>(null);
  const [addProductTable, setAddProductTable] = useState<Table | null>(null);
  const [checkoutTable, setCheckoutTable] = useState<Table | null>(null);
  const [editTableState, setEditTableState] = useState<{ table: Table | null; isNew: boolean } | null>(null);
  const [reservationTable, setReservationTable] = useState<Table | null>(null);
  const [activeReceiptSale, setActiveReceiptSale] = useState<SaleRecord | null>(null);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showTestGuideModal, setShowTestGuideModal] = useState(false);
  const [showLicenseModal, setShowLicenseModal] = useState(false);
  const [licenseInfo, setLicenseInfo] = useState<LicenseInfo | null>(null);

  const refreshLicenseInfo = async () => {
    const current = await syncLicenseStatus();
    setLicenseInfo(current);
    return current;
  };

  useEffect(() => {
    let active = true;
    syncLicenseStatus().then((current) => {
      if (active) setLicenseInfo(current);
    }).catch((error: unknown) => {
      if (!active) return;
      const message = error instanceof Error ? error.message : 'No se pudo validar el estado de licencia.';
      setLicenseInfo({
        deviceId: '',
        isActivated: false,
        licenseToken: null,
        licenseType: null,
        activatedAt: null,
        expiresAt: null,
        isTrialActive: false,
        trialStartedAt: null,
        trialExpiresAt: null,
        trialDaysRemaining: 0,
        clockRollbackDetected: false,
        validationError: message,
      });
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!licenseInfo) {
      return;
    }

    const expiry = licenseInfo.isTrialActive
      ? licenseInfo.trialExpiresAt
      : licenseInfo.expiresAt;
    const remainingMs = expiry === null ? Number.POSITIVE_INFINITY : Math.max(0, expiry - Date.now());
    const refresh = () => {
      refreshLicenseInfo().catch((error: unknown) => {
        const message = error instanceof Error ? error.message : 'No se pudo validar el estado de licencia.';
        setLicenseInfo((current) => current ? {
          ...current,
          isActivated: false,
          isTrialActive: false,
          validationError: message,
        } : current);
      });
    };
    const timer = window.setTimeout(
      refresh,
      Math.min(remainingMs, 5 * 60 * 1000)
    );
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        refresh();
      }
    };

    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [licenseInfo]);

  const handleStartGame = (
    table: Table,
    clientName: string,
    customHourlyRate: number,
    notes: string
  ) => {
    const newSession: TableSession = {
      id: `sess-${Date.now()}`,
      tableId: table.id,
      tableNumber: table.number,
      tableName: table.name,
      clientName: clientName || undefined,
      startTime: Date.now(),
      pausedAt: null,
      accumulatedPauseMs: 0,
      hourlyRateApplied: customHourlyRate,
      billingModeApplied: pricingConfig.billingMode,
      minChargeMinutesApplied: pricingConfig.minChargeMinutes,
      orders: [],
      notes: notes || undefined,
    };

    const updatedTables = tables.map((t) =>
      t.id === table.id
        ? {
            ...t,
            status: 'PLAYING' as const,
            currentSession: newSession,
            reservation: null, // Clear reservation once started
          }
        : t
    );

    setTables(updatedTables);
    storageService.saveTables(updatedTables);
  };

  const handlePauseGame = (table: Table) => {
    if (!table.currentSession || table.status !== 'PLAYING') return;

    const updatedSession: TableSession = {
      ...table.currentSession,
      pausedAt: Date.now(),
    };

    const updatedTables = tables.map((t) =>
      t.id === table.id
        ? {
            ...t,
            status: 'PAUSED' as const,
            currentSession: updatedSession,
          }
        : t
    );

    setTables(updatedTables);
    storageService.saveTables(updatedTables);
  };

  const handleResumeGame = (table: Table) => {
    if (!table.currentSession || table.status !== 'PAUSED' || !table.currentSession.pausedAt)
      return;

    const pauseDuration = Date.now() - table.currentSession.pausedAt;
    const updatedSession: TableSession = {
      ...table.currentSession,
      pausedAt: null,
      accumulatedPauseMs: table.currentSession.accumulatedPauseMs + pauseDuration,
    };

    const updatedTables = tables.map((t) =>
      t.id === table.id
        ? {
            ...t,
            status: 'PLAYING' as const,
            currentSession: updatedSession,
          }
        : t
    );

    setTables(updatedTables);
    storageService.saveTables(updatedTables);
  };

  const handleAddProductsToTable = (
    table: Table,
    selectedItems: Array<{ product: Product; quantity: number }>
  ) => {
    if (!table.currentSession) return;

    const newOrders = selectedItems.map((item) => ({
      id: `ord-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      productId: item.product.id,
      name: item.product.name,
      quantity: item.quantity,
      unitPrice: item.product.price,
      subtotal: item.product.price * item.quantity,
      addedAt: Date.now(),
    }));

    const updatedSession: TableSession = {
      ...table.currentSession,
      orders: [...table.currentSession.orders, ...newOrders],
    };

    const updatedTables = tables.map((t) =>
      t.id === table.id ? { ...t, currentSession: updatedSession } : t
    );

    // Deduct stock from products catalog
    const updatedProducts = products.map((prod) => {
      const match = selectedItems.find((i) => i.product.id === prod.id);
      if (match) {
        return { ...prod, stock: Math.max(0, prod.stock - match.quantity) };
      }
      return prod;
    });

    setTables(updatedTables);
    setProducts(updatedProducts);
    storageService.saveTables(updatedTables);
    storageService.saveProducts(updatedProducts);
  };

  const handleConfirmCheckout = (payload: {
    table: Table;
    playTimeMs: number;
    tableCost: number;
    productsCost: number;
    totalAmount: number;
    paymentMethod: PaymentMethod;
    amountPaid: number;
    changeGiven: number;
    notes: string;
  }) => {
    const { table, playTimeMs, tableCost, productsCost, totalAmount, paymentMethod, amountPaid, changeGiven, notes } = payload;
    const session = table.currentSession!;

    // Generate new unique OP number
    const opNumber = `#OP-${(sales.length + 1).toString().padStart(3, '0')}`;

    const newSale: SaleRecord = {
      id: `sale-${Date.now()}`,
      opNumber,
      timestamp: Date.now(),
      tableNumber: table.number,
      tableName: table.name,
      clientName: session.clientName,
      startTime: session.startTime,
      endTime: Date.now(),
      playTimeMs,
      hourlyRateApplied: session.hourlyRateApplied,
      billingModeApplied: session.billingModeApplied,
      tableCost,
      productsCost,
      totalAmount,
      paymentMethod,
      amountPaid,
      changeGiven,
      products: session.orders,
      cashierName: userRole === 'ADMIN' ? 'Administrador' : 'Empleado',
      notes: notes || undefined,
    };

    // Free the table
    const updatedTables = tables.map((t) =>
      t.id === table.id
        ? {
            ...t,
            status: 'AVAILABLE' as const,
            currentSession: null,
            reservation: null,
          }
        : t
    );

    // Update sales records
    const updatedSales = [newSale, ...sales];

    // Update active cash shift
    const isCash = paymentMethod === 'EFECTIVO';
    const isQR = paymentMethod === 'QR';
    const isTransfer = paymentMethod === 'TRANSFERENCIA';

    const updatedShift: CashShift = {
      ...cashShift,
      totalCashSales: cashShift.totalCashSales + (isCash ? totalAmount : 0),
      totalQRSales: cashShift.totalQRSales + (isQR ? totalAmount : 0),
      totalTransferSales: cashShift.totalTransferSales + (isTransfer ? totalAmount : 0),
      totalOtherSales: cashShift.totalOtherSales + (!isCash && !isQR && !isTransfer ? totalAmount : 0),
      expectedCash: cashShift.expectedCash + (isCash ? totalAmount : 0),
    };

    setTables(updatedTables);
    setSales(updatedSales);
    setCashShift(updatedShift);

    storageService.saveTables(updatedTables);
    storageService.saveSales(updatedSales);
    storageService.saveCashShift(updatedShift);

    // Open receipt modal automatically
    setActiveReceiptSale(newSale);
  };

  const handleDirectSale = (payload: {
    items: Array<{ product: Product; quantity: number }>;
    totalAmount: number;
    paymentMethod: PaymentMethod;
    clientName?: string;
  }) => {
    const { items, totalAmount, paymentMethod, clientName } = payload;
    const opNumber = `#OP-${(sales.length + 1).toString().padStart(3, '0')}`;

    const orderItems = items.map((item) => ({
      id: `ord-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      productId: item.product.id,
      name: item.product.name,
      quantity: item.quantity,
      unitPrice: item.product.price,
      subtotal: item.product.price * item.quantity,
      addedAt: Date.now(),
    }));

    const newSale: SaleRecord = {
      id: `sale-${Date.now()}`,
      opNumber,
      timestamp: Date.now(),
      tableName: 'Venta Directa de Barra',
      clientName,
      tableCost: 0,
      productsCost: totalAmount,
      totalAmount,
      paymentMethod,
      amountPaid: totalAmount,
      changeGiven: 0,
      products: orderItems,
      cashierName: userRole === 'ADMIN' ? 'Administrador' : 'Empleado',
    };

    // Deduct stock
    const updatedProducts = products.map((prod) => {
      const match = items.find((i) => i.product.id === prod.id);
      if (match) {
        return { ...prod, stock: Math.max(0, prod.stock - match.quantity) };
      }
      return prod;
    });

    const isCash = paymentMethod === 'EFECTIVO';
    const isQR = paymentMethod === 'QR';

    const updatedShift: CashShift = {
      ...cashShift,
      totalCashSales: cashShift.totalCashSales + (isCash ? totalAmount : 0),
      totalQRSales: cashShift.totalQRSales + (isQR ? totalAmount : 0),
      expectedCash: cashShift.expectedCash + (isCash ? totalAmount : 0),
    };

    const updatedSales = [newSale, ...sales];

    setProducts(updatedProducts);
    setSales(updatedSales);
    setCashShift(updatedShift);

    storageService.saveProducts(updatedProducts);
    storageService.saveSales(updatedSales);
    storageService.saveCashShift(updatedShift);

    setActiveReceiptSale(newSale);
  };

  // Table Reservation
  const handleConfirmReservation = (table: Table, reservation: TableReservation) => {
    const updatedTables = tables.map((t) =>
      t.id === table.id
        ? {
            ...t,
            status: 'RESERVED' as const,
            reservation,
          }
        : t
    );
    setTables(updatedTables);
    storageService.saveTables(updatedTables);
  };

  const handleCancelReservation = (table: Table) => {
    const updatedTables = tables.map((t) =>
      t.id === table.id
        ? {
            ...t,
            status: 'AVAILABLE' as const,
            reservation: null,
          }
        : t
    );
    setTables(updatedTables);
    storageService.saveTables(updatedTables);
  };

  // Table add/edit/delete
  const handleSaveTable = (updated: Partial<Table> & { id: string }) => {
    const existing = tables.find((t) => t.id === updated.id);
    let newTables: Table[];
    if (existing) {
      newTables = tables.map((t) => (t.id === updated.id ? { ...t, ...updated } : t));
    } else {
      const newTable: Table = {
        id: updated.id,
        number: updated.number || tables.length + 1,
        name: updated.name || `Mesa ${tables.length + 1}`,
        type: updated.type || 'pool',
        hourlyRate: updated.hourlyRate ?? null,
        status: 'AVAILABLE',
        currentSession: null,
        reservation: null,
        isActive: true,
      };
      newTables = [...tables, newTable];
    }

    setTables(newTables);
    storageService.saveTables(newTables);
  };

  const handleDeleteTable = (tableId: string) => {
    const newTables = tables.filter((t) => t.id !== tableId);
    setTables(newTables);
    storageService.saveTables(newTables);
  };

  // Cash Shift Handlers
  const handleOpenShift = (initialBalance: number, notes: string) => {
    const newShift: CashShift = {
      id: `shift-${Date.now()}`,
      status: 'OPEN',
      openedAt: Date.now(),
      initialBalance,
      totalCashSales: 0,
      totalQRSales: 0,
      totalTransferSales: 0,
      totalOtherSales: 0,
      totalIncomes: 0,
      totalExpenses: 0,
      expectedCash: initialBalance,
      openedBy: userRole === 'ADMIN' ? 'Administrador' : 'Empleado',
      notes: notes || undefined,
      movements: [],
    };
    setCashShift(newShift);
    storageService.saveCashShift(newShift);
  };

  const handleCloseShift = (countedCash: number, notes: string) => {
    const difference = countedCash - cashShift.expectedCash;
    const closedShift: CashShift = {
      ...cashShift,
      status: 'CLOSED',
      closedAt: Date.now(),
      actualCashCounted: countedCash,
      difference,
      closedBy: userRole === 'ADMIN' ? 'Administrador' : 'Empleado',
      notes: notes || undefined,
    };
    setCashShift(closedShift);
    storageService.saveCashShift(closedShift);
  };

  const handleAddCashMovement = (
    type: 'INCOME' | 'EXPENSE',
    amount: number,
    reason: string
  ) => {
    const newMovement = {
      id: `mov-${Date.now()}`,
      timestamp: Date.now(),
      type,
      amount,
      reason,
      registeredBy: userRole === 'ADMIN' ? 'Administrador' : 'Empleado',
    };

    const isIncome = type === 'INCOME';
    const updatedShift: CashShift = {
      ...cashShift,
      totalIncomes: cashShift.totalIncomes + (isIncome ? amount : 0),
      totalExpenses: cashShift.totalExpenses + (!isIncome ? amount : 0),
      expectedCash: cashShift.expectedCash + (isIncome ? amount : -amount),
      movements: [newMovement, ...cashShift.movements],
    };

    setCashShift(updatedShift);
    storageService.saveCashShift(updatedShift);
  };

  // Products
  const handleSaveProduct = (prod: Product) => {
    const existing = products.find((p) => p.id === prod.id);
    let newProds: Product[];
    if (existing) {
      newProds = products.map((p) => (p.id === prod.id ? prod : p));
    } else {
      newProds = [...products, prod];
    }
    setProducts(newProds);
    storageService.saveProducts(newProds);
  };

  const handleDeleteProduct = (productId: string) => {
    const newProds = products.filter((p) => p.id !== productId);
    setProducts(newProds);
    storageService.saveProducts(newProds);
  };

  // Sales
  const handleDeleteSale = (saleId: string) => {
    const newSales = sales.filter((s) => s.id !== saleId);
    setSales(newSales);
    storageService.saveSales(newSales);
  };

  // Settings & Pricing
  const handleSaveSettings = (newSettings: SalonSettings) => {
    setSettings(newSettings);
    storageService.saveSettings(newSettings);
  };

  const handleSavePricing = (newPricing: PricingConfig, applyToAllTables: boolean = true) => {
    setPricingConfig(newPricing);
    storageService.savePricing(newPricing);

    if (applyToAllTables) {
      // Reestablece de inmediato el precio de todas las mesas para que usen la tarifa general configurada
      const updatedTables = tables.map((t) => ({
        ...t,
        hourlyRate: null, // null indica que toma la tarifa general automáticamente
      }));
      setTables(updatedTables);
      storageService.saveTables(updatedTables);
    }
  };

  // Backup & Restore
  const handleExportBackup = () => {
    const jsonStr = storageService.exportFullBackup();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `billar_control_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleImportBackup = (jsonStr: string) => {
    const success = storageService.importFullBackup(jsonStr);
    if (success) {
      setTables(storageService.getTables());
      setProducts(storageService.getProducts());
      setSales(storageService.getSales());
      setCashShift(storageService.getCashShift());
      setPricingConfig(storageService.getPricing());
      setSettings(storageService.getSettings());
    }
    return success;
  };

  const handleResetFactoryData = () => {
    storageService.resetToDefaultData();
    setTables(storageService.getTables());
    setProducts(storageService.getProducts());
    setSales(storageService.getSales());
    setCashShift(storageService.getCashShift());
    setPricingConfig(storageService.getPricing());
    setSettings(storageService.getSettings());
  };

  // Count active tables for badges
  const activeTablesCount = tables.filter(
    (t) => t.isActive && (t.status === 'PLAYING' || t.status === 'PAUSED')
  ).length;

  return (
    <div className="min-h-screen bg-[#070e0a] text-slate-100 flex flex-col font-sans selection:bg-amber-400 selection:text-black pb-20">
      {/* Top App Bar */}
      <Navbar
        salonName={settings.salonName}
        tables={tables}
        userRole={userRole}
        onOpenPinModal={() => setShowPinModal(true)}
        onOpenTestGuide={() => setShowTestGuideModal(true)}
        onLockToEmployee={() => setUserRole('EMPLOYEE')}
        soundEnabled={settings.soundEnabled}
        onToggleSound={() =>
          handleSaveSettings({ ...settings, soundEnabled: !settings.soundEnabled })
        }
        activeTab={activeTab}
      />

      {licenseInfo?.isTrialActive && (
        <button
          type="button"
          role="status"
          onClick={() => setShowLicenseModal(true)}
          className="mx-auto mt-2 flex w-[calc(100%-1.5rem)] max-w-7xl cursor-pointer items-center justify-center gap-3 rounded-xl border border-amber-500/30 bg-amber-950/30 px-3 py-2.5 text-center text-xs font-bold text-amber-200 sm:text-sm"
        >
          <span>
            DEMO GRATUITA: quedan {licenseInfo.trialDaysRemaining}{' '}
            {licenseInfo.trialDaysRemaining === 1 ? 'día' : 'días'} — toca para activar
          </span>
          <span className="rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-black text-slate-950 sm:text-xs">
            ACTIVAR
          </span>
        </button>
      )}

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3.5 sm:p-5">
        {activeTab === 'mesas' && (
          <TableGrid
            tables={tables}
            pricingConfig={pricingConfig}
            now={now}
            onStartGame={(t) => setStartGameTable(t)}
            onPauseGame={handlePauseGame}
            onResumeGame={handleResumeGame}
            onOpenAddProduct={(t) => setAddProductTable(t)}
            onOpenCheckout={(t) => setCheckoutTable(t)}
            onOpenReservation={(t) => setReservationTable(t)}
            onCancelReservation={handleCancelReservation}
            onEditTable={(t) => {
              if (userRole !== 'ADMIN') {
                setShowPinModal(true);
                return;
              }
              setEditTableState({ table: t, isNew: false });
            }}
            onAddNewTable={() => {
              if (userRole !== 'ADMIN') {
                setShowPinModal(true);
                return;
              }
              setEditTableState({
                table: null,
                isNew: true,
              });
            }}
          />
        )}

        {activeTab === 'ventas' && (
          <SalesView
            sales={sales}
            userRole={userRole}
            onOpenReceipt={(sale) => setActiveReceiptSale(sale)}
            onDeleteSale={handleDeleteSale}
          />
        )}

        {activeTab === 'productos' && (
          <ProductsView
            products={products}
            userRole={userRole}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
            onDirectSale={handleDirectSale}
            customQrUrl={settings.qrCodeUrl}
            salonName={settings.salonName}
          />
        )}

        {activeTab === 'caja' && (
          <CashView
            cashShift={cashShift}
            userRole={userRole}
            onOpenShift={handleOpenShift}
            onCloseShift={handleCloseShift}
            onAddMovement={handleAddCashMovement}
          />
        )}

        {activeTab === 'admin' && (
          userRole === 'ADMIN' ? (
            <AdminView
              settings={settings}
              pricingConfig={pricingConfig}
              tables={tables}
              sales={sales}
              onSaveSettings={handleSaveSettings}
              onSavePricing={handleSavePricing}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onResetFactoryData={handleResetFactoryData}
              onLockToEmployee={() => setUserRole('EMPLOYEE')}
            />
          ) : (
            <AdminLockView
              adminPin={settings.adminPin}
              onUnlock={() => setUserRole('ADMIN')}
              onGoToTables={() => setActiveTab('mesas')}
            />
          )
        )}
      </main>

      {/* Bottom Navigation for Android mobile experience */}
      <BottomNav
        activeTab={activeTab}
        onChangeTab={handleTabChange}
        activeTablesCount={activeTablesCount}
        cashShiftStatus={cashShift.status}
        userRole={userRole}
      />

      {/* ----------------- MODALS ----------------- */}

      {/* Start Game Modal */}
      {startGameTable && (
        <StartGameModal
          table={startGameTable}
          pricingConfig={pricingConfig}
          isOpen={Boolean(startGameTable)}
          onClose={() => setStartGameTable(null)}
          onConfirmStart={handleStartGame}
        />
      )}

      {/* Add Product To Table Modal */}
      {addProductTable && (
        <AddProductModal
          table={addProductTable}
          products={products}
          isOpen={Boolean(addProductTable)}
          onClose={() => setAddProductTable(null)}
          onAddProductsToTable={handleAddProductsToTable}
        />
      )}

      {/* Checkout and Billing Modal */}
      {checkoutTable && (
        <CheckoutModal
          table={checkoutTable}
          isOpen={Boolean(checkoutTable)}
          onClose={() => setCheckoutTable(null)}
          onConfirmCheckout={handleConfirmCheckout}
          onPreviewReceipt={(p) => {
            const previewSale: SaleRecord = {
              id: 'preview',
              opNumber: `#OP-${(sales.length + 1).toString().padStart(3, '0')}`,
              timestamp: Date.now(),
              tableNumber: p.table.number,
              tableName: p.table.name,
              clientName: p.table.currentSession?.clientName,
              startTime: p.table.currentSession?.startTime,
              endTime: Date.now(),
              playTimeMs: p.playTimeMs,
              hourlyRateApplied: p.table.currentSession?.hourlyRateApplied,
              billingModeApplied: p.table.currentSession?.billingModeApplied,
              tableCost: p.tableCost,
              productsCost: p.productsCost,
              totalAmount: p.totalAmount,
              paymentMethod: p.paymentMethod,
              amountPaid: p.amountPaid,
              changeGiven: p.changeGiven,
              products: p.table.currentSession?.orders || [],
              cashierName: userRole === 'ADMIN' ? 'Administrador' : 'Empleado',
            };
            setActiveReceiptSale(previewSale);
          }}
          customQrUrl={settings.qrCodeUrl}
          salonName={settings.salonName}
        />
      )}

      {/* Table Edit / Add Modal */}
      {editTableState && (
        <TableEditModal
          table={editTableState.table}
          isNew={editTableState.isNew}
          nextNumber={tables.length + 1}
          generalHourlyRate={pricingConfig.generalHourlyRate}
          isOpen={Boolean(editTableState)}
          onClose={() => setEditTableState(null)}
          onSaveTable={handleSaveTable}
          onDeleteTable={handleDeleteTable}
        />
      )}

      {/* Reservation Modal */}
      {reservationTable && (
        <ReservationModal
          table={reservationTable}
          isOpen={Boolean(reservationTable)}
          onClose={() => setReservationTable(null)}
          onConfirmReservation={handleConfirmReservation}
        />
      )}

      {/* Receipt / Thermal POS Ticket Modal */}
      {activeReceiptSale && (
        <ReceiptModal
          sale={activeReceiptSale}
          settings={settings}
          isOpen={Boolean(activeReceiptSale)}
          onClose={() => setActiveReceiptSale(null)}
        />
      )}

      {/* PIN Security Modal */}
      {showPinModal && (
        <PinModal
          currentRole={userRole}
          adminPin={settings.adminPin}
          isOpen={showPinModal}
          onClose={() => setShowPinModal(false)}
          onRoleChanged={(newRole) => setUserRole(newRole)}
        />
      )}

      {/* Quick User Guide Modal */}
      {showTestGuideModal && (
        <TestGuideModal
          isOpen={showTestGuideModal}
          onClose={() => setShowTestGuideModal(false)}
        />
      )}

      {licenseInfo === null && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-6 text-center text-sm font-bold text-emerald-200">
          Preparando la verificación segura de Billar Control…
        </div>
      )}

      {licenseInfo && !licenseInfo.isActivated && !licenseInfo.isTrialActive && (
        <ClientLicenseGateModal
          licenseInfo={licenseInfo}
          allowClose={false}
          onClose={() => undefined}
          onActivated={(license) => setLicenseInfo(license)}
        />
      )}

      {showLicenseModal && licenseInfo?.isTrialActive && (
        <ClientLicenseGateModal
          licenseInfo={licenseInfo}
          allowClose
          onClose={() => setShowLicenseModal(false)}
          onActivated={(license) => {
            setLicenseInfo(license);
            setShowLicenseModal(false);
          }}
        />
      )}
    </div>
  );
}
