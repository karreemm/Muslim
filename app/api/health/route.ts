export const dynamic = "force-dynamic";

export function GET() {
  return new Response(null, {
    status: 204,
    headers: {
      "cache-control": "no-store, no-cache, must-revalidate",
    },
  });
}
