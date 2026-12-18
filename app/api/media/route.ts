import { live } from "../../../lib/shop";
import { q, supa } from "../../../lib/db";
export async function GET(request: Request) {
  const path = new URL(request.url).searchParams.get("file");
  if (!path || !/^[-0-9a-f]{36}\.webp$/.test(path))
    return new Response(null, { status: 404 });
  const [allowed] = await q(
    `select 1 from offers where image=$1 and ${live} limit 1`,
    ["/api/media?file=" + path],
  );
  if (!allowed) return new Response(null, { status: 404 });
  const { data } = await supa().storage.from("approved").download(path);
  return new Response(data, {
    status: data ? 200 : 404,
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
