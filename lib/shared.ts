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
export const price = z
  .string()
  .regex(/^\d{1,7}(\.\d{1,2})?$/, "Enter rupees with up to two decimal places")
  .refine((v) => Number(v) > 0, "Amount must be positive");
export const short = z.string().trim().min(2).max(120),
  long = z.string().trim().min(10).max(2000),
  yes = z.string().refine((v) => v === "on", "Confirmation required");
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
export const money = (n: number | string) =>
  "₹" +
  (Number(n) / 100 || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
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
  impact: "Our Impact",
  "christmas-deals": "Christmas Deals",
  "gift-guide": "Gift Guide",
  about: "About",
};
export const policies = {
  privacy: "Privacy Policy",
  terms: "Terms and Conditions",
  affiliate: "Affiliate Disclosure",
  selection: "Wish Selection Policy",
  commercial: "Commercial Advertising Disclosure",
  contact: "Contact and Grievance Information",
};
export type Campaign = {
  year: number;
  opens: string;
  closes: string;
  announcement: string;
  contact: string;
  publish_spending: boolean;
  content: Record<string, string>;
};
export type PublicWish = {
  id: string;
  summary: string;
  status: string;
  story: string;

  fulfilled: string;
};
