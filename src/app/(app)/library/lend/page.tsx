// Lend a Book (slice P4.4): scan the book's label with the phone's Camera app
// (it opens the book's page), or type the label number here.
import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/current-admin";
import { mayUseLibrary } from "@/lib/library/rules";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { loadBorrower, UUID } from "../data";
import { FindCopyForm } from "../loan-forms";
import { DeskTabs } from "../desk-tabs";
import { CannotSee, Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Lend a Book | ICCI Control Dashboard" };

export default function LendPage(props: PageProps<"/library/lend">) {
  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6">
      <DeskTabs />
      <h1 className="page-title">Lend a Book</h1>
      <Suspense fallback={<Skeleton />}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/library/lend">, "searchParams">) {
  const me = await requireAdmin();
  if (!mayUseLibrary(me.roleCode)) return <CannotSee area="library" />;
  // G6: "Lend another book to …": the next book goes to the same borrower.
  const { borrower: wanted } = await searchParams;
  const borrower = typeof wanted === "string" && UUID.test(wanted) ? await loadBorrower(await createClient(), wanted) : null;
  return (
    <>
      {borrower && (
        <p className="mt-3 rounded-xl border border-icci-gold-300 bg-icci-gold-100 px-4 py-3" data-testid="lending-to">
          Lending to <strong dir="auto">{borrower.full_name}</strong>. Scan or type the next book.{" "}
          <Link href="/library/lend" className="font-semibold">
            Someone else
          </Link>
        </p>
      )}
      <ol className="mt-3 list-decimal space-y-1 ps-5">
        <li>Scan the label inside the book with the phone&apos;s Camera app, or type the number below.</li>
        <li>Then pick the borrower and confirm the due date (21 days, at most 3 books each).</li>
      </ol>
      <FindCopyForm purpose="lend" borrowerId={borrower?.id} />
    </>
  );
}
