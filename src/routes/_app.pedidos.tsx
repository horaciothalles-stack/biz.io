import { createFileRoute } from "@tanstack/react-router";
import { DocumentsPage } from "@/components/documents/documents-page";

export const Route = createFileRoute("/_app/pedidos")({
  component: () => <DocumentsPage kind="order" />,
});
