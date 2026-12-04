import {
  SHOW_ROUTE_QUOTES,
  type RouteQuote as RouteQuoteData,
} from "@/constants/routeQuotes";

import { PageQuote } from "./PageQuote";

type RouteQuoteProps = {
  quote: RouteQuoteData;
  className?: string;
};

export function RouteQuote({ quote, className }: RouteQuoteProps) {
  if (!SHOW_ROUTE_QUOTES) return null;

  return <PageQuote quote={quote} className={className} />;
}
