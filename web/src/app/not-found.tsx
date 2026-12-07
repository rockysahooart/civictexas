import type { Metadata } from "next";
import Link from "next/link";
import { SystemNotice } from "@/components/admin/system-notice";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="space-y-4">
      <h1 className="type-title">Page not found</h1>
      <SystemNotice title="We couldn't find that page">
        <p>
          The address may be mistyped, or the page may have moved.{" "}
          <Link href="/bills" className="link">
            Search all bills
          </Link>{" "}
          or go to{" "}
          <Link href="/" className="link">
            For you
          </Link>
          .
        </p>
      </SystemNotice>
    </div>
  );
}
