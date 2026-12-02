import { useState } from "react";
import { supabase } from "../../lib/supabase";
import { useSound } from "../../context/SoundContext";

export default function HomeNewsletter() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const { play } = useSound();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatus("");
    setError("");
    const { error: rpcError } = await supabase.rpc("subscribe", { p_email: email });
    if (rpcError) {
      setError("No pudimos guardar tu correo. Intenta de nuevo.");
      play("error");
      return;
    }
    setStatus("PARTIDA GUARDADA. Te avisaremos de nuevas colecciones.");
    setEmail("");
    play("success");
  };

  return (
    <section className="arc-section">
      <div className="arc-container">
        <div className="arc-newsletter">
          <div>
            <div className="arc-eyebrow">▶ High score</div>
            <h2>Ingresa tu correo de entrenador_</h2>
            <p>
              Nuevas colecciones, reposiciones y sorpresas. Sin spam; solo
              cuando haya algo que valga la pena.
            </p>
          </div>
          <form className="arc-form" onSubmit={handleSubmit}>
            <div className="arc-field">
              <label className="arc-label" htmlFor="arc-newsletter-email">
                Correo de entrenador
              </label>
              <input
                id="arc-newsletter-email"
                className="arc-input"
                type="email"
                required
                autoComplete="email"
                placeholder="TU CORREO DE ENTRENADOR_"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            {status && <p className="arc-form__success">{status}</p>}
            {error && <p className="arc-form__error">{error}</p>}
            <button type="submit" className="arc-btn">
              Guardar partida
            </button>
            <p className="arc-muted" style={{ fontSize: 12 }}>
              Al suscribirte aceptas recibir correos de Pixel &amp; Plush. Puedes
              pedir la baja cuando quieras.
            </p>
          </form>
        </div>
      </div>
    </section>
  );
}
