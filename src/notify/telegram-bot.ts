import { latestSnapshots } from "../storage/snapshots.js";

export async function sendTelegramDigest(botToken: string, chatId: string): Promise<void> {
  const snapshots = latestSnapshots() as {
    platform: string;
    account: string;
    metric: string;
    value: number;
  }[];

  const lines = snapshots.map(
    (s) => `${s.platform}/${s.account} — ${s.metric}: ${s.value}`
  );
  const text = lines.length > 0 ? lines.join("\n") : "No snapshots recorded yet.";

  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text }),
  });

  if (!res.ok) {
    throw new Error(`Failed to send Telegram digest: ${res.status} ${await res.text()}`);
  }
}
