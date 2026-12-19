import Link from "next/link";
import { SINS } from "@/lib/sins";

export default function Home() {
  return (
    <main className="home">
      <header className="hero">
        <h1>The Seven<br />Deadly Sins</h1>
        <p>Each one is waiting in its own private room. Pick one and start talking. Every conversation is kept separately, on this device.</p>
      </header>
      <ul className="sinlist">
        {SINS.map((s) => (
          <li key={s.id} style={{ ["--accent" as string]: s.accent }}>
            <Link href={`/chat/${s.id}`}>
              <span className="sinname">{s.name}</span>
              <span className="sintag">{s.tagline}</span>
              <span className="sinopen">Open DM</span>
            </Link>
          </li>
        ))}
      </ul>
      <footer className="foot">Fictional characters powered by AI. Not advice, and not real.</footer>
    </main>
  );
}
