import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { build } = createRequire(require.resolve('vite/package.json'))('esbuild')
const { outputFiles: [bundle] } = await build({
  entryPoints: [fileURLToPath(new URL('../src/main/account.ts', import.meta.url))],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  define: {
    __FUJIAN_SUPABASE_URL__: '"https://sync.invalid"',
    __FUJIAN_SUPABASE_PUBLISHABLE_KEY__: '"test-key"'
  },
  plugins: [{
    name: 'mock-cloud-and-electron',
    setup(plugin) {
      plugin.onResolve({ filter: /^(electron|@supabase\/supabase-js)$/ }, ({ path }) => ({ path, namespace: 'mock' }))
      plugin.onLoad({ filter: /.*/, namespace: 'mock' }, ({ path }) => ({
        contents: path === 'electron'
          ? 'export const safeStorage = { isEncryptionAvailable: () => false }; export const net = {};'
          : 'export const createClient = () => globalThis.fujianTestCloud;'
      }))
    }
  }]
})
const { AccountService } = await import(`data:text/javascript;base64,${Buffer.from(bundle.text).toString('base64')}`)

const createdAt = '2026-01-01T00:00:00.000Z'
const archivedAt = '2026-01-01T00:00:01.000Z'
const restoredAt = '2026-01-01T00:00:02.000Z'
const remoteAt = '2026-01-01T00:00:03.000Z'

for (const collection of ['tasks', 'notes']) {
  test(`undo survives an in-flight ${collection} archive and synchronizes again`, { timeout: 5000 }, async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'fujian-sync-test-'))
    const uploading = Promise.withResolvers()
    const finishArchiveUpload = Promise.withResolvers()
    let service
    let inFlight
    const baseItem = { id: 'item', title: 'Local title', important: false, urgent: false, createdAt, updatedAt: createdAt, archivedAt: null }
    let items = [{ ...baseItem, ...(collection === 'tasks' ? { note: '', focusMs: 0 } : { content: '', keywords: [], titleAuto: false }) }]
    let remote = {
      id: baseItem.id, title: baseItem.title, important: false, urgent: false,
      created_at: createdAt, updated_at: createdAt, archived_at: null, deleted_at: null,
      ...(collection === 'tasks' ? { note: '', focus_ms: 0 } : { content: '', keywords: [], title_auto: false })
    }
    let uploads = 0
    globalThis.fujianTestCloud = {
      auth: {
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        getSession: async () => ({ data: { session: { user: { id: 'user' } } } })
      },
      from(table) {
        return {
          select: () => ({ order: async () => ({ data: table === collection ? [{ ...remote }] : [], error: null }) }),
          async upsert(rows) {
            assert.equal(table, collection)
            assert.equal(rows.length, 1)
            uploads += 1
            if (uploads === 1) {
              assert.equal(rows[0].archived_at, archivedAt)
              uploading.resolve()
              await finishArchiveUpload.promise
              remote = { ...remote, ...rows[0], title: 'Title from another device', updated_at: remoteAt }
            } else {
              assert.equal(rows[0].archived_at, null)
              assert.equal(rows[0].title, 'Title from another device')
              remote = { ...remote, ...rows[0], updated_at: '2026-01-01T00:00:04.000Z' }
            }
            return { error: null }
          }
        }
      }
    }

    const appliedArchiveTimes = []
    const replaceItems = (next) => {
      items = next
      appliedArchiveTimes.push(next[0]?.archivedAt)
    }
    const readState = async () => JSON.parse(await readFile(join(dataDir, 'cloud-sync.json'), 'utf8'))
    const pendingKey = collection === 'tasks' ? 'pendingTaskArchiveChanges' : 'pendingNoteArchiveChanges'
    try {
      service = new AccountService({
        dataDir, getLanguage: () => 'en',
        getTasks: () => collection === 'tasks' ? items : [], setTasks: replaceItems,
        getNotes: () => collection === 'notes' ? items : [], setNotes: replaceItems,
        onStateChanged() {}
      })
      await service.initialize()
      const localSave = collection === 'tasks' ? service.taskLocalSave.bind(service) : service.notesLocalSave.bind(service)
      const changeArchive = (value, updatedAt) => {
        const previous = items
        items = [{ ...items[0], archivedAt: value, updatedAt }]
        localSave(previous, items)
      }

      changeArchive(archivedAt, archivedAt)
      inFlight = service.syncNow()
      await uploading.promise
      changeArchive(null, restoredAt)
      assert.deepEqual((await readState())[pendingKey], ['item'])
      finishArchiveUpload.resolve()
      assert.deepEqual(await inFlight, { ok: true })
      assert.equal(items[0].archivedAt, null)

      for (let attempt = 0; attempt < 80 && items[0].title !== 'Title from another device'; attempt += 1) {
        await delay(25)
      }
      assert.equal(items[0].title, 'Title from another device')
      assert.equal(items[0].archivedAt, null)
      assert.equal(remote.archived_at, null)
      assert.equal(uploads, 2)
      assert.ok(appliedArchiveTimes.every((value) => value === null))
      assert.deepEqual((await readState())[pendingKey], [])
    } finally {
      finishArchiveUpload.resolve()
      await inFlight
      service?.dispose()
      delete globalThis.fujianTestCloud
      await rm(dataDir, { recursive: true, force: true })
    }
  })
}
