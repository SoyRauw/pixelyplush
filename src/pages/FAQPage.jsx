import { Link } from "react-router-dom";
import { useSettings } from "../context/SettingsContext";
import { buildWhatsAppUrl } from "../lib/format";
import { buildBreadcrumbJsonLd } from "../lib/seo";
import Seo from "../components/Seo";

const QUESTIONS = [
  {
    q: "¿Cómo hago un pedido?",
    a: "Elige tus productos, agrégalos a la mochila y finaliza el pedido. Te daremos un código y podrás confirmar por WhatsApp. También puedes escribirnos directamente si prefieres.",
  },
  {
    q: "¿Cómo se calcula el envío?",
    a: "En envíos nacionales, la agencia cobra al destinatario al retirar. En Maracaibo, el delivery tiene un costo adicional según tu zona. Te confirmamos el total por WhatsApp antes de enviar.",
  },
  {
    q: "¿Qué métodos de pago aceptan?",
    a: "Pago Móvil, Zelle, Binance, efectivo y transferencia. Al confirmar el pedido coordinamos el método y los datos exactos.",
  },
  {
    q: "¿Los productos son nuevos?",
    a: "Sí. Todos los productos que publicamos son nuevos y se revisan antes de empacarse. Si ves un detalle en la ficha, escríbenos antes de comprar.",
  },
  {
    q: "¿Puedo ver el producto en 3D?",
    a: "Los ítems con el badge 3D/AR tienen un visor interactivo en su ficha. En móvil compatible también puedes probar la vista de realidad aumentada.",
  },
  {
    q: "¿Hacen cambios o devoluciones?",
    a: "Sí, si el producto está sin uso y conserva su empaque. Escríbenos dentro de las primeras 48 horas después de recibirlo. Revisa la política de devoluciones para el detalle.",
  },
  {
    q: "¿Puedo pedir un producto que no está en la tienda?",
    a: "Escríbenos por WhatsApp con el personaje, modelo o tamaño que buscas. Si podemos conseguirlo, te avisamos con precio y tiempo estimado.",
  },
];

export default function FAQPage() {
  const { settings } = useSettings();
  const whatsapp = buildWhatsAppUrl(
    settings.whatsapp,
    "¡Hola Pixel & Plush! Tengo una pregunta."
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "FAQPage",
        mainEntity: QUESTIONS.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
      buildBreadcrumbJsonLd([
        { name: "Inicio", path: "/" },
        { name: "Preguntas frecuentes", path: "/faq" },
      ]),
    ],
  };

  return (
    <div className="arc-app">
      <Seo
        title="Preguntas frecuentes | Pixel & Plush"
        description="Respuestas sobre pedidos, envíos, pagos, 3D/AR, cambios y devoluciones en Pixel & Plush."
        path="/faq"
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main className="arc-main">
        <div className="arc-container arc-page">
          <div className="arc-page-head">
            <div className="arc-eyebrow">▶ Centro de ayuda</div>
            <h1 className="arc-title arc-title--lg">Preguntas frecuentes</h1>
            <p className="arc-subtitle" style={{ marginLeft: "auto", marginRight: "auto" }}>
              Lo que suele preguntar un cliente antes de elegir.
            </p>
          </div>

          <div className="arc-prose">
            {QUESTIONS.map((item) => (
              <details className="arc-accordion__item" key={item.q}>
                <summary className="arc-accordion__trigger">{item.q}</summary>
                <div className="arc-accordion__content">{item.a}</div>
              </details>
            ))}
            <div className="arc-btn-row" style={{ marginTop: 28 }}>
              <a href={whatsapp} target="_blank" rel="noreferrer" className="arc-btn arc-btn--whatsapp">
                Preguntar por WhatsApp
              </a>
              <Link to="/envios" className="arc-btn arc-btn--ghost">
                Ver envíos
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
