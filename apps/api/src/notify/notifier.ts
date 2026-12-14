export interface Notifier {
  send(text: string): Promise<void>
}

export function createNotifier(discordWebhookUrl: string | undefined): Notifier {
  if (!discordWebhookUrl) return { send: async (text) => console.log(`[notify] ${text}`) }
  return {
    async send(content) {
      const res = await fetch(discordWebhookUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        // ปิด mention กันชื่อห้องที่มี @everyone ไปแท็กคนทั้งช่อง
        body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
        signal: AbortSignal.timeout(5000),
      })
      // โยน error ให้ outbox ลองใหม่
      if (!res.ok) throw new Error(`discord responded ${res.status}`)
    },
  }
}
