import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, Lock, User } from "lucide-react";

export default function AdminLogin({ onLogin, initialError = "" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    const message = await onLogin(email.trim(), password);
    setLoading(false);
    if (message) setError(message);
  };

  return (
    <div className="adm-login">
      <div className="adm-login__card">
        <div className="adm-login__brand">Pixel &amp; Plush</div>
        <div className="adm-login__sub">Panel de administración</div>
        <form className="adm-form" onSubmit={handleSubmit}>
          <div className="adm-field">
            <label className="adm-label" htmlFor="adm-email">Correo</label>
            <div style={{ position: "relative" }}>
              <User
                size={15}
                style={{ position: "absolute", left: 10, top: 12, color: "#9d8ab8" }}
                aria-hidden="true"
              />
              <input
                id="adm-email"
                className="adm-input"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="admin@correo.com"
                autoComplete="username"
                required
                autoFocus
                style={{ paddingLeft: 32 }}
              />
            </div>
          </div>
          <div className="adm-field">
            <label className="adm-label" htmlFor="adm-password">Contraseña</label>
            <div style={{ position: "relative" }}>
              <Lock
                size={15}
                style={{ position: "absolute", left: 10, top: 12, color: "#9d8ab8" }}
                aria-hidden="true"
              />
              <input
                id="adm-password"
                className="adm-input"
                type={show ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                required
                style={{ paddingLeft: 32, paddingRight: 36 }}
              />
              <button
                type="button"
                onClick={() => setShow((prev) => !prev)}
                aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
                style={{
                  position: "absolute",
                  right: 8,
                  top: 8,
                  width: 28,
                  height: 28,
                  display: "grid",
                  placeItems: "center",
                  border: 0,
                  background: "transparent",
                  color: "#9d8ab8",
                }}
              >
                {show ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
          {error && <p className="adm-login__error">{error}</p>}
          <button type="submit" className="adm-btn" disabled={loading}>
            {loading ? "Ingresando..." : "▶ Iniciar sesión"}
          </button>
        </form>
        <Link to="/" className="adm-login__back">← Volver a la tienda</Link>
      </div>
    </div>
  );
}
