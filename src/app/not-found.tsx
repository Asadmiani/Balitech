import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#06152B] px-4 text-center text-white">
      <h1 className="text-4xl font-bold text-[#38BDF8]">404</h1>
      <p className="mt-2 text-sm text-slate-300">
        The requested BALITECH IT resource could not be found.
      </p>
      <Link
        href="/dashboard"
        className="mt-6 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
      >
        Return to Dashboard
      </Link>
    </div>
  );
}
