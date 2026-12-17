import { Link } from "react-router-dom";
import { useSettings } from "../context/SettingsContext";
import Seo from "../components/Seo";

const CONTENT = {
  privacy: {
    title: "Política de privacidad",
    description: "Cómo tratamos tus datos en Pixel & Plush.",
    path: "/privacidad",
    blocks: [
      {
        title: "Qué datos recogemos",
        text: "Para gestionar un pedido recogemos nombre, teléfono de WhatsApp, correo (opcional), dirección o ciudad de entrega y cédula (opcional, solo si la necesitas para tu factura). No guardamos datos de tarjetas ni contraseñas de pago.",
      },
      {
        title: "Para qué los usamos",
        text: "Usamos tus datos para preparar, coordinar y entregar tu pedido, responder tus mensajes y avisarte sobre reposiciones o nuevas colecciones si aceptas recibir novedades.",
      },
      {
        title: "Quién puede verlos",
        text: "Solo el equipo de Pixel & Plush que gestiona pedidos. No vendemos ni compartimos tus datos con terceros ajenos a la operación del pedido.",
      },
      {
        title: "Medición y cookies",
        text: "Usamos Google Analytics 4 para entender qué productos y páginas resultan más útiles y mejorar la tienda. Google Analytics utiliza cookies e identificadores de navegación; no le enviamos tu nombre, teléfono ni dirección. Puedes bloquear las cookies desde la configuración de tu navegador.",
      },
      {
        title: "Conservación y derechos",
        text: "Conservamos los datos del pedido el tiempo necesario para gestionarlo y atender reclamos. Puedes pedir acceso, corrección o eliminación escribiéndonos por WhatsApp o Instagram.",
      },
      {
        title: "Contacto",
        text: "Pixel & Plush, Maracaibo, Venezuela. WhatsApp e Instagram son nuestros canales oficiales de atención.",
      },
    ],
  },
  terms: {
    title: "Términos de compra",
    description: "Condiciones de compra, disponibilidad, pagos y envíos.",
    path: "/terminos",
    blocks: [
      {
        title: "Precios y disponibilidad",
        text: "Los precios se muestran como referencia (REF) en dólares y pueden cambiar sin previo aviso. El pago se coordina en dólares o en bolívares a la tasa euro del día. El stock es real; si un ítem se agota antes de confirmar el pedido, te avisamos y ofrecemos alternativas.",
      },
      {
        title: "Pedidos",
        text: "Al finalizar un pedido se reserva el stock y se genera un código. La compra queda pendiente de confirmación por WhatsApp. Si no se confirma el pago en un plazo razonable, el pedido puede cancelarse y el stock volver a la tienda.",
      },
      {
        title: "Pagos",
        text: "Coordinamos Pago Móvil, Zelle, Binance, efectivo o transferencia. Los datos de pago se comparten por WhatsApp al confirmar el pedido. No solicitamos claves ni códigos de seguridad.",
      },
      {
        title: "Envíos",
        text: "Los envíos nacionales se realizan por la agencia que elijas; el costo lo cancela el destinatario al retirar. El delivery en Maracaibo tiene un costo adicional según la zona. Los tiempos dependen de la agencia.",
      },
      {
        title: "Productos",
        text: "Las fotos son de referencia del producto real. Los productos son artículos de colección y regalo; no son juguetes recomendados para niños pequeños sin supervisión. No afirmamos que sean productos oficiales ni licenciados salvo que se indique expresamente.",
      },
    ],
  },
  returns: {
    title: "Cambios y devoluciones",
    description: "Cómo solicitar un cambio o devolución.",
    path: "/devoluciones",
    blocks: [
      {
        title: "Plazo",
        text: "Escríbenos dentro de las primeras 48 horas después de recibir tu pedido si hay un problema con el producto.",
      },
      {
        title: "Condiciones",
        text: "El producto debe estar sin uso, limpio y conservar su empaque. Los productos personalizados o con señales de uso no aplican para cambio.",
      },
      {
        title: "Cómo solicitarlo",
        text: "Envíanos tu código de pedido, una foto del producto y el motivo por WhatsApp. Revisamos el caso y te indicamos los siguientes pasos.",
      },
      {
        title: "Envío de retorno",
        text: "Si el cambio se debe a un error nuestro, cubrimos el retorno. Si es por preferencia, el costo de envío corre por cuenta del cliente.",
      },
      {
        title: "Reembolsos",
        text: "Cuando aplique, coordinamos el reembolso por el mismo método de pago o como crédito para una próxima compra, según acordemos.",
      },
    ],
  },
};

export default function LegalPage({ type }) {
  const { settings } = useSettings();
  const content = CONTENT[type] || CONTENT.privacy;

  return (
    <div className="arc-app">
      <Seo
        title={`${content.title} | Pixel & Plush`}
        description={content.description}
        path={content.path}
      />

      <main className="arc-main">
        <div className="arc-container arc-page">
          <div className="arc-page-head">
            <div className="arc-eyebrow">▶ Información</div>
            <h1 className="arc-title arc-title--lg">{content.title}</h1>
            <p className="arc-subtitle" style={{ marginLeft: "auto", marginRight: "auto" }}>
              {content.description}
            </p>
          </div>

          <div className="arc-prose">
            {content.blocks.map((block) => (
              <section key={block.title}>
                <h2>{block.title}</h2>
                <p>{block.text}</p>
              </section>
            ))}
            <p className="arc-muted" style={{ marginTop: 24 }}>
              Última actualización: diciembre 2026 · {settings.store_name || "Pixel & Plush"},{" "}
              {settings.address || "Maracaibo, Venezuela"}.
            </p>
            <div className="arc-btn-row" style={{ marginTop: 24 }}>
              <Link to="/contacto" className="arc-btn arc-btn--ghost">
                Contacto
              </Link>
              <Link to="/faq" className="arc-btn arc-btn--ghost">
                Preguntas frecuentes
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
