const STEPS = [
  ["Nivel 1", "Elige tu producto", "Filtra por categoría o tamaño, abre la ficha y revisa el stock real."],
  ["Nivel 2", "Confirma por WhatsApp", "Envíanos tu pedido con nombre completo y ciudad de destino."],
  ["Nivel 3", "Coordina el pago", "Pago Móvil, Zelle, Binance, efectivo o transferencia."],
  ["Nivel 4", "¡Logro desbloqueado!", "Te enviamos la guía o coordinamos el delivery en Maracaibo."],
];

export default function HomeQuest({ whatsappUrl }) {
  return (
    <section className="arc-section">
      <div className="arc-container">
        <div className="arc-section-head arc-section-head--center">
          <div className="arc-eyebrow">▶ Registro de misiones</div>
          <h2 className="arc-title">Cómo comprar</h2>
        </div>
        <div className="arc-quest">
          {STEPS.map(([level, title, text]) => (
            <div className="arc-level" key={level}>
              <span className="arc-level__badge">{level}</span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </div>
          ))}
        </div>
        <div style={{ textAlign: "center", marginTop: 24 }}>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="arc-btn arc-btn--whatsapp"
          >
            ¿Continuar? ▶ WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
