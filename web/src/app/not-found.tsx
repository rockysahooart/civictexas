import Link from "next/link";
import { SystemNotice } from "@/components/admin/system-notice";

export default function NotFound() {
  return (
    <div className="space-y-4">
      <h1 className="text-3xl">Page not found</h1>
      <SystemNotice title="That page doesn't exist">
        <p>
          <Link href="/bills" className="link">
            Search the bill index
          </Link>{" "}
          or go to the{" "}
          <Link href="/" className="link">
            home page
          </Link>
          .
        </p>
      </SystemNotice>
    </div>
  );
}
