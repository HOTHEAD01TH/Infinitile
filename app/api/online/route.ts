import { ProviderError, searchProvider } from "@/lib/online";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const provider = sp.get("p") ?? "";
  const query = sp.get("q") ?? "";
  const page = Number(sp.get("page") ?? "1");

  try {
    const result = await searchProvider(provider, query, page);
    return Response.json(result, {
      headers: { "Cache-Control": "public, max-age=120, stale-while-revalidate=600" },
    });
  } catch (err) {
    const code = err instanceof ProviderError ? err.code : "failed";
    return Response.json(
      {
        items: [],
        hasMore: false,
        error: code,
        message: err instanceof Error ? err.message : "The provider did not answer.",
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }
}
