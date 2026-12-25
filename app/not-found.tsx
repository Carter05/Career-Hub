import Link from "next/link";
export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-24 sm:px-8">
      <p className="kicker">Page not found</p>
      <h1 className="mt-2 text-[2.4rem]">That page has moved or never existed.</h1>
      <p className="mt-4"><Link href="/">Go to the research home</Link> or <Link href="/credit/">the credit work</Link>.</p>
    </div>
  );
}
