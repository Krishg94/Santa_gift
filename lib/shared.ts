import { z } from "zod";
export const states = [
  "Submitted",
  "Under review",
  "Shortlisted",
  "Contacted",
  "Selected",
  "Fulfilled",
  "Not selected",
] as const;
export const contact = z
  .string()
  .trim()
  .max(180)
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));
export const wish = z.strictObject({
  name: z.string().trim().min(1, "Please enter your name.").max(120),
  email: contact,
  letter: z
    .string()
    .trim()
    .min(3, "Please write your Christmas wish.")
    .max(2000),
  terms: z.literal("on"),
  website: z.literal("").optional(),
});
export const date = (v: string) =>
  v
    ? new Date(v).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      }) + " IST"
    : "No updates yet";
export const nav = {
  "": "Home",
  wish: "Make a Wish",
  wall: "Wish Wall",
  results: "Results",
  how: "How It Works",
  about: "About",
};
export const policies = {
  privacy: "Privacy Policy",
  terms: "Terms and Conditions",
};
export type Campaign = {
  year: number;
  opens: string;
  closes: string;
  announcement: string;

  announcement_date: string;
  published_at: string | null;
  content: Record<string, string>;
};
export type PublicWish = {
  id: string;
  submitted_month: string;
  summary: string;
  status: string | null;
  story: string | null;
};
