import { booking, formatBaht, formatDateTime, resource, tokenPair } from '@slotify/shared'
import { chmod, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { createClient, type TokenStore } from './client'

const directory = join(homedir(), '.config', 'slotify')
const file = join(directory, 'tokens.json')

const store: TokenStore = {
  async load() {
    const text = await readFile(file, 'utf8').catch(() => undefined)
    return text ? tokenPair.parse(JSON.parse(text)) : undefined
  },
  async save(tokens) {
    if (!tokens) return rm(file, { force: true })
    await mkdir(directory, { recursive: true, mode: 0o700 })
    await writeFile(file, JSON.stringify(tokens), { mode: 0o600 })
    await chmod(file, 0o600)
  },
}

/** อ่านรหัสผ่านโดยไม่แสดงบนจอ */
async function askPassword() {
  if (process.env.SLOTIFY_PASSWORD) return process.env.SLOTIFY_PASSWORD
  process.stdout.write('password: ')
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() })
  const prompt = createInterface({ input: process.stdin, output: silent, terminal: true })
  const password = await prompt.question('')
  prompt.close()
  process.stdout.write('\n')
  return password
}

/** เวลาที่ไม่ระบุ timezone ถือเป็นเวลาไทย */
const thaiTime = (value: string) => new Date(/[Z+]/.test(value) ? value : `${value}+07:00`).toISOString()

const client = createClient(process.env.SLOTIFY_URL ?? 'http://127.0.0.1:3000', store)
const [command, ...args] = process.argv.slice(2)

const commands: Record<string, () => Promise<void>> = {
  async login() {
    if (!args[0]) throw new Error('usage: login <email>')
    await client.login(args[0], await askPassword())
    console.log('signed in')
  },
  async logout() {
    await client.logout()
    console.log('signed out')
  },
  async rooms() {
    for (const r of resource.array().parse(await client.request('/api/resources'))) {
      console.log(`${r.id}  ${r.name}  ${formatBaht(r.baseHourlyRate)}/ชม.`)
    }
  },
  async bookings() {
    for (const b of booking.array().parse(await client.request('/api/bookings'))) {
      console.log(`${formatDateTime(b.startsAt)}  ${b.resourceName}  ${b.status}  ${formatBaht(b.invoice.total)}`)
    }
  },
  async book() {
    const [resourceId, start, end] = args
    if (!resourceId || !start || !end) throw new Error('usage: book <roomId> <start> <end>')
    const made = booking.parse(await client.request('/api/bookings', { resourceId, startsAt: thaiTime(start), endsAt: thaiTime(end) }))
    console.log(`booked ${made.resourceName} ${formatDateTime(made.startsAt)} ${formatBaht(made.invoice.total)}, pay before ${formatDateTime(made.dueAt)}`)
  },
}

try {
  const run = commands[command ?? '']
  if (!run) throw new Error(`commands: ${Object.keys(commands).join(', ')}`)
  await run()
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
}
