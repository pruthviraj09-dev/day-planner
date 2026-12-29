// Makes the keys for phone reminders: node tools/keys.mjs https://your-planner.vercel.app
// Nothing is saved or sent. Put the output where it says, and keep it private.
import { randomBytes } from 'node:crypto'
import { generateVAPIDKeys } from 'web-push'
const site = process.argv[2]; if (!/^https:\/\/[\w.-]+\/?$/.test(site ?? '')) { console.error('Add the address of your planner: node tools/keys.mjs https://your-planner.vercel.app'); process.exit(1) }
const k = generateVAPIDKeys(), secret = randomBytes(32).toString('hex')
console.log(`1. Vercel > Project > Settings > Environment Variables, then redeploy:

NEXT_PUBLIC_VAPID_PUBLIC_KEY=${k.publicKey}
VAPID_PRIVATE_KEY=${k.privateKey}
REMIND_SECRET=${secret}

2. Supabase > SQL Editor, after both files from supabase/migrations:

delete from vault.secrets where name in ('planner_url', 'planner_secret');
select vault.create_secret('${site.replace(/\/$/, '')}', 'planner_url');
select vault.create_secret('${secret}', 'planner_secret');
`)
