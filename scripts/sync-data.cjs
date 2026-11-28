const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const productsFile = path.join(rootDir, 'data', 'products.json');
const settingsFile = path.join(rootDir, 'data', 'settings.json');
const initialDataFile = path.join(rootDir, 'src', 'data', 'initialData.ts');

try {
  if (fs.existsSync(productsFile) && fs.existsSync(settingsFile)) {
    const products = JSON.parse(fs.readFileSync(productsFile, 'utf-8'));
    const settings = JSON.parse(fs.readFileSync(settingsFile, 'utf-8'));

    // Asegurar que logoUrl no se pierda
    if (!settings.logoUrl) {
      settings.logoUrl = '/logo.png';
    }

    const versionStr = `v2.4-${products.length}-${Date.now().toString(36)}`;

    const content = `import { Product, StoreSettings, Order } from '../types';

export const INITIAL_SETTINGS: StoreSettings = ${JSON.stringify(settings, null, 2)};

export const INITIAL_PRODUCTS: Product[] = ${JSON.stringify(products, null, 2)};

export const INITIAL_ORDERS: Order[] = [
  {
    id: 'ord-1028',
    orderNumber: 'SOL-1028',
    createdAt: new Date().toISOString(),
    clientName: 'Cliente Web',
    clientPhone: '59170012345',
    source: 'WhatsApp',
    status: 'Solicitud Recibida',
    items: [
      {
        productId: 'prod-s842',
        code: 'S-842',
        name: 'Nombre + Cargo',
        size: '55 × 30 mm',
        price: 90,
        inkColor: 'Azul',
        customText: 'Dr. Roberto Mendoza - Médico Cirujano',
        image: '/stamps/s842_large.png',
      },
    ],
    totalBs: 90,
    notes: 'Consulta sobre modelo y recarga de tinta.',
  },
];

// Versión del catálogo para forzar actualización en celulares de clientes
export const CATALOG_BUILD_VERSION = '${versionStr}';
`;

    fs.writeFileSync(initialDataFile, content, 'utf-8');
    console.log('[SYNC] src/data/initialData.ts sincronizado con data/products.json (' + products.length + ' modelos).');
  }
} catch (err) {
  console.warn('[SYNC] No se pudo sincronizar automáticamente data/products.json:', err.message);
}
