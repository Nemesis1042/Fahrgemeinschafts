"use client";

import QRCode from "react-qr-code";

interface Props {
  url: string;
  eventName: string;
  inviteCode: string;
  onClose: () => void;
}

export default function QRModal({ url, eventName, inviteCode, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative glass rounded-3xl shadow-2xl border border-white/80 p-8 w-full max-w-sm text-center animate-fade-in">
        <div className="h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-500 rounded-full -mx-8 -mt-8 mb-6" />
        <h2 className="text-lg font-bold text-gray-900 mb-1">QR-Code teilen</h2>
        <p className="text-sm text-gray-400 mb-6">{eventName}</p>

        <div className="inline-flex p-4 bg-white rounded-2xl shadow-inner mb-4">
          <QRCode value={url} size={180} />
        </div>

        <p className="text-xs text-gray-400 mb-1">Code:</p>
        <p className="text-lg font-bold tracking-widest text-indigo-600 mb-6">{inviteCode}</p>

        <button
          onClick={onClose}
          className="w-full border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-semibold py-3 rounded-xl transition-colors"
        >
          Schließen
        </button>
      </div>
    </div>
  );
}
