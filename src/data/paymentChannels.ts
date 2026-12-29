export type PaymentChannelGroup = 'bank' | 'ewallet_qris' | 'card_retail';

export interface PaymentChannelMeta {
  id: string;
  name: string;
  group: PaymentChannelGroup;
  brandColor: string;
  accentColor?: string;
  logoSrc: string;
}

export const PAYMENT_CHANNELS: PaymentChannelMeta[] = [
  { id: 'qris', name: 'QRIS', group: 'ewallet_qris', brandColor: '#111827', logoSrc: '/assets/payment-logos/qris.svg?v=2' },
  { id: 'mastercard', name: 'Mastercard', group: 'card_retail', brandColor: '#EB001B', accentColor: '#F79E1B', logoSrc: '/assets/payment-logos/mastercard.svg?v=2' },
  { id: 'visa', name: 'VISA', group: 'card_retail', brandColor: '#1A1F71', logoSrc: '/assets/payment-logos/visa.svg?v=2' },
  { id: 'bca', name: 'BCA', group: 'bank', brandColor: '#005FAF', logoSrc: '/assets/payment-logos/bca.svg?v=2' },
  { id: 'bni', name: 'BNI', group: 'bank', brandColor: '#006677', accentColor: '#F15A22', logoSrc: '/assets/payment-logos/bni.svg?v=2' },
  { id: 'bri', name: 'BANK BRI', group: 'bank', brandColor: '#00529C', logoSrc: '/assets/payment-logos/bri.svg?v=2' },
  { id: 'bsi', name: 'BSI', group: 'bank', brandColor: '#00A39D', accentColor: '#F4A900', logoSrc: '/assets/payment-logos/bsi.svg?v=2' },
  { id: 'cimb', name: 'CIMB NIAGA', group: 'bank', brandColor: '#780000', logoSrc: '/assets/payment-logos/cimb.svg?v=2' },
  { id: 'danamon', name: 'Danamon', group: 'bank', brandColor: '#008846', accentColor: '#F37021', logoSrc: '/assets/payment-logos/danamon.svg?v=2' },
  { id: 'mandiri', name: 'mandiri', group: 'bank', brandColor: '#003D79', accentColor: '#FFB700', logoSrc: '/assets/payment-logos/mandiri.svg?v=2' },
  { id: 'permata', name: 'PermataBank', group: 'bank', brandColor: '#008269', accentColor: '#56A631', logoSrc: '/assets/payment-logos/permata.svg?v=2' },
  { id: 'doku', name: 'DOKU', group: 'ewallet_qris', brandColor: '#E11B22', logoSrc: '/assets/payment-logos/doku.svg?v=2' },
  { id: 'ovo', name: 'OVO', group: 'ewallet_qris', brandColor: '#4C3494', logoSrc: '/assets/payment-logos/ovo.svg?v=2' },
  { id: 'shopeepay', name: 'ShopeePay', group: 'ewallet_qris', brandColor: '#EE4D2D', logoSrc: '/assets/payment-logos/shopeepay.svg?v=2' },
  { id: 'kredivo', name: 'Kredivo', group: 'card_retail', brandColor: '#0093DD', accentColor: '#F58220', logoSrc: '/assets/payment-logos/kredivo.svg?v=2' },
  { id: 'akulaku', name: 'akulaku', group: 'card_retail', brandColor: '#ED1C24', logoSrc: '/assets/payment-logos/akulaku.svg?v=2' },
  { id: 'indomaret', name: 'Indomaret', group: 'card_retail', brandColor: '#005DAA', accentColor: '#ED1C24', logoSrc: '/assets/payment-logos/indomaret.svg?v=2' },
  { id: 'alfamart', name: 'Alfamart', group: 'card_retail', brandColor: '#D71920', accentColor: '#0055A5', logoSrc: '/assets/payment-logos/alfamart.svg?v=2' },
];

export const DEFAULT_SELECTED_PAYMENT_IDS = [
  'qris',
  'bca',
  'mandiri',
  'bni',
  'bri',
  'ovo',
  'shopeepay',
  'visa',
  'mastercard',
];
