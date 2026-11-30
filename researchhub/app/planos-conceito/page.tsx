import type { Metadata } from "next";
import PlanosPreview from "./planos-preview";

export const metadata: Metadata = {
  title: "Prévia de planos — ResearchHub",
  description: "Demonstração conceitual da nova apresentação de seis planos do ResearchHub. Sem compras, licenças ou cobrança.",
  robots: { index: false, follow: false },
};

export default function PlanosConceitoPage() {
  return <PlanosPreview />;
}
