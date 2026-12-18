import { q, env } from "../lib/db";
import { offers, kinds, type Offer } from "../lib/shop";
import { categories, ideas } from "../lib/ideas";
import { money } from "../lib/shared";
import { Action } from "./client";
type Brand = { id: string; name: string };
function Pick({ brands, id }: { brands: Brand[]; id?: string }) {
  return (
    <label>
      Brand
      <select name="brand" required defaultValue={id || ""}>
        <option value="">Select brand</option>
        {brands.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </label>
  );
}
function Delete({ id, brand = false }: { id: string; brand?: boolean }) {
  return (
    <Action
      op={brand ? "deleteBrand" : "deleteOffer"}
      reload
      label={brand ? "Remove brand" : "Remove offer"}
    >
      <input type="hidden" name="id" value={id} />
      <label>
        <input type="checkbox" name="confirm" required />
        Confirm permanent removal {brand ? "including associated offers" : ""}
      </label>
    </Action>
  );
}
function Edit({ brands, o }: { brands: Brand[]; o?: Offer }) {
  return (
    <details>
      <summary>
        {o
          ? o.name +
            " · " +
            o.product +
            " · " +
            (o.published ? "Published" : "Draft") +
            " · " +
            o.clicks +
            " clicks"
          : "Add offer"}
      </summary>
      <Action op="offer" reload label="Save offer">
        <input type="hidden" name="id" value={o?.id || ""} />
        <Pick brands={brands} id={o?.brand} />
        <label>
          Product name
          <input name="product" required defaultValue={o?.product} />
        </label>
        <label>
          Category
          <select name="category" defaultValue={o?.category}>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Listing type
          <select name="kind" defaultValue={o?.kind}>
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Official or approved affiliate URL
          <input type="url" required name="url" defaultValue={o?.url} />
        </label>
        <label>
          Description
          <textarea required name="description" defaultValue={o?.description} />
        </label>
        <label>
          Authorized image (JPG, PNG or WebP up to 3 MB)
          <input
            type="file"
            name="image"
            accept="image/jpeg,image/png,image/webp"
          />
        </label>
        {o?.image && (
          <label>
            <input type="checkbox" name="remove" />
            Remove current image
          </label>
        )}
        <div className="pair">
          <label>
            Verified original ₹
            <input
              name="original"
              defaultValue={o?.original ? o.original / 100 : ""}
            />
          </label>
          <label>
            Verified offer ₹
            <input name="price" defaultValue={o?.price ? o.price / 100 : ""} />
          </label>
        </div>
        <label>
          Verified discount %
          <input
            type="number"
            min={1}
            max={100}
            name="discount"
            defaultValue={o?.discount || ""}
          />
        </label>
        <label>
          Coupon code
          <input name="coupon" defaultValue={o?.coupon || ""} />
        </label>
        <label>
          Last valid day (IST)
          <input type="date" name="expires" defaultValue={o?.expires || ""} />
        </label>
        <label>
          Gift Guide placement
          <select name="guide" defaultValue={o?.guide || ""}>
            <option value="">None</option>
            {ideas.map((i) => (
              <option key={i.title}>{i.title}</option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" name="featured" defaultChecked={o?.featured} />
          Featured on Deals and eligible for homepage preview (excluding
          sponsored)
        </label>
        <label>
          <input type="checkbox" name="approved" />I verified all claims, dates,
          destination and permissions for this placement and image. Required for
          uploads or publication.
        </label>
        <label>
          <input
            type="checkbox"
            name="published"
            defaultChecked={o?.published}
          />
          Publish
        </label>
      </Action>
      {o && <Delete id={o.id} />}
    </details>
  );
}
export async function Commercial({ year }: { year: number }) {
  const brands = await q<Brand>("select id,name from brands order by name");
  return (
    <details>
      <summary>Commercial Management</summary>
      <p>
        Listings span campaigns. Expired offers are hidden automatically.
        Sponsored placements are{" "}
        {env.ADS_ENABLED === "true" ? "enabled" : "disabled"}.
      </p>
      <Action op="brand" reload label="Add brand">
        <label>
          Brand name
          <input name="name" required />
        </label>
      </Action>
      {brands.map((b) => (
        <details key={b.id}>
          <summary>{b.name}</summary>
          <Action op="brand" reload label="Update brand">
            <input type="hidden" name="id" value={b.id} />
            <label>
              Brand name
              <input required name="name" defaultValue={b.name} />
            </label>
          </Action>
          <Delete id={b.id} brand />
        </details>
      ))}
      {!!brands.length && (
        <>
          <Edit brands={brands} />
          {(await offers(true)).map((o) => (
            <Edit key={o.id} o={o} brands={brands} />
          ))}
          <Action op="revenue" reload label="Record private revenue">
            <Pick brands={brands} />
            <label>
              Independent earnings ₹<input required name="amount" />
            </label>
            <label>
              Private description
              <input name="description" required />
            </label>
          </Action>
        </>
      )}
      <h3>Private earnings · {year}</h3>
      {(
        await q(
          "select * from commercial_revenue where year=$1 order by created desc",
          [year],
        )
      ).map((e) => (
        <p key={e.id}>
          {e.brand_name} · {money(e.amount)} · {e.description}
        </p>
      ))}
    </details>
  );
}
