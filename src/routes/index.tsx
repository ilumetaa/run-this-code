import { createFileRoute } from "@tanstack/react-router";
import CoinrootGame from "@/components/CoinrootGame";

const description =
  "Grow an endless pixel-art fortune, unlock branching upgrades, and build your own Coinroot skill tree.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "COINROOT — Endless Pixel-Art Skill Tree" },
      { name: "description", content: description },
      { property: "og:title", content: "COINROOT — Endless Pixel-Art Skill Tree" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <CoinrootGame />;
}
