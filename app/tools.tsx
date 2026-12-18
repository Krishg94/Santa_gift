"use client";
import { states } from "../lib/shared";
export function Filter() {
  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      onChange={(e) => {
        const d = new FormData(e.currentTarget);
        document
          .querySelectorAll<HTMLElement>("[data-review]")
          .forEach((el) => {
            el.hidden =
              !!(d.get("status") && d.get("status") !== el.dataset.review) ||
              !el.dataset.search?.includes(
                String(d.get("search")).toLowerCase(),
              );
          });
      }}
    >
      <label>
        Search
        <input name="search" />
      </label>
      <label>
        Filter
        <select name="status">
          <option value="">All</option>
          {states.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
    </form>
  );
}
