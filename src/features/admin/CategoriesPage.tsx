import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ImagePlus, Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { imageUrl } from '@/lib/images'
import { usePageMeta } from '@/lib/seo'
import { getSupabase } from '@/lib/supabase'
import { errorText } from './session'
import { Card, inputClass, Notice, PageTitle, Spinner, StatusPill } from './ui'

interface Cat {
  id: string
  slug: string
  name: string
  description: string
  banner_path: string | null
  sort_order: number
  is_active: boolean
}
interface Opt {
  id: string
  option_group: string
  value: string
  label: string
  sort_order: number
  is_active: boolean
}

const GROUP_LABEL: Record<string, string> = { purity: 'Purity', occasion: 'Occasions', gender: 'For', finish: 'Finishes', metal: 'Metals' }
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

async function uploadBanner(file: File, slug: string): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / bitmap.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.82))
  if (!blob) throw new Error('Could not convert the photo.')
  const path = `categories/${slug}-${Date.now()}.webp`
  const { error } = await getSupabase().storage.from('site').upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000' })
  if (error) throw error
  return path
}

function CategoryRow({ cat, onChange }: { cat: Cat; onChange: (msg: { kind: 'error' | 'success'; text: string }) => void }) {
  const [draft, setDraft] = useState(cat)
  const [busy, setBusy] = useState(false)
  const dirty = JSON.stringify(draft) !== JSON.stringify(cat)
  const save = async (patch: Partial<Cat> = {}) => {
    setBusy(true)
    const next = { ...draft, ...patch }
    const { error } = await getSupabase()
      .from('categories')
      .update({ name: next.name.trim(), description: next.description.trim(), sort_order: next.sort_order, is_active: next.is_active, banner_path: next.banner_path })
      .eq('id', cat.id)
    setBusy(false)
    onChange(error ? { kind: 'error', text: errorText(error) } : { kind: 'success', text: `Saved ${next.name}.` })
  }
  return (
    <li className="grid gap-3 py-4 md:grid-cols-[96px_1fr_auto]">
      <label className="relative block aspect-[4/3] w-24 cursor-pointer overflow-hidden rounded bg-ivory" title="Change photo">
        {cat.banner_path ? <img src={imageUrl(cat.banner_path, 'site')} alt="" className="size-full object-cover" /> : <ImagePlus className="m-auto mt-6 size-6 text-ink-muted" />}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            try {
              setBusy(true)
              const path = await uploadBanner(f, cat.slug)
              await save({ banner_path: path })
            } catch (err) {
              onChange({ kind: 'error', text: errorText(err) })
              setBusy(false)
            }
          }}
        />
      </label>
      <div className="grid gap-2 sm:grid-cols-[1fr_90px]">
        <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={inputClass} aria-label="Category name" />
        <input type="number" value={draft.sort_order} onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value) })} className={inputClass} aria-label="Position" title="Position in menu" />
        <input value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className={`${inputClass} sm:col-span-2`} aria-label="Short description" />
        <p className="text-xs text-ink-muted sm:col-span-2">/collections/{cat.slug}</p>
      </div>
      <div className="flex items-start gap-2">
        <label className="flex h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={draft.is_active} onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })} className="size-5 accent-brand" />
          In menu
        </label>
        <Button variant="outline" disabled={busy || !dirty} onClick={() => save()}>
          Save
        </Button>
      </div>
    </li>
  )
}

export function CategoriesPage() {
  const qc = useQueryClient()
  const [message, setMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null)
  const [newCat, setNewCat] = useState('')
  const [newOpt, setNewOpt] = useState<Record<string, string>>({})
  const query = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => {
      const sb = getSupabase()
      const [c, o] = await Promise.all([
        sb.from('categories').select('id, slug, name, description, banner_path, sort_order, is_active').order('sort_order'),
        sb.from('filter_options').select('id, option_group, value, label, sort_order, is_active').order('sort_order'),
      ])
      if (c.error) throw c.error
      if (o.error) throw o.error
      return { cats: (c.data ?? []) as Cat[], opts: (o.data ?? []) as Opt[] }
    },
  })
  usePageMeta('Categories')
  const changed = (m: { kind: 'error' | 'success'; text: string }) => {
    setMessage(m)
    qc.invalidateQueries({ queryKey: ['admin-categories'] })
    qc.invalidateQueries({ queryKey: ['categories'] })
    qc.invalidateQueries({ queryKey: ['filter-options'] })
  }

  if (query.isPending) return <Spinner />
  const { cats = [], opts = [] } = query.data ?? {}

  return (
    <>
      <PageTitle title="Categories & filters" subtitle="The menu on the website, and the choices shoppers can filter by." />
      {message && (
        <div className="mb-4">
          <Notice kind={message.kind}>{message.text}</Notice>
        </div>
      )}
      <Card>
        <h2 className="font-sans text-base font-semibold">Categories</h2>
        <ul className="divide-y divide-line">
          {cats.map((c) => (
            <CategoryRow key={`${c.id}-${c.banner_path}`} cat={c} onChange={changed} />
          ))}
        </ul>
        <form
          className="mt-3 flex gap-2 border-t border-line pt-4"
          onSubmit={async (e) => {
            e.preventDefault()
            const name = newCat.trim()
            if (name.length < 2) return
            const { error } = await getSupabase()
              .from('categories')
              .insert({ name, slug: slugify(name), sort_order: (cats.at(-1)?.sort_order ?? 0) + 10 })
            if (!error) setNewCat('')
            changed(error ? { kind: 'error', text: errorText(error) } : { kind: 'success', text: `Added ${name}.` })
          }}
        >
          <input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="New category name, e.g. Nose pins" className={inputClass} />
          <Button type="submit" variant="outline" className="h-11">
            <Plus className="size-4" /> Add
          </Button>
        </form>
      </Card>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {['purity', 'occasion', 'gender', 'finish'].map((g) => (
          <Card key={g}>
            <h2 className="mb-2 font-sans text-base font-semibold">{GROUP_LABEL[g]}</h2>
            <ul className="divide-y divide-line">
              {opts
                .filter((o) => o.option_group === g)
                .map((o) => (
                  <li key={o.id} className="flex items-center gap-2 py-2">
                    <input
                      defaultValue={o.label}
                      aria-label={`${GROUP_LABEL[g]} label`}
                      onBlur={async (e) => {
                        const label = e.target.value.trim()
                        if (!label || label === o.label) return
                        const { error } = await getSupabase().from('filter_options').update({ label }).eq('id', o.id)
                        changed(error ? { kind: 'error', text: errorText(error) } : { kind: 'success', text: `Renamed to ${label}.` })
                      }}
                      className={inputClass}
                    />
                    <label className="flex shrink-0 items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={o.is_active}
                        onChange={async (e) => {
                          const { error } = await getSupabase().from('filter_options').update({ is_active: e.target.checked }).eq('id', o.id)
                          changed(error ? { kind: 'error', text: errorText(error) } : { kind: 'success', text: 'Saved.' })
                        }}
                        className="size-5 accent-brand"
                      />
                      Show
                    </label>
                    {!o.is_active && <StatusPill tone="grey">Hidden</StatusPill>}
                  </li>
                ))}
            </ul>
            <form
              className="mt-2 flex gap-2"
              onSubmit={async (e) => {
                e.preventDefault()
                const label = (newOpt[g] ?? '').trim()
                if (label.length < 2) return
                const last = opts.filter((o) => o.option_group === g).at(-1)
                const { error } = await getSupabase()
                  .from('filter_options')
                  .insert({ option_group: g, label, value: slugify(label), sort_order: (last?.sort_order ?? 0) + 10 })
                if (!error) setNewOpt({ ...newOpt, [g]: '' })
                changed(error ? { kind: 'error', text: errorText(error) } : { kind: 'success', text: `Added ${label}.` })
              }}
            >
              <input value={newOpt[g] ?? ''} onChange={(e) => setNewOpt({ ...newOpt, [g]: e.target.value })} placeholder="Add new…" className={inputClass} />
              <Button type="submit" variant="outline" className="h-11">
                Add
              </Button>
            </form>
          </Card>
        ))}
      </div>
    </>
  )
}
