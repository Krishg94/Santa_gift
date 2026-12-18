"use client";
export default function ErrorPage() {
  return (
    <main className="section narrow">
      <h1>Temporarily unavailable</h1>
      <p>
        We couldn’t load the campaign records. Please try again in a few
        minutes.
      </p>
      <button className="btn" onClick={() => location.reload()}>
        Retry
      </button>
    </main>
  );
}
