import { DurableObject } from "cloudflare:workers"

export class Guests extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec("CREATE TABLE IF NOT EXISTS guests (num INTEGER PRIMARY KEY, id TEXT UNIQUE)")
  }
  total(id) {
    if (id) this.sql.exec("INSERT OR IGNORE INTO guests(id) VALUES (?)", id)
    return this.sql.exec("SELECT coalesce(max(num),0) AS n FROM guests").one().n
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname !== '/api/guests') return env.ASSETS.fetch(request)
    let id = null
    if (request.method === 'POST') {
      if (request.headers.get('Origin') !== url.origin) return new Response(null,{status:403})
      const token = request.headers.get('X-Studio-Guest')
      if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(token)) return new Response(null,{status:400})
      id = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('')
    } else if (request.method !== 'GET') return new Response(null,{status:405})
    const total = await env.GUESTS.getByName('sanctum').total(id)
    return Response.json({total},{headers:{'Cache-Control':'no-store'}})
  }
}
