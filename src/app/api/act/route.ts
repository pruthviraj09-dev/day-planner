/** A button on a reminder was tapped. The phone has no sign-in at that moment, so the random number of the reminder is what counts. */
export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return Response.json({ error: 'No account is set up. See the README.' }, { status: 503 })
  const text = await req.text(); let b: any; try { b = text.length < 500 ? JSON.parse(text) : null } catch { b = null }
  if (typeof b?.token !== 'string' || !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(b.token) || !['done', 'skip', 'none', 'later'].includes(b.act)) return Response.json({ error: 'not a reminder' }, { status: 400 })
  try {
    const r = await fetch(`${url}/rest/v1/rpc/reminder_act`, { method: 'POST', headers: { apikey: key, 'content-type': 'application/json' }, body: JSON.stringify({ p_token: b.token, p_act: b.act }), signal: AbortSignal.timeout(10_000) })
    return Response.json({ ok: r.ok && await r.json() === true }, { status: r.ok ? 200 : 502 })
  } catch { return Response.json({ ok: false }, { status: 502 }) }
}
