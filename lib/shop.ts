import { z } from "zod";
import { q, env, type Query } from "./db";
import { price, short } from "./shared";
import { categories, ideas } from "./ideas";
export const live =
  "published and (expires is null or expires >= (now() at time zone 'Asia/Kolkata')::date)" +
  (env.ADS_ENABLED === "true" ? "" : " and kind <> 'Sponsored'");
export const kinds = ["Editorial", "Affiliate", "Sponsored"] as const;
export type Offer = {
  id: string;
  name: string;
  brand: string;
  product: string;
  category: string;
  kind: (typeof kinds)[number];
  original: number;
  price: number;
  discount: number;
  coupon: string;
  description: string;
  expires: string;
  image: string;
  url: string;
  featured: boolean;
  guide: string;
  published: boolean;
  clicks: number;
};
export const offers = (admin = false, preview = false) =>
  q<Offer>(
    "select o.*,to_char(o.expires,'YYYY-MM-DD') expires,b.name from offers o join brands b on o.brand=b.id where " +
      (admin ? "true" : live) +
      (preview ? " and featured and kind <> 'Sponsored'" : "") +
      " order by featured desc,o.created desc" +
      (preview ? " limit 3" : ""),
  );
const amount = (v: string) => Math.round(Number(price.parse(v)) * 100);
export async function manage(
  sql: Query,
  op: string,
  d: Record<string, string>,
  form: FormData,
  y: number,
  upload: (f: File, pub?: boolean) => Promise<string | null>,
) {
  const id = d.id ? z.uuid().parse(d.id) : null;
  if (op === "brand") {
    const name = short.parse(d.name);
    if (id) await sql("update brands set name=$1 where id=$2", [name, id]);
    else await sql("insert into brands(name) values($1)", [name]);
  } else if (op === "deleteBrand" || op === "deleteOffer") {
    if (!id || !d.confirm) return false;
    await sql(
      op === "deleteBrand"
        ? "delete from brands where id=$1"
        : "delete from offers where id=$1",
      [id],
    );
  } else if (op === "revenue") {
    await sql(
      "insert into commercial_revenue(brand_name,year,amount,description) select name,$1,$2,$3 from brands where id=$4",
      [
        y,
        amount(d.amount),
        short.parse(d.description),
        z.uuid().parse(d.brand),
      ],
    );
  } else if (op === "offer") {
    const brand = z.uuid().parse(d.brand),
      kind = z.enum(kinds).parse(d.kind);
    const url = new URL(d.url);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      !url.hostname.includes(".") ||
      url.href.length > 2000
    )
      return false;
    const file = form.get("image") as File;
    if ((d.published || file?.size) && d.approved !== "on") return false;
    if (d.guide && !ideas.some((i) => i.title === d.guide)) return false;
    const original = d.original ? amount(d.original) : null,
      sale = d.price ? amount(d.price) : null,
      discount = d.discount
        ? z.coerce.number().int().min(1).max(100).parse(d.discount)
        : null;
    if (
      original &&
      sale &&
      (sale > original ||
        (discount && Math.round(100 * (1 - sale / original)) !== discount))
    )
      return false;
    const previous = id
      ? (await sql("select image from offers where id=$1", [id]))[0]
      : null;
    if (id && !previous) return false;
    const image = d.remove
      ? null
      : (await upload(file, true)) || previous?.image || null;
    const values = [
      brand,
      short.parse(d.product),
      z.enum(categories).parse(d.category),
      z.string().trim().min(3).max(800).parse(d.description),
      image,
      url.href,
      kind,
      original,
      sale,
      discount,
      z
        .string()
        .trim()
        .max(60)
        .parse(d.coupon || ""),
      d.expires || null,
      !!d.featured,
      d.guide || null,
      !!d.published,
    ];
    const columns =
      "brand,product,category,description,image,url,kind,original,price,discount,coupon,expires,featured,guide,published";
    const slots = values.map((_, i) => "$" + (i + 1)).join(",");
    if (id)
      await sql(
        "update offers set (" + columns + ")=(" + slots + ") where id=$16",
        [...values, id],
      );
    else
      await sql(
        "insert into offers(" + columns + ") values(" + slots + ")",
        values,
      );
  } else return false;
  return true;
}
