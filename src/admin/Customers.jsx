import { useEffect, useMemo, useState } from "react";
import { MessageCircle, Search } from "lucide-react";
import { supabase } from "../lib/supabase";
import { buildWhatsAppUrl, formatDate } from "../lib/format";

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    supabase
      .from("customers")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500)
      .then(({ data, error: fetchError }) => {
        if (!mounted) return;
        if (fetchError) setError("No se pudieron cargar los clientes.");
        else setCustomers(data || []);
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return customers;
    return customers.filter((customer) =>
      `${customer.name} ${customer.phone} ${customer.email || ""}`.toLowerCase().includes(term)
    );
  }, [customers, search]);

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Clientes</h1>
          <p>Contactos que han comprado o dejado sus datos al pedir.</p>
        </div>
        <span className="adm-badge adm-badge--purple">{customers.length} registrados</span>
      </div>

      {error && <div className="adm-notice adm-notice--error">{error}</div>}

      <div className="adm-card adm-card--flush">
        <div style={{ padding: 16 }}>
          <div className="adm-filters" style={{ marginBottom: 0 }}>
            <div style={{ position: "relative", flex: "1 1 260px" }}>
              <Search size={14} style={{ position: "absolute", left: 10, top: 12, color: "var(--adm-muted)" }} />
              <input className="adm-search" style={{ paddingLeft: 30, width: "100%" }} placeholder="Buscar por nombre, teléfono o correo..." value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            <span className="adm-table__meta">{filtered.length} resultados</span>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 16 }}><div className="adm-skeleton" /></div>
        ) : filtered.length === 0 ? (
          <div className="adm-empty"><h3>Sin clientes</h3><p>Los clientes se crean al confirmar un pedido.</p></div>
        ) : (
          <div className="adm-table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>WhatsApp</th>
                  <th>Correo</th>
                  <th>Cédula</th>
                  <th>Marketing</th>
                  <th>Registro</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((customer) => (
                  <tr key={customer.id}>
                    <td><div className="adm-table__name">{customer.name}</div></td>
                    <td>{customer.phone}</td>
                    <td className="adm-table__meta">{customer.email || "—"}</td>
                    <td className="adm-table__meta">{customer.cedula || "—"}</td>
                    <td><span className={`adm-badge ${customer.accepts_marketing ? "adm-badge--green" : ""}`}>{customer.accepts_marketing ? "Sí" : "No"}</span></td>
                    <td className="adm-table__meta">{formatDate(customer.created_at)}</td>
                    <td>
                      {String(customer.phone || "").replace(/\D/g, "").length >= 7 ? (
                        <a
                          className="adm-btn adm-btn--ghost adm-btn--sm"
                          href={buildWhatsAppUrl(customer.phone, `¡Hola ${customer.name}! Te escribimos de Pixel & Plush.`)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <MessageCircle size={12} /> WhatsApp
                        </a>
                      ) : (
                        <span className="adm-table__meta">Histórico</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="adm-table__meta">Datos privados: visibles solo para el equipo autorizado. No se muestran en la tienda.</p>
    </>
  );
}
