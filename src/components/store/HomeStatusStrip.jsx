import PixelIcon from "../ui/PixelIcon";

const ITEMS = [
  ["truck", "Envíos nacionales", "MRW, Tealca, Zoom y Domesa"],
  ["pokeball", "Pago coordinado", "Pago Móvil, Zelle y Binance"],
  ["star", "3D / AR", "Inspecciona antes de elegir"],
  ["heart", "Atención directa", "WhatsApp e Instagram"],
];

export default function HomeStatusStrip() {
  return (
    <section className="arc-section arc-section--tight">
      <div className="arc-container">
        <div className="arc-status-strip">
          {ITEMS.map(([icon, title, text]) => (
            <div className="arc-status" key={title}>
              <span className="arc-status__icon">
                <PixelIcon name={icon} size={22} />
              </span>
              <span>
                <span className="arc-status__title">{title}</span>
                <span className="arc-status__text">{text}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
