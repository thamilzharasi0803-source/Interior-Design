/**
 * ARSessionPanel.jsx
 * Modal / overlay shown on the laptop when user clicks "AR Live Camera".
 *
 * Shows:
 *   - A QR code the user scans with their phone
 *   - Instructions
 *   - A "Start AR View" button that launches ARLiveFeedView
 */

import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Smartphone, Camera, Wifi, X, ChevronRight, RefreshCw } from 'lucide-react';

const generateSessionId = () =>
  Math.random().toString(36).slice(2, 8).toUpperCase();

export const ARSessionPanel = ({ onStart, onClose }) => {
  const [sessionId] = useState(() => generateSessionId());
  const [mobileUrl, setMobileUrl] = useState('');

  useEffect(() => {
    // Build the mobile URL using whatever host the laptop browser is currently on.
    // If the user opened the designer via localhost, swap it for the network IP
    // by fetching from the backend. The backend fetch uses the same protocol to
    // avoid mixed-content blocks (backend is HTTP, so we try a workaround).
    //
    // Simplest reliable approach: Vite exposes the network IP in the page via
    // import.meta.env or we can derive it from the backend's local-ip endpoint.
    // We use a relative fetch so it always matches the current protocol/host.
    const { protocol, hostname, port } = window.location;
    const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';

    if (!isLocalhost) {
      // Already accessed via LAN IP — use it directly
      setMobileUrl(`${protocol}//${hostname}:${port}/ar-mobile?session=${sessionId}`);
      return;
    }

    // Accessed via localhost — fetch the LAN IP from backend using same-protocol URL
    // The backend also runs HTTPS if needed, but here we proxy through Vite instead:
    // Use a relative URL so it goes through the same Vite HTTPS server (no mixed content)
    fetch('/api/local-ip')
      .then((r) => r.json())
      .then((data) => {
        const ip = data.ip;
        if (ip && ip !== '127.0.0.1') {
          setMobileUrl(`${protocol}//${ip}:${port}/ar-mobile?session=${sessionId}`);
        } else {
          setMobileUrl(`${protocol}//${hostname}:${port}/ar-mobile?session=${sessionId}`);
        }
      })
      .catch(() => {
        setMobileUrl(`${protocol}//${hostname}:${port}/ar-mobile?session=${sessionId}`);
      });
  }, [sessionId]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-luxury overflow-hidden">
        {/* Header */}
        <div className="bg-charcoal px-6 pt-6 pb-5 text-ivory">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-olive-500 flex items-center justify-center">
                <Camera className="w-4 h-4 text-white" />
              </div>
              <h2 className="font-serif font-bold text-lg">AR Live Camera</h2>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-ivory/70 leading-relaxed">
            Scan this QR code with your phone to stream your camera to this laptop.
            Furniture you place here will appear as an AR overlay on your phone.
          </p>
        </div>

        {/* QR Code */}
        <div className="flex flex-col items-center px-6 pt-6 pb-4 gap-4">
          <div className="bg-white p-3 rounded-2xl border-2 border-beige-300 shadow-soft">
            {mobileUrl ? (
              <QRCodeSVG
                value={mobileUrl}
                size={180}
                level="M"
                includeMargin={false}
              />
            ) : (
              <div className="w-[180px] h-[180px] flex items-center justify-center">
                <RefreshCw className="w-6 h-6 text-charcoal-muted animate-spin" />
              </div>
            )}
          </div>

          {/* Session ID */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-beige-100 border border-beige-300">
            <Wifi className="w-3.5 h-3.5 text-olive-600" />
            <span className="text-xs font-mono font-semibold text-charcoal tracking-widest">
              {sessionId}
            </span>
          </div>

          {/* Mobile URL (small, copyable) */}
          <p className="text-[10px] text-charcoal-muted text-center break-all px-2 font-mono">
            {mobileUrl}
          </p>
        </div>

        {/* Steps */}
        <div className="px-6 pb-4 space-y-2">
          {[
            'Open your phone camera or QR scanner app',
            'Scan the code above to open the AR page',
            'Allow camera access when prompted',
            'Point your phone at the room',
          ].map((step, i) => (
            <div key={i} className="flex items-start gap-2.5">
              <span className="flex-shrink-0 w-5 h-5 rounded-full bg-olive-100 text-olive-700 text-[10px] font-bold flex items-center justify-center mt-0.5">
                {i + 1}
              </span>
              <p className="text-xs text-charcoal-muted leading-relaxed">{step}</p>
            </div>
          ))}
        </div>

        {/* Action */}
        <div className="px-6 pb-6">
          <button
            onClick={() => onStart(sessionId)}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-full bg-charcoal text-ivory text-sm font-semibold hover:bg-charcoal/80 transition-colors shadow-soft"
          >
            <Smartphone className="w-4 h-4" />
            Open AR Live View on Laptop
            <ChevronRight className="w-4 h-4" />
          </button>
          <p className="mt-2 text-center text-[10px] text-charcoal-muted">
            Click after scanning with your phone
          </p>
        </div>
      </div>
    </div>
  );
};
