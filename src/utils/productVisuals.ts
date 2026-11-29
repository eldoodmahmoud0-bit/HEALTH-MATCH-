import { encodeEan13Modules } from './emergencyBarcode';

export interface BrandVisualMeta {
  code: string;
  accentHex: string;
  tintHex: string;
}

const BRAND_VISUALS: Record<string, BrandVisualMeta> = {
  abuauf: { code: 'AA', accentHex: '#E04F00', tintHex: '#FFF5EE' },
  imtenan: { code: 'IM', accentHex: '#2F6B3B', tintHex: '#F3F8F4' },
  juhayna: { code: 'JU', accentHex: '#1D5B8C', tintHex: '#F2F7FB' },
  lamar: { code: 'LM', accentHex: '#0F766E', tintHex: '#F0F9F8' },
  dobella: { code: 'DB', accentHex: '#B45309', tintHex: '#FFF8F0' },
  isis: { code: 'IS', accentHex: '#3F6212', tintHex: '#F5F8F0' },
  rashidi: { code: 'RM', accentHex: '#9A3412', tintHex: '#FFF5F0' },
  wadifood: { code: 'WF', accentHex: '#365314', tintHex: '#F4F7F0' },
  eva: { code: 'EV', accentHex: '#7C2D12', tintHex: '#FDF5F3' },
  shaan: { code: 'SH', accentHex: '#0369A1', tintHex: '#F2F8FC' },
  bobai: { code: 'BB', accentHex: '#C2410C', tintHex: '#FFF5F0' },
  sanabel: { code: 'SN', accentHex: '#854D0E', tintHex: '#FCF9F0' },
  schar: { code: 'DS', accentHex: '#CA8A04', tintHex: '#FEFCE8' },
  alpro: { code: 'AL', accentHex: '#0284C7', tintHex: '#F0F9FF' },
  laroche: { code: 'LR', accentHex: '#2563EB', tintHex: '#EFF6FF' },
  bioderma: { code: 'BD', accentHex: '#0D9488', tintHex: '#F0FDFA' },
};

export function getBrandVisualMeta(brandId: string, brandName: string): BrandVisualMeta {
  if (BRAND_VISUALS[brandId]) {
    return BRAND_VISUALS[brandId];
  }
  const letters = brandName
    .replace(/[^A-Za-z\u0621-\u064A]/g, '')
    .slice(0, 2)
    .toUpperCase();
  return {
    code: letters || 'HM',
    accentHex: '#E04F00',
    tintHex: '#FFF7F2',
  };
}

export function encodeProductBarcodeModules(barcode: string): string {
  const digits = barcode.replace(/\D/g, '');
  if (digits.length >= 13) {
    return encodeEan13Modules(digits.slice(0, 13));
  }
  return encodeEan13Modules(digits.padStart(13, '6'));
}
