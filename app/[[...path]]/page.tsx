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
import { nav, policies, type Campaign } from "../../lib/shared";
import { campaign, report, env, type Report } from "../../lib/db";
import { drafts, faq, intro, officialEmail } from "../../lib/content";
import { MenuBar, Share, Clock, LetterForm, Tracking, Reveal } from "../client";
import Admin from "../admin";
export const dynamic = "force-dynamic";
type Props = {
  searchParams: Promise<{ page?: string }>;
  params: Promise<{ path?: string[] }>;
};
const pages: Record<string, string> = {
  ...nav,
  ...policies,
  admin: "Administration",
};
const brand = "Be Someone’s Santa",
  tag = "One Christmas letter can make everyday life a little easier.";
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
    robots: path === "admin" ? { index: false } : undefined,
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
function Stats({ r }: { r: Report }) {
  const items = [
    ["Wishes submitted", r.counts.submitted, Mail],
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
      <p>
        Every letter is reviewed privately. These figures reflect the current
        Christmas campaign.
      </p>
    </div>
  );
}
function ContactLink() {
  return <a href={"mailto:" + officialEmail}>{officialEmail}</a>;
}
function Wall({
  r,
  results = false,
  preview = false,
}: {
  r: Report;
  results?: boolean;
  preview?: boolean;
}) {
  const path = results ? "/results" : "/wall";
  return (
    <>
      {r.wall.length ? (
        <div className="cards">
          {r.wall.map((w) => (
            <article key={w.id} className="letter publicLetter">
              <div className="stamp" aria-hidden>
                <TreePine />
                <span>★</span>
              </div>
              <small className="letterRef">
                Wish #{w.id.replaceAll("-", "").slice(0, 10).toUpperCase()}
              </small>
              <h3>Dear Santa,</h3>
              <p>{w.summary}</p>
              {results && (
                <div className="outcome">
                  <h4>{w.status}</h4>
                  {w.story && <p>{w.story}</p>}
                </div>
              )}
              <small className="postmark">
                <Mail size={17} /> {w.submitted_month}
              </small>
            </article>
          ))}
        </div>
      ) : (
        <article className="empty">
          <Mail />
          <h3>
            {r.current > 1
              ? "No more letters on this page."
              : results
                ? "Some gifts stay private."
                : "There’s room here for your wish."}
          </h3>
          <p>
            {results
              ? "Only results shared with permission appear here."
              : "The first letters will appear here once their writers approve them."}
          </p>
          <a href={r.current > 1 ? path : "/wish"}>
            {r.current > 1 ? "Back to the first page" : "Make a Wish"} →
          </a>
        </article>
      )}
      {!preview && (r.current > 1 || r.more) && (
        <div className="pagination">
          {r.current > 1 && (
            <a rel="prev" href={path + "?page=" + (r.current - 1)}>
              ← Previous
            </a>
          )}
          <span>Page {r.current}</span>
          {r.more && (
            <a rel="next" href={path + "?page=" + (r.current + 1)}>
              Next →
            </a>
          )}
        </div>
      )}
    </>
  );
}
function Results({
  c,
  r,
  preview = false,
}: {
  c: Campaign;
  r: Report;
  preview?: boolean;
}) {
  const planned = new Date(
    c.announcement_date + "T00:00:00+05:30",
  ).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  return (
    <>
      <div className="resultPanel dark">
        <div className="eyebrow">
          <Star size={16} fill="currentColor" /> Christmas results
        </div>
        <h2>
          {c.published_at
            ? "The results are here."
            : "News from the North Pole."}
        </h2>
        {c.published_at ? (
          <p>
            Selected applicants have been contacted privately. Only results
            shared with permission appear here.
          </p>
        ) : (
          <>
            <p>
              Results are planned for {planned}. We’ll email the person who
              submitted each shortlisted wish privately.
            </p>
            <Clock year={c.year} target={c.announcement_date} />
          </>
        )}
        {preview && (
          <a className="btn outline" href="/results">
            {c.published_at ? "View results" : "See announcement"}{" "}
            <ArrowRight />
          </a>
        )}
      </div>
      {!preview && (
        <>
          <p className="center">
            Submitting a wish does not guarantee selection or fulfilment.
          </p>
          {c.published_at && (
            <>
              <Stats r={r} />
              <Wall r={r} results />
            </>
          )}
        </>
      )}
    </>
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
                  "Selection",
                  "Gift delivery",
                ][i]
              }
            </h3>
            {
              [
                "Write a short Christmas letter.",
                "We read each letter privately. For a child’s wish, we contact only their parent or legal guardian.",
                "We weigh urgency, likely benefit and what we can arrange.",
                "We arrange the gift and update the applicant privately.",
              ][i]
            }
          </div>
        ))}
      </div>
      <p>
        Submitting a wish does not guarantee selection or fulfilment.{" "}
        <a href="/terms">How selection works</a>
      </p>
    </>
  );
}
function Meaning({ about = false }: { about?: boolean }) {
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
          A coat can make the walk to school warmer. A book can help a child
          follow along in class. Be Someone’s Santa starts with a simple
          question. What would make this Christmas a little easier?
        </p>
        <p>
          Write a letter in your own words, or share the initiative with someone
          who might like to write one.
        </p>
        {about ? (
          <a href="/how">How it works →</a>
        ) : (
          <a href="/about">About the initiative →</a>
        )}
      </div>
    </div>
  );
}
function PromiseText() {
  return (
    <>
      <h2>Our promise</h2>
      <p>
        We read each letter with care. We consider what the gift would mean in
        everyday life, how urgently it’s needed and whether we can arrange it.
      </p>
      <p>
        Your letter stays private. If you’d like to share an anonymous version,
        you’ll see the wording first. You can decline without affecting your
        wish.
      </p>
      <a href="/terms">How we select wishes →</a>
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
          <Stats r={r} />
          <a className="more" href="/how">
            How it works <ArrowRight />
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
        <Wall r={r} preview />
        <a className="more" href="/wall">
          Visit the Wish Wall →
        </a>
      </section>

      <section className="wrap">
        <Results c={c} r={r} preview />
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
  const year = c.year;
  const requested =
    p === "wall" || p === "results" ? (await searchParams).page : undefined;
  const current =
    requested && /^[1-9]\d{0,5}$/.test(requested) ? Number(requested) : 1;
  const r = ["", "results", "wall", "admin"].includes(p)
    ? await report(year, p, current)
    : undefined;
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
          <Home c={c} r={r!} />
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
                (policy || p === "wish" ? "narrow" : "wrap")
              }
            >
              {p === "wish" && (
                <>
                  <details id="manage">
                    <summary>
                      Already sent a letter? Check or manage it here
                    </summary>
                    <Tracking />
                  </details>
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
              {p === "wall" && (
                <>
                  <div className="center">
                    <p>
                      Letters shared with permission, in the words approved by
                      their writers.
                    </p>
                  </div>
                  <Wall r={r!} />
                </>
              )}
              {p === "results" && <Results c={c} r={r!} />}
              {p === "how" && (
                <>
                  <div className="howSteps">
                    <Steps />
                  </div>
                  <div className="split section">
                    <Picture
                      name="hands"
                      alt="Hands passing a gift tied with ribbon"
                    />
                    <div>
                      <h2>What happens next?</h2>
                      <p>
                        Keep your private reference. You can check your status
                        on Make a Wish. If your letter is shortlisted, we’ll
                        email the person who submitted it before making a final
                        selection. For anyone under 18, that person must be
                        their parent or legal guardian. Sharing a summary is
                        optional.
                      </p>
                      <a href="/results">See the announcement →</a>
                    </div>
                  </div>
                  <FAQ c={c} />
                </>
              )}
              {p === "about" && (
                <>
                  <Meaning about />
                  <div className="split section">
                    <div>
                      <PromiseText />
                      <p>
                        Get in touch at <ContactLink />.
                      </p>
                    </div>
                    <Picture
                      name="team"
                      alt="Illustrative scene of volunteers wrapping Christmas gifts"
                    />
                  </div>
                </>
              )}
              {p === "admin" && <Admin c={c} r={r!} />}
              {policy && (
                <>
                  <ScrollText />

                  <p className="whitespace-pre-line">
                    {c.content[p] || drafts[p as keyof typeof drafts]}
                  </p>
                  <p>
                    Questions or deletion requests? Email <ContactLink />.
                  </p>
                  <p>
                    <a href="/wish#manage">Manage or delete your letter →</a>
                  </p>
                </>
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
              {Object.entries(nav).map(([k, v]) => (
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
              <ContactLink />
              <a href="/wish#manage">Manage your letter</a>
            </div>
          </div>
          <small>
            © {c.year} {brand} · Christmas scenes are illustrative.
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
