import Link from "next/link";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/posts", label: "Leads & bài viết" },
  { href: "/groups", label: "Nhóm Facebook" },
  { href: "/settings", label: "Cấu hình" },
];

export default function AppNav() {
  return (
    <nav className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-3 sm:px-8">
      <Link href="/" className="mr-3 font-bold tracking-tight text-slate-900">
        Lead Finder
      </Link>
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

