import { notFound } from "next/navigation";

/**
 * Localized catch-all: renders the locale-aware not-found page inside the
 * locale layout so unknown `/en/...` and `/ar/...` URLs keep a real 404 status
 * and the correct html lang/dir.
 */
export default function NotFoundCatchAll() {
  notFound();
}
