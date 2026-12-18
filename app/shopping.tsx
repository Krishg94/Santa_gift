import Image from "next/image";
import { ArrowUpRight, Gift } from "lucide-react";
import { offers, type Offer } from "../lib/shop";
import { money } from "../lib/shared";
import { ideas, categories } from "../lib/ideas";
export type Filters = Record<string, string | undefined>;
function Card({ o }: { o: Offer }) {
  return (
    <article className="offer">
      {o.image && (
        <Image
          unoptimized
          src={o.image}
          alt={o.product}
          width={500}
          height={360}
        />
      )}
      <div className="eyebrow">
        {o.featured ? "Featured · " : ""}
        {o.name}
      </div>
      <h3>{o.product}</h3>
      <small>{o.category}</small>
      <p>{o.description}</p>
      <p>
        {o.original && <span>Original {money(o.original)} </span>}
        {o.price && <strong>Now {money(o.price)}</strong>}{" "}
        {o.discount && <b> · {o.discount}% off</b>}
      </p>
      {o.coupon && (
        <p>
          Code <strong>{o.coupon}</strong>
        </p>
      )}
      {o.expires && <small>Valid through {o.expires} IST</small>}
      <small>
        {o.kind === "Sponsored"
          ? "Sponsored · Paid placement"
          : o.kind === "Affiliate"
            ? "Affiliate · I may earn a commission"
            : "Editorial · Unpaid listing"}
      </small>
      <a
        className="btn"
        target="_blank"
        rel={
          o.kind === "Editorial"
            ? "noopener noreferrer"
            : "sponsored noopener noreferrer"
        }
        href={"/go?offer=" + o.id}
      >
        View Offer <ArrowUpRight />
      </a>
    </article>
  );
}
function Disclosure() {
  return (
    <p className="disclose">
      Shopping is optional and never affects wish selection. I may earn
      independently from <a href="/affiliate">affiliate links</a> and{" "}
      <a href="/commercial">paid placements</a>.
    </p>
  );
}
export async function Shopping({
  preview = false,
  guide = false,
  filters = {},
}: {
  preview?: boolean;
  guide?: boolean;
  filters?: Filters;
}) {
  const rows = await offers(false, preview);
  const fields = guide
    ? (["budget", "recipient", "category", "occasion"] as const)
    : (["category"] as const);
  const matches = ideas.filter((i) =>
    fields.every((k) => !filters[k] || i[k] === filters[k]),
  );
  const list = rows.filter(
    (o) => !filters.category || o.category === filters.category,
  );
  return (
    <div className="shopping">
      {preview ? (
        <>
          <div className="eyebrow">
            <Gift size={17} />
            Optional shopping
          </div>
          <h2>Christmas Deals</h2>
        </>
      ) : (
        <div className="shophead">
          <div>
            <div className="eyebrow">The Christmas edit</div>
            <h2>
              {guide
                ? "A gift that feels like them."
                : "A little more under the tree."}
            </h2>
            <p>
              {guide
                ? "Start with a small detail about their day. The budgets below are planning suggestions, not quoted prices."
                : "Browse current offers by category. Check the final price and eligibility with the merchant before buying."}
            </p>
            <a href={guide ? "/christmas-deals" : "/gift-guide"}>
              {guide ? "Browse Christmas Deals" : "Explore the Gift Guide"} →
            </a>
          </div>
          <Image
            src={guide ? "/hands.webp" : "/gifts.webp"}
            width={740}
            height={380}
            alt={
              guide
                ? "Passing a wrapped gift"
                : "Ribbon-wrapped gifts beneath pine branches"
            }
          />
        </div>
      )}
      <Disclosure />
      {!preview && (
        <form className="filters" method="get">
          {fields.map((k) => (
            <label key={k}>
              {k[0].toUpperCase() + k.slice(1)}
              <select name={k} defaultValue={filters[k] || ""}>
                <option value="">All</option>
                {(k === "category"
                  ? categories
                  : Array.from(new Set(ideas.map((i) => i[k])))
                ).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
          <button className="btn">Filter</button>
          <a href={guide ? "/gift-guide" : "/christmas-deals"}>Reset</a>
        </form>
      )}
      {guide ? (
        matches.length ? (
          <div className="cards">
            {matches.map((i) => (
              <article key={i.title}>
                <div className="eyebrow">{i.budget}</div>
                <h3>{i.title}</h3>
                <small>
                  {i.recipient} · {i.occasion} · {i.category}
                </small>
                <p>{i.body}</p>
                {rows
                  .filter((o) => o.guide === i.title)
                  .map((o) => (
                    <Card o={o} key={o.id} />
                  ))}
              </article>
            ))}
          </div>
        ) : (
          <p>
            No ideas match these filters. Try a wider budget or another
            occasion.
          </p>
        )
      ) : list.length ? (
        <div className="cards">
          {list.map((o) => (
            <Card o={o} key={o.id} />
          ))}
        </div>
      ) : (
        <div className="shopempty dark">
          <Gift />
          <h3>
            {preview
              ? "No featured offers yet."
              : filters.category
                ? "No current offers in this category."
                : "The first offers are still being wrapped."}
          </h3>
          <p>Only checked, current offers appear here.</p>
          <a href="/gift-guide">Find a thoughtful gift →</a>
        </div>
      )}
      {preview && (
        <a className="more" href="/christmas-deals">
          Browse Christmas Deals →
        </a>
      )}
    </div>
  );
}
