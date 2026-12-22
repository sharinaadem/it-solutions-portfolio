import Link from "next/link";

export default function NotFound() {
  return (
    <main className="column" style={{ padding: "30vh 24px", textAlign: "center" }}>
      <h1 style={{ font: "400 24px/1.3 var(--font-head), Georgia, serif" }}>This page doesn’t exist</h1>
      <p style={{ margin: "10px 0 20px", color: "var(--soft)" }}>The link may be old or mistyped.</p>
      <Link href="/" style={{ textDecoration: "underline", textUnderlineOffset: 6 }}>Go to the home page</Link>
    </main>
  );
}
