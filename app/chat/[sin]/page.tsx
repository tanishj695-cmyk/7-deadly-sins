import { notFound } from "next/navigation";
import { SINS, getSin } from "@/lib/sins";
import Chat from "@/components/Chat";

export function generateStaticParams() {
  return SINS.map((s) => ({ sin: s.id }));
}

export default async function ChatPage({ params }: { params: Promise<{ sin: string }> }) {
  const { sin: id } = await params;
  const sin = getSin(id);
  if (!sin) notFound();
  return <Chat sin={{ id: sin.id, name: sin.name, tagline: sin.tagline, accent: sin.accent, opener: sin.opener }} />;
}
