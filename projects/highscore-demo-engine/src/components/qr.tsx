import React, { useMemo } from 'react';
import QRCode from 'qrcode';
import { APP } from './brand';

/** Deterministic, synchronous QR code (SVG) for affiliate referral links. */
export const QrCode: React.FC<{ text: string; size: number }> = ({ text, size }) => {
  const { n, path } = useMemo(() => {
    const qr = QRCode.create(text || ' ', { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    let d = '';
    for (let y = 0; y < count; y += 1) for (let x = 0; x < count; x += 1) if (qr.modules.get(x, y)) d += `M${x} ${y}h1v1h-1z`;
    return { n: count, path: d };
  }, [text]);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" style={{ display: 'block' }}>
      <rect width={n} height={n} fill="#fff" />
      <path d={path} fill={APP.outline} />
    </svg>
  );
};
