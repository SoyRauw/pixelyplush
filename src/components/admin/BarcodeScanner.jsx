import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

export default function BarcodeScanner({ onResult, onClose, title = "Escanear código" }) {
  const [error, setError] = useState("");
  const scannerRef = useRef(null);
  const resultRef = useRef(onResult);
  const closeRef = useRef(onClose);

  useEffect(() => {
    resultRef.current = onResult;
    closeRef.current = onClose;
  }, [onResult, onClose]);

  useEffect(() => {
    let mounted = true;

    import("html5-qrcode")
      .then(({ Html5Qrcode }) => {
        if (!mounted) return;
        const scanner = new Html5Qrcode("adm-barcode-region", { verbose: false });
        scannerRef.current = scanner;
        return scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 260, height: 160 } },
          (decodedText) => {
            resultRef.current?.(decodedText);
            closeRef.current?.();
          },
          () => {}
        );
      })
      .catch(() => {
        if (mounted) {
          setError("No se pudo abrir la cámara. Puedes escribir el código manualmente.");
        }
      });

    return () => {
      mounted = false;
      const scanner = scannerRef.current;
      if (scanner) {
        scanner
          .stop()
          .then(() => scanner.clear())
          .catch(() => {});
      }
    };
  }, []);

  return (
    <div className="adm-modal-overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="adm-modal adm-scanner">
        <div className="adm-modal__head">
          <h3><Camera size={16} /> {title}</h3>
          <button type="button" className="adm-icon-btn" onClick={onClose} aria-label="Cerrar escáner">
            <X size={15} />
          </button>
        </div>
        <div className="adm-modal__body">
          <div id="adm-barcode-region" className="adm-scanner__region" />
          {error ? (
            <p className="adm-notice adm-notice--error">{error}</p>
          ) : (
            <p className="adm-table__meta">
              Apunta la cámara al código de barras. Si no enfoca, acerca el producto o usa la búsqueda manual.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
