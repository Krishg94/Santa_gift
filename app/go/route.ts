import { q } from "../../lib/db";
import { live } from "../../lib/shop";
import { z } from "zod";
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("offer");
  const [row] = z.uuid().safeParse(id).success
    ? await q(
        "update offers set clicks=clicks+1 where id=$1 and " +
          live +
          " returning url",
        [id],
      )
    : [];
  return row
    ? new Response(null, {
        status: 302,
        headers: {
          Location: row.url,
          "Referrer-Policy": "no-referrer",
          "Cache-Control": "no-store",
        },
      })
    : new Response("This offer is no longer available.", { status: 404 });
}
