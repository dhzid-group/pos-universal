'use client';

import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X, CheckCircle, AlertCircle } from 'lucide-react';

interface QRScannerProps {
  onScan: (data: string) => void;
  onError?: (error: string) => void;
  onClose: () => void;
}

export default function QRScanner({ onScan, onError, onClose }: QRScannerProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [scanning, setScanning] = useState(false);
  const [cameras, setCameras] = useState<{ id: string; label: string }[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let mounted = true;

    const initScanner = async () => {
      try {
        if (!containerRef.current) return;

        scannerRef.current = new Html5Qrcode('qr-reader');

        // Get available cameras
        const devices = await Html5Qrcode.getCameras();
        if (!mounted) return;
        if (devices && devices.length > 0) {
          setCameras(devices);
          // Prefer back camera on mobile
          const backCamera = devices.find(d => 
            d.label.toLowerCase().includes('back') || 
            d.label.toLowerCase().includes('rear') ||
            d.label.toLowerCase().includes('environment')
          );
          setSelectedCamera(backCamera?.id || devices[0].id);
        } else {
          setError('No camera found on this device');
        }
      } catch (err: any) {
        if (!mounted) return;
        setError('Failed to initialize camera: ' + (err.message || 'Unknown error'));
        onError?.(err.message || 'Failed to initialize camera');
      }
    };

    initScanner();

    return () => {
      mounted = false;
      stopScanner();
      // Clear the scanner element to release camera
      const readerElement = document.getElementById('qr-reader');
      if (readerElement) {
        readerElement.innerHTML = '';
      }
    };
  }, []);

  useEffect(() => {
    if (selectedCamera && !scanning && !success) {
      startScanner();
    }
  }, [selectedCamera]);

  const startScanner = async () => {
    if (!scannerRef.current || !selectedCamera) return;

    try {
      await scannerRef.current.start(
        selectedCamera,
        {
          fps: 10,
          qrbox: 250,
        },
        (decodedText) => {
          // QR Code successfully scanned
          setSuccess(true);
          stopScanner();
          onScan(decodedText);
        },
        (errorMessage) => {
          // QR scan error (normal when no QR in view)
          // Don't show these errors to user
        }
      );
      setScanning(true);
      setError('');
    } catch (err: any) {
      setError('Failed to start camera: ' + (err.message || 'Unknown error'));
      onError?.(err.message || 'Failed to start camera');
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        if (scanning) {
          await scannerRef.current.stop();
          setScanning(false);
        }
        // Clear the scanner to release camera stream
        scannerRef.current.clear();
      } catch (err) {
        // Ignore stop errors
      }
    }
  };

  const handleCameraChange = (cameraId: string) => {
    setSelectedCamera(cameraId);
    if (scanning) {
      stopScanner().then(() => {
        setTimeout(() => startScanner(), 300);
      });
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-6 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
            <Camera className="w-5 h-5 text-blue-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900">Scan QR Code</h3>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-100 rounded-lg">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Camera Selection */}
      {cameras.length > 1 && (
        <div className="p-4 border-b border-gray-100">
          <select
            value={selectedCamera}
            onChange={(e) => handleCameraChange(e.target.value)}
            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-900"
          >
            {cameras.map((camera) => (
              <option key={camera.id} value={camera.id}>
                {camera.label || `Camera ${cameras.indexOf(camera) + 1}`}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Scanner Area */}
      <div className="p-6">
        {error ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-red-500" />
            </div>
            <p className="text-red-600 font-medium">{error}</p>
            <button
              onClick={() => {
                setError('');
                startScanner();
              }}
              className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
            >
              Try Again
            </button>
          </div>
        ) : success ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-500" />
            </div>
            <p className="text-green-600 font-medium">QR Code scanned successfully!</p>
          </div>
        ) : (
          <>
            <div
              id="qr-reader"
              ref={containerRef}
              className="w-full flex justify-center"
              style={{ borderRadius: '12px', overflow: 'hidden' }}
            />
            <div className="mt-4 text-center">
              <p className="text-sm text-gray-500">
                Point your camera at the QR code
              </p>
              <p className="text-xs text-gray-400 mt-1">
                The QR code will be scanned automatically
              </p>
            </div>
          </>
        )}
      </div>

      {/* Instructions */}
      {!error && !success && (
        <div className="px-6 pb-6">
          <div className="bg-blue-50 rounded-xl p-4">
            <h4 className="text-sm font-medium text-blue-900 mb-2">How to scan:</h4>
            <ol className="text-xs text-blue-700 space-y-1">
              <li>1. Allow camera access when prompted</li>
              <li>2. Point your camera at the QR code</li>
              <li>3. Hold steady until the code is scanned</li>
              <li>4. Check-in will be processed automatically</li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}