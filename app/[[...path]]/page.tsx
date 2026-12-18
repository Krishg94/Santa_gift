import { Shopping, type Filters } from "../shopping";
import { notFound } from "next/navigation";
import Image from "next/image";
import {
  Heart,
  Mail,
  Gift,
  ShieldCheck,
  HandHeart,
  ScrollText,
  ArrowRight,
  Sparkles,
  Star,
  TreePine,
  NotebookPen,
} from "lucide-react";
import {
  nav,
  policies,
  money,
  type Campaign,
  type PublicWish,
} from "../../lib/shared";
import { campaign, report, q, env, type Report, local } from "../../lib/db";
import { drafts, faq, intro } from "../../lib/content";
import {
  Action,
  MenuBar,
  Share,
  Clock,
  LetterForm,
  Tracking,
  Reveal,
} from "../client";
import Admin from "../admin";
export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Filters>;
};
const pages: Record<string, string> = {
  ...nav,
  ...policies,
  track: "Track Your Wish",
  how: "How It Works",
  admin: "Administration",
};
const brand = "Be Someone’s Santa",
  tag =
    "A college student’s self-funded Christmas initiative. Write a wish for free.";
export async function generateMetadata({ params }: Props) {
  const path = (await params).path?.join("/") || "",
    url = env.SITE_URL || "http://localhost:3000",
    title = path
      ? pages[path] + " | " + brand
      : brand + " • Christmas Wish Campaign";
  return {
    title,
    description: tag,
    alternates: { canonical: url + "/" + path },
    openGraph: { title, description: tag, images: [url + "/village.webp"] },
    twitter: { card: "summary_large_image" },
    robots: ["admin", "track"].includes(path) ? { index: false } : undefined,
  };
}
function Logo() {
  return (
    <a className="logo" href="/">
      <svg viewBox="0 0 44 52" width="43" height="51" aria-hidden>
        <path
          fill="currentColor"
          d="M22 0l2 6 6 1-5 4 1 6-4-3-5 3 1-6-5-4 6-1z"
        />
        <path
          stroke="currentColor"
          fill="none"
          strokeWidth="1.6"
          strokeLinejoin="round"
          d="M17 16 9 26l7-1L5 36l9-2L2 45q20-7 40 0L30 34l9 2-11-11 7 1-8-10M22 41v10M10 32q13-2 20-10M14 39q11-2 19-9"
        />
      </svg>
      {brand}
    </a>
  );
}
function Buttons() {
  return (
    <div className="actions">
      <a className="btn" href="/wish">
        <Mail />
        Make a Wish
      </a>
      <Share />
    </div>
  );
}
function Hero({ c }: { c: Campaign }) {
  return (
    <section className="hero dark">
      <Image
        fill
        priority
        src="/village.webp"
        alt="A Christmas village under falling snow with a golden tree and warmly lit cottages"
        sizes="100vw"
      />
      <div aria-hidden className="snow">
        {Array.from({ length: 65 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 31) % 100) + "%",
              animationDuration: 9 + (i % 13) + "s",
              animationDelay: -i * 2.31 + "s",
              width: 2 + (i % 4),
            }}
          />
        ))}
      </div>
      <div className="wrap">
        <Reveal>
          <div className="eyebrow">
            <span /> <Star size={14} fill="currentColor" /> Christmas {c.year}{" "}
            <span />
          </div>
          <h1>
            This Christmas,
            <br />
            <em>Be Someone’s Santa.</em>
          </h1>
          <p>{c.content.intro || intro}</p>
          <Buttons />
          <div className="timer">
            <div className="eyebrow">Christmas countdown</div>
            <Clock year={c.year} />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
function Stats({ r, show }: { r: Report; show: boolean }) {
  const items = [
    ["Wishes submitted", r.counts.submitted, Mail],
    ["Shortlisted", r.counts.shortlisted, ShieldCheck],
    ["Selected", r.counts.selected, Heart],
    ["Fulfilled", r.counts.fulfilled, Gift],
  ] as const;
  return (
    <div className="center">
      <div className="numbers">
        {items.map(([name, value, Icon]) => (
          <div key={name}>
            <Icon />
            <strong className="amount">{value}</strong>
            {name}
          </div>
        ))}
      </div>
      {show && <p>Personally spent on wishes · {money(r.spent)}</p>}
      <p>
        Every wish is free to submit. I choose what I can afford to fulfil from
        my own budget. Shopping, ads and affiliate links have no bearing on
        selection.
      </p>
    </div>
  );
}
function Wall({
  list,
  impact = false,
  completed = 0,
}: {
  list: PublicWish[];
  impact?: boolean;
  completed?: number;
}) {
  return list.length ? (
    <div className="cards">
      {list.map((w) => (
        <article key={w.id}>
          <small>{w.status}</small>
          <h3>Anonymous wish</h3>
          <p>{w.summary}</p>
          {impact ? (
            <p>
              {w.story}
              <br />
            </p>
          ) : (
            <details>
              <summary>About this wish</summary>
              <p>
                <a href="/selection">How wishes are selected →</a>
              </p>
            </details>
          )}
        </article>
      ))}
    </div>
  ) : (
    <article className="empty">
      <Mail />
      <h3>
        {impact
          ? Number(completed) > 0
            ? "Completed wishes remain private until shared with consent."
            : "Our first Christmas miracle is waiting to happen."
          : "There’s room here for your wish."}
      </h3>
      <p>
        {impact
          ? "We’ll share completed wishes here with permission."
          : "Only selected, anonymous wishes appear here with permission."}
      </p>
      <a href="/wish">Make a Wish →</a>
    </article>
  );
}
function Picture({ name, alt }: { name: string; alt: string }) {
  return (
    <Image src={"/" + name + ".webp"} width={750} height={450} alt={alt} />
  );
}
function Steps() {
  return (
    <>
      <div className="steps">
        {[NotebookPen, ShieldCheck, HandHeart, Gift].map((Icon, i) => (
          <div key={i}>
            <Icon />
            <h3>
              {
                [
                  "Write your wish",
                  "Private review",
                  "Choose a wish",
                  "Deliver the gift",
                ][i]
              }
            </h3>
            {
              [
                "Write a short Christmas letter.",
                "I review letters privately and email shortlisted applicants only if needed.",
                "I choose verified needs within my personal budget.",
                "I arrange the gift and record the outcome.",
              ][i]
            }
          </div>
        ))}
      </div>
      <p>
        Submitting a wish does not guarantee selection or fulfilment.{" "}
        <a href="/selection">Read our selection policy</a>
      </p>
    </>
  );
}
function Meaning() {
  return (
    <div className="split">
      <Picture
        name="letter"
        alt="A letter to Santa at a candlelit table with a red envelope"
      />
      <div>
        <div className="eyebrow">Behind the letters</div>
        <h2>A warm coat. A schoolbook. A little breathing room.</h2>
        <p>
          Christmas can mean receiving a gift. It can also mean noticing what
          someone else needs. A coat can make the walk to school easier. A book
          can help a student keep up with class.
        </p>
        <p>
          You don’t need to be Santa Claus to make someone’s Christmas wish come
          true.
        </p>
        <a href="/about">About the initiative →</a>
      </div>
    </div>
  );
}
function PromiseText() {
  return (
    <>
      <h2>Our promise</h2>
      <p>
        Genuine needs come first. We protect each applicant’s dignity and
        privacy, publish honest records and never invent impact. We cannot
        promise fulfilment. Participation is always voluntary.
      </p>
      <p>
        I’m a college student running this initiative independently. I pay for
        selected gifts myself. It’s free to apply, and no one ever needs to view
        ads, click links or buy anything.
      </p>
      <a href="/selection">How I select wishes →</a>
    </>
  );
}
function FAQ({ c }: { c: Campaign }) {
  return (
    <div className="narrow">
      <h2>Frequently asked questions</h2>
      {(c.content.faq || faq).split("\n").map((line, i) => {
        const [question, answer] = line.split("|");
        return (
          <details key={i}>
            <summary>{question}</summary>
            {answer}
          </details>
        );
      })}
    </div>
  );
}
function Home({ c, r }: { c: Campaign; r: Report }) {
  return (
    <>
      <Hero c={c} />
      <section className="section center transparency">
        <div className="eyebrow">
          <span />
          <Sparkles size={17} /> Live impact <span />
        </div>
        <h2>The story so far.</h2>
        <div className="wrap">
          <Stats r={r} show={c.publish_spending} />
          <a className="more" href="/impact">
            Explore our impact <ArrowRight />
          </a>
        </div>
      </section>
      <section className="section wrap">
        <Reveal>
          <Meaning />
        </Reveal>
      </section>
      <section className="dark center section">
        <div className="wrap">
          <h2>How it works</h2>
          <Steps />
        </div>
      </section>
      <section className="wrap section center">
        <h2>Christmas Wish Wall</h2>
        <Wall list={r.wall.slice(0, 3)} />
        <a className="more" href="/wall">
          Visit the Wish Wall →
        </a>
      </section>

      <section className="wrap center section">
        <h2>Christmas miracles</h2>
        <Wall
          impact
          completed={r.counts.fulfilled}
          list={r.wall.filter((w) => w.status === "Fulfilled").slice(0, 3)}
        />
      </section>
      <section className="wrap split section">
        <div>
          <PromiseText />
        </div>
        <Picture
          name="tree"
          alt="Christmas tree with glowing stars and handwritten letters"
        />
      </section>
      <section className="section">
        <FAQ c={c} />
      </section>
      <section className="wrap section center">
        <Shopping preview />
      </section>
      <section className="dark section center final">
        <h2>
          You may not be able to change the whole world, but you can change
          someone’s Christmas.
        </h2>
        <div className="actions">
          <a className="btn" href="/wish">
            <Mail />
            Make a Wish
          </a>
          <Share />
        </div>
      </section>
    </>
  );
}
export default async function Page({ params, searchParams }: Props) {
  const path = (await params).path || [],
    p = path.join("/");
  if (!Object.hasOwn(pages, p)) notFound();
  const c = await campaign();
  if (!c) throw Error("No active campaign");
  const filters = await searchParams;
  const selected =
    p === "impact" && /^\d{4}$/.test(filters.year || "")
      ? await campaign(Number(filters.year))
      : c;
  if (!selected) notFound();
  const year = selected.year,
    r = await report(year);
  const policy = Object.hasOwn(policies, p);
  const today = new Date(new Date().getTime() + 19800000)
    .toISOString()
    .slice(0, 10);
  return (
    <>
      <header className="dark">
        <div className="wrap">
          <Logo />
          <MenuBar page={p} />
        </div>
      </header>
      {c.announcement && <aside>{c.announcement}</aside>}
      <main>
        {!p ? (
          <Home c={c} r={r} />
        ) : (
          <>
            <div className={p === "wish" ? "banner dark write" : "banner dark"}>
              <div className="eyebrow">
                <TreePine size={17} /> Christmas {year}
              </div>
              <h1>{pages[p]}</h1>
            </div>
            <section
              className={
                (p === "wish" ? "section write-area " : "section ") +
                (policy || ["wish", "track"].includes(p) ? "narrow" : "wrap")
              }
            >
              {p === "wish" && (
                <>
                  <p>
                    Already sent a letter?{" "}
                    <a href="/track">Track your wish →</a>
                  </p>
                  {today >= c.opens && today <= c.closes ? (
                    <LetterForm />
                  ) : (
                    <p>
                      Applications are open from {c.opens} through {c.closes}{" "}
                      IST.
                    </p>
                  )}
                </>
              )}
              {p === "track" && <Tracking />}
              {p === "wall" && <Wall list={r.wall} />}
              {p === "impact" && (
                <>
                  <div className="actions">
                    {(
                      await q<{ year: number }>(
                        "select year from campaigns order by year desc",
                      )
                    ).map((v) => (
                      <a key={v.year} href={"/impact?year=" + v.year}>
                        {v.year}
                      </a>
                    ))}
                  </div>
                  <Stats r={r} show={selected.publish_spending} />
                  <Wall
                    impact
                    completed={r.counts.fulfilled}
                    list={r.wall.filter((w) => w.status === "Fulfilled")}
                  />
                </>
              )}
              {(p === "christmas-deals" || p === "gift-guide") && (
                <Shopping guide={p === "gift-guide"} filters={filters} />
              )}
              {p === "how" && (
                <>
                  <Steps />
                  <FAQ c={c} />
                </>
              )}
              {p === "about" && (
                <>
                  <Meaning />
                  <div className="split section">
                    <div>
                      <PromiseText />
                    </div>
                    <Picture
                      name="team"
                      alt="Illustrative scene of volunteers wrapping Christmas gifts"
                    />
                  </div>
                </>
              )}
              {p === "admin" && <Admin c={c} r={r} />}
              {policy && (
                <>
                  <ScrollText />

                  <p className="whitespace-pre-line">
                    {c.content[p] || drafts[p as keyof typeof drafts]}
                  </p>
                  <a href="/contact">Contact the organizer</a>
                </>
              )}
              {p === "contact" && (
                <Action op="contact" label="Send message">
                  <p>{c.contact}</p>
                  <input name="website" hidden />
                  <label>
                    Email address
                    <input type="email" name="contact" required />
                  </label>
                  <label>
                    Message
                    <textarea name="message" required minLength={10} />
                  </label>
                </Action>
              )}
            </section>
          </>
        )}
      </main>
      <footer className="dark">
        <div className="wrap">
          <div className="foot">
            <div>
              <Logo />
              <p>{tag}</p>
              <Share />
            </div>
            <div>
              {Object.entries({
                ...nav,
                track: "Track Your Wish",
                how: "How It Works",
              }).map(([k, v]) => (
                <a key={k} href={"/" + k}>
                  {v}
                </a>
              ))}
            </div>
            <div>
              {Object.entries(policies).map(([k, v]) => (
                <a key={k} href={"/" + k}>
                  {v}
                </a>
              ))}
              <p>
                Campaign organizer ·{" "}
                {c.contact || "Contact via our private form"}
              </p>
            </div>
          </div>
          <small>
            Christmas scenes are AI illustrations.{" "}
            {local ? "Local development database. " : ""}Designed and developed
            by Naitik Goyal.
          </small>
        </div>
      </footer>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: brand,
            description: tag,
            url: env.SITE_URL,
          }),
        }}
      />
    </>
  );
}
