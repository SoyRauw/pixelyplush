import { AlertTriangle, X } from "lucide-react";

export default function AdminConfirm({
  open,
  title = "¿Confirmar acción?",
  message,
  confirmText = "Confirmar",
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;
  return (
    <div className="adm-modal-overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="adm-modal">
        <div className="adm-modal__head">
          <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <AlertTriangle size={17} color={danger ? "#be123c" : "#7c4fd1"} />
            {title}
          </h3>
          <button type="button" className="adm-icon-btn" onClick={onCancel} aria-label="Cerrar">
            <X size={15} />
          </button>
        </div>
        <div className="adm-modal__body">
          <p style={{ fontSize: 13, color: "var(--adm-muted)" }}>{message}</p>
        </div>
        <div className="adm-modal__foot">
          <button type="button" className="adm-btn adm-btn--ghost" onClick={onCancel} disabled={loading}>
            Cancelar
          </button>
          <button
            type="button"
            className={`adm-btn${danger ? " adm-btn--danger" : ""}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? "Procesando..." : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
