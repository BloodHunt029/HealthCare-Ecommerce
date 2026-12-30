import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { imageUrl } from '../../catalog';

/** A product photo, or a clean placeholder when there is none (or it can't be loaded). */
export default function ProductPhoto({ src, size, width = size * 2, eager = false }) {
  const [broken, setBroken] = useState(null);
  if (!src || broken === src) {
    return <span className="no-photo" style={{ width: size }}><ImageOff size={Math.min(28, size / 2)} aria-hidden="true" />{size >= 120 && <span>Photo coming soon</span>}</span>;
  }
  return <img src={imageUrl(src, width)} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" width={size} height={size} onError={() => setBroken(src)} />;
}
