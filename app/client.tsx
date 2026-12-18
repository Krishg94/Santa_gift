"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { motion, MotionConfig } from "motion/react";
import {
  Heart,
  Menu,
  X,
  Share2,
  Mail,
  TreePine,
  Copy,
  Check,
} from "lucide-react";
import { officialEmail } from "../lib/content";
import { wish, nav } from "../lib/shared";
export function MenuBar({ page }: { page: string }) {
  const [open, set] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const mobile = window.matchMedia("(max-width: 1100px)");
    const close = () => set(false);
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
        toggle.current?.focus();
      }
    }
    mobile.addEventListener("change", close);
    document.addEventListener("keydown", escape);
    return () => {
      mobile.removeEventListener("change", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <>
      <button
        ref={toggle}
        aria-controls="primary-navigation"
        aria-label="Toggle navigation"
        aria-expanded={open}
        className="toggle"
        onClick={() => set(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav id="primary-navigation" className={open ? "open" : ""}>
        {Object.entries(nav).map(([k, v]) => (
          <a
            key={k}
            aria-current={page === k ? "page" : undefined}
            className={k === "wish" ? "btn outline" : ""}
            href={"/" + k}
          >
            {k === "wish" && <Heart />}
            {v}
          </a>
        ))}
      </nav>
    </>
  );
}
export function Clock({ year, target }: { year: number; target?: string }) {
  const [n, set] = useState<number>();
  useEffect(() => {
    function tick() {
      set(
        Math.max(
          0,
          Math.floor(
            (Date.parse((target || year + "-12-25") + "T00:00:00+05:30") -
              Date.now()) /
              1000,
          ),
        ),
      );
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [year, target]);
  return (
    <div className="clock">
      {n === 0
        ? target
          ? "The announcement is pending. Please check back soon."
          : "Christmas has arrived. Our work continues."
        : ["Days", "Hours", "Minutes", "Seconds"].map((v, i) => (
            <span key={v}>
              <b>
                {n === undefined
                  ? "–"
                  : String(
                      Math.floor(n / [86400, 3600, 60, 1][i]) %
                        [10000, 24, 60, 60][i],
                    ).padStart(2, "0")}
              </b>
              {v}
            </span>
          ))}
    </div>
  );
}
export function Reveal({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ y: 14 }}
        whileInView={{ y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.55 }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
export function Share() {
  const dialog = useRef<HTMLDialogElement>(null),
    [url, set] = useState(""),
    [done, copy] = useState(false);
  return (
    <>
      <button
        className="btn outline"
        onClick={() => {
          set(location.origin);
          dialog.current?.showModal();
        }}
      >
        <Share2 />
        Share the Initiative
      </button>
      <dialog ref={dialog}>
        <button aria-label="Close" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        <h3>Share a little Christmas magic</h3>
        <a href={"https://wa.me/?text=" + encodeURIComponent(url)}>
          WhatsApp
        </a>{" "}
        ·{" "}
        <a
          href={
            "https://www.facebook.com/sharer/sharer.php?u=" +
            encodeURIComponent(url)
          }
        >
          Facebook
        </a>
        <p>{url}</p>
        <button
          className="btn"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            copy(true);
          }}
        >
          {done ? <Check /> : <Copy />}
          {done ? "Copied" : "Copy link"}
        </button>
        {url && typeof navigator.share === "function" && (
          <button
            className="btn"
            onClick={() => navigator.share({ url }).catch(() => {})}
          >
            Share via device
          </button>
        )}
      </dialog>
    </>
  );
}
async function post(data: FormData) {
  const response = await fetch("/api", { method: "POST", body: data });
  const r = await response.json();
  if (!response.ok) throw Error(r.message);
  return r;
}
export function Action({
  op,
  children,
  label = "Save",
  reload = false,
}: {
  op: string;
  children?: ReactNode;
  label?: string;
  reload?: boolean;
}) {
  const [busy, set] = useState(false),
    [msg, say] = useState("");
  return (
    <form
      method="post"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget,
          data = new FormData(form);
        data.set("op", op);
        set(true);
        say("");

        try {
          const r = await post(data);
          say(r.message);

          if (reload) location.reload();
        } catch (e) {
          say(e instanceof Error ? e.message : "Please try again.");
        } finally {
          set(false);
        }
      }}
    >
      {children}

      <button className="btn" disabled={busy}>
        {busy ? "Please wait…" : label}
      </button>
      {msg && <p role="status">{msg}</p>}
    </form>
  );
}
export function LetterForm() {
  const {
    register,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = useForm<{
    name: string;
    email: string;
    letter: string;
    terms: boolean;
    website: string;
  }>();
  const [error, say] = useState(""),
    [token, save] = useState("");
  if (token)
    return (
      <div className="paper center letter success" role="status">
        <div className="seal">
          <Mail />
        </div>
        <h2>Your letter is in.</h2>
        <p>
          Save this private reference now. Use it with your email to check your
          status, manage sharing or delete your letter.
        </p>
        <strong className="break-all">{token}</strong>
        <div className="actions">
          <button
            type="button"
            className="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(token);
                say("Reference copied.");
              } catch {
                say("Select the reference above to copy it.");
              }
            }}
          >
            Copy reference
          </button>
          <a href="#manage" onClick={openManage}>
            Manage your letter →
          </a>
        </div>
        {error && <p>{error}</p>}
      </div>
    );
  return (
    <Reveal>
      <form
        className="paper letter"
        method="post"
        noValidate
        onSubmit={handleSubmit(async (v) => {
          say("");
          const parsed = wish.safeParse({ ...v, terms: v.terms ? "on" : "" });
          if (!parsed.success) {
            say("Please check your name, email, wish and consent.");
            return;
          }
          const data = new FormData();
          data.set("op", "submit");
          Object.entries(parsed.data).forEach(([k, val]) => data.set(k, val));
          try {
            const r = await post(data);
            save(r.token);
          } catch (e) {
            say((e as Error).message);
          }
        })}
      >
        <div className="stamp" aria-hidden>
          <TreePine />
          <span>★</span>
        </div>
        <h2>Dear Santa,</h2>
        <p id="guardian-guidance">
          Wishes are welcome at every age. For someone under 18, a parent or
          legal guardian must submit the wish using their own name and email
          address.
        </p>
        <div className="pair">
          <label>
            Your name
            <input
              autoComplete="name"
              aria-describedby="guardian-guidance"
              required
              aria-invalid={!!errors.name}
              {...register("name", {
                required: true,
                maxLength: 120,
                validate: (v) => !!v.trim(),
              })}
            />
            {errors.name && <span role="alert">Please enter your name.</span>}
          </label>
          <label>
            Email address
            <input
              type="email"
              autoComplete="email"
              aria-describedby="guardian-guidance"
              required
              aria-invalid={!!errors.email}
              {...register("email", {
                validate: (v) => wish.shape.email.safeParse(v).success,
              })}
            />
            {errors.email && (
              <span role="alert">Enter a valid email address.</span>
            )}
          </label>
        </div>
        <label htmlFor="letter">My Christmas wish</label>
        <p id="safety">
          Tell us what would help. Leave out names, ages, birthdays, schools,
          contact details and anything else that could identify someone.
        </p>
        <textarea
          id="letter"
          rows={5}
          maxLength={2000}
          required
          aria-invalid={!!errors.letter}
          aria-describedby="safety"
          placeholder="This Christmas, I wish for…"
          {...register("letter", {
            validate: (v) => wish.shape.letter.safeParse(v).success,
          })}
        />
        {errors.letter && (
          <span role="alert">Write your wish in 3–2,000 characters.</span>
        )}
        <input
          {...register("website")}
          className="trap"
          tabIndex={-1}
          aria-hidden="true"
          autoComplete="off"
        />
        <label>
          <input
            type="checkbox"
            required
            {...register("terms", { required: true })}
          />
          I agree to the{" "}
          <a href="/privacy" target="_blank">
            privacy policy
          </a>{" "}
          and{" "}
          <a href="/terms" target="_blank">
            terms
          </a>
          . If this wish is for someone under 18, I confirm I am their parent or
          legal guardian and have used my own contact details.
        </label>
        {errors.terms && (
          <span role="alert">
            Please agree to the privacy policy and terms to send your letter.
          </span>
        )}
        <button className="btn" disabled={isSubmitting}>
          <Mail />
          {isSubmitting ? "Sending…" : "Send my wish"}
        </button>
        {error && <p role="alert">{error}</p>}
        <small>
          Free to enter. Fulfilment isn’t guaranteed. No account or purchase is
          required.
        </small>
      </form>
      <p className="center">
        Christmas wishes are for everyone! If you&apos;re under 18, please ask a
        parent or guardian to help submit your wish.
      </p>
    </Reveal>
  );
}
function openManage() {
  document.querySelector("#manage")?.setAttribute("open", "");
}
export function Tracking() {
  useEffect(() => {
    const handle = () => {
      if (location.hash === "#manage") openManage();
    };
    handle();
    window.addEventListener("hashchange", handle);
    return () => window.removeEventListener("hashchange", handle);
  }, []);
  const [state, show] = useState<{
      message: string;
      draft?: string;
      version?: string;
      allowed?: boolean;
    }>(),
    [busy, set] = useState(false);
  return (
    <form
      method="post"
      className="paper"
      onSubmit={async (e) => {
        e.preventDefault();
        const button = (e.nativeEvent as SubmitEvent)
          .submitter as HTMLButtonElement;
        const data = new FormData(e.currentTarget);
        data.set("op", "track");
        if (button?.name) data.set(button.name, button.value);
        if (
          button?.name === "erase" &&
          !window.confirm(
            "Permanently delete your private letter and remove any public summary? This cannot be undone.",
          )
        )
          return;
        set(true);
        try {
          show(await post(data));
        } catch (e) {
          show({ message: (e as Error).message });
        } finally {
          set(false);
        }
      }}
    >
      <label>
        Private reference
        <input
          name="token"
          required
          autoComplete="off"
          onChange={() => show(undefined)}
        />
      </label>
      <label>
        Original email address
        <input
          name="email"
          type="email"
          required
          onChange={() => show(undefined)}
        />
      </label>
      <button disabled={busy} className="btn">
        {busy ? "Checking…" : "Check status"}
      </button>
      {state && <p role="status">{state.message}</p>}
      {state?.draft && (
        <>
          <h3>Optional public wording</h3>
          <p className="whitespace-pre-line">{state.draft}</p>
          <p>
            This wording, an anonymous reference, the submission month and the
            result may appear on the Wish Wall and Results page. For a child’s
            wish, only their parent or legal guardian may approve sharing. Do
            not approve wording that could identify a child. Saying no has no
            effect on selection.
          </p>
          {state.allowed ? (
            <button disabled={busy} className="btn" name="revoke" value="on">
              Withdraw sharing permission
            </button>
          ) : (
            <button
              disabled={busy}
              className="btn"
              name="approve"
              value={state.version}
            >
              Approve this public wording
            </button>
          )}
        </>
      )}
      {state?.version && (
        <details>
          <summary>Delete my information</summary>
          <p>
            This removes your letter, contact details and public wording. Your
            reference will stop working and we will no longer be able to contact
            you about this wish.
          </p>
          <button disabled={busy} name="erase" value="confirm" className="btn">
            Delete my letter
          </button>
        </details>
      )}
      <p>
        Lost your reference? Email{" "}
        <a href={"mailto:" + officialEmail}>{officialEmail}</a> for help.
      </p>
    </form>
  );
}
