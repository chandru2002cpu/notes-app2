import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'

type NoteStatus = 'active' | 'archived' | 'trash'

type Note = {
  id: string
  title: string
  description: string
  tags: string[]
  pinned: boolean
  status: NoteStatus
  createdAt: string
  updatedAt: string
}

type FormState = {
  title: string
  description: string
  tags: string
}

type ViewMode = 'notes' | 'archived' | 'trash'

const STORAGE_KEY = 'notes-app.notes'

const initialForm: FormState = {
  title: '',
  description: '',
  tags: '',
}

const starterNotes: Note[] = [
  {
    id: 'starter-product-plan',
    title: 'Plan weekly product notes',
    description:
      'Capture feature ideas, open questions, and follow-ups from the planning session.',
    tags: ['work', 'planning'],
    pinned: true,
    status: 'active',
    createdAt: new Date('2026-05-21T09:00:00').toISOString(),
    updatedAt: new Date('2026-05-21T09:00:00').toISOString(),
  },
  {
    id: 'starter-reading-list',
    title: 'Reading list',
    description:
      'Review React state patterns and collect examples for a cleaner notes workflow.',
    tags: ['learning'],
    pinned: false,
    status: 'active',
    createdAt: new Date('2026-05-22T11:30:00').toISOString(),
    updatedAt: new Date('2026-05-22T11:30:00').toISOString(),
  },
]

const createId = () => {
  if ('crypto' in window && 'randomUUID' in window.crypto) {
    return window.crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(value))

const parseTags = (value: string) =>
  value
    .split(',')
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean)
    .filter((tag, index, tags) => tags.indexOf(tag) === index)

const loadNotes = () => {
  try {
    const storedNotes = localStorage.getItem(STORAGE_KEY)

    if (!storedNotes) {
      return starterNotes
    }

    const parsedNotes = JSON.parse(storedNotes)

    if (!Array.isArray(parsedNotes)) {
      return starterNotes
    }

    return parsedNotes as Note[]
  } catch {
    return starterNotes
  }
}

function App() {
  const [notes, setNotes] = useState<Note[]>(loadNotes)
  const [form, setForm] = useState<FormState>(initialForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('notes')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedTag, setSelectedTag] = useState('all')
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes))
  }, [notes])

  const selectedNote = useMemo(
    () => notes.find((note) => note.id === selectedNoteId) ?? null,
    [notes, selectedNoteId],
  )

  const tagOptions = useMemo(
    () =>
      Array.from(new Set(notes.flatMap((note) => note.tags))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [notes],
  )

  const counts = useMemo(
    () => ({
      notes: notes.filter((note) => note.status === 'active').length,
      archived: notes.filter((note) => note.status === 'archived').length,
      trash: notes.filter((note) => note.status === 'trash').length,
    }),
    [notes],
  )

  const visibleNotes = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()
    const status: NoteStatus = viewMode === 'notes' ? 'active' : viewMode

    return notes
      .filter((note) => note.status === status)
      .filter((note) => {
        const matchesSearch =
          !normalizedSearch ||
          note.title.toLowerCase().includes(normalizedSearch) ||
          note.description.toLowerCase().includes(normalizedSearch) ||
          note.tags.some((tag) => tag.includes(normalizedSearch))
        const matchesTag = selectedTag === 'all' || note.tags.includes(selectedTag)

        return matchesSearch && matchesTag
      })
      .sort((first, second) => {
        if (first.pinned !== second.pinned) {
          return first.pinned ? -1 : 1
        }

        return (
          new Date(second.updatedAt).getTime() -
          new Date(first.updatedAt).getTime()
        )
      })
  }, [notes, searchTerm, selectedTag, viewMode])

  const editingNote = editingId
    ? notes.find((note) => note.id === editingId) ?? null
    : null

  const resetForm = () => {
    setForm(initialForm)
    setEditingId(null)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const title = form.title.trim()
    const description = form.description.trim()

    if (!title || !description) {
      return
    }

    const now = new Date().toISOString()
    const tags = parseTags(form.tags)

    if (editingId) {
      setNotes((currentNotes) =>
        currentNotes.map((note) =>
          note.id === editingId
            ? {
                ...note,
                title,
                description,
                tags,
                updatedAt: now,
              }
            : note,
        ),
      )
    } else {
      setNotes((currentNotes) => [
        {
          id: createId(),
          title,
          description,
          tags,
          pinned: false,
          status: 'active',
          createdAt: now,
          updatedAt: now,
        },
        ...currentNotes,
      ])
      setViewMode('notes')
    }

    resetForm()
  }

  const handleEdit = (note: Note) => {
    setEditingId(note.id)
    setForm({
      title: note.title,
      description: note.description,
      tags: note.tags.join(', '),
    })
    setViewMode(note.status === 'active' ? 'notes' : note.status)
    setSelectedNoteId(null)
  }

  const updateNote = (id: string, updates: Partial<Note>) => {
    setNotes((currentNotes) =>
      currentNotes.map((note) =>
        note.id === id
          ? { ...note, ...updates, updatedAt: new Date().toISOString() }
          : note,
      ),
    )
  }

  const moveToTrash = (id: string) => {
    updateNote(id, { status: 'trash', pinned: false })
    setSelectedNoteId(null)
  }

  const permanentlyDelete = (id: string) => {
    setNotes((currentNotes) => currentNotes.filter((note) => note.id !== id))
    setSelectedNoteId(null)

    if (editingId === id) {
      resetForm()
    }
  }

  const clearTrash = () => {
    setNotes((currentNotes) =>
      currentNotes.filter((note) => note.status !== 'trash'),
    )
    setSelectedNoteId(null)
  }

  const viewTabs: { id: ViewMode; label: string; count: number }[] = [
    { id: 'notes', label: 'Notes', count: counts.notes },
    { id: 'archived', label: 'Archive', count: counts.archived },
    { id: 'trash', label: 'Trash', count: counts.trash },
  ]

  return (
    <main className="min-h-screen bg-[#eef1f5] text-zinc-950">
      <section className="border-b border-zinc-900 bg-[#111113] text-white shadow-[0_24px_70px_rgba(17,17,19,0.22)]">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-5 py-7 md:px-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase text-cyan-300">
              Notes App
            </p>
            <h1 className="mt-2 text-4xl font-bold text-white">
              Organize ideas before they drift.
            </h1>
            <p className="mt-3 text-base leading-7 text-zinc-300">
              Create notes, add tags, pin what matters, archive what is done,
              and recover anything sent to trash.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-lg border border-white/10 `bg-white/[0.06] p-3 shadow-[0_20px_45px_rgba(0,0,0,0.2)]">
            <Stat label="Active" value={counts.notes} />
            <Stat label="Archived" value={counts.archived} />
            <Stat label="Trash" value={counts.trash} />
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-7xl gap-6 px-5 py-8 md:px-8 lg:grid-cols-[380px_1fr]">
        <aside className="h-fit rounded-lg border border-zinc-200 bg-white p-5 shadow-[0_20px_45px_rgba(24,24,27,0.08)] lg:sticky lg:top-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-zinc-950">
                {editingNote ? 'Edit note' : 'New note'}
              </h2>
              <p className="text-sm text-zinc-500">
                {editingNote ? 'Update the selected note.' : 'Capture a thought.'}
              </p>
            </div>
            {editingNote ? (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-md border border-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
              >
                Cancel
              </button>
            ) : null}
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <label className="block">
              <span className="text-sm font-medium text-zinc-700">Title</span>
              <input
                value={form.title}
                onChange={(event) =>
                  setForm((currentForm) => ({
                    ...currentForm,
                    title: event.target.value,
                  }))
                }
                placeholder="Project ideas"
                className="mt-2 w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-3 text-base outline-none transition placeholder:text-zinc-400 focus:border-cyan-600 focus:bg-white focus:ring-4 focus:ring-cyan-100"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-zinc-700">
                Description
              </span>
              <textarea
                value={form.description}
                onChange={(event) =>
                  setForm((currentForm) => ({
                    ...currentForm,
                    description: event.target.value,
                  }))
                }
                placeholder="Write the details here..."
                rows={7}
                className="mt-2 w-full resize-none rounded-md border border-zinc-200 bg-zinc-50 px-3 py-3 text-base leading-6 outline-none transition placeholder:text-zinc-400 focus:border-cyan-600 focus:bg-white focus:ring-4 focus:ring-cyan-100"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-zinc-700">Tags</span>
              <input
                value={form.tags}
                onChange={(event) =>
                  setForm((currentForm) => ({
                    ...currentForm,
                    tags: event.target.value,
                  }))
                }
                placeholder="work, design, ideas"
                className="mt-2 w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-3 text-base outline-none transition placeholder:text-zinc-400 focus:border-cyan-600 focus:bg-white focus:ring-4 focus:ring-cyan-100"
              />
            </label>

            <button
              type="submit"
              className="w-full rounded-md bg-[#0f766e] px-4 py-3 text-base font-semibold text-white shadow-[0_14px_30px_rgba(15,118,110,0.22)] transition hover:bg-[#115e59] focus:outline-none focus:ring-4 focus:ring-cyan-100"
            >
              {editingNote ? 'Save changes' : 'Create note'}
            </button>
          </form>
        </aside>

        <section className="min-w-0">
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-[0_18px_40px_rgba(24,24,27,0.07)]">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div
                className="grid rounded-lg border border-zinc-900 bg-zinc-950 p-1 sm:inline-grid sm:grid-cols-3"
                role="tablist"
                aria-label="Note sections"
              >
                {viewTabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewMode(tab.id)}
                    className={`rounded-md px-4 py-2 text-sm font-semibold transition ${
                      viewMode === tab.id
                        ? 'bg-white text-zinc-950 shadow-sm'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-3 md:flex-row">
                <label className="min-w-0 md:w-72">
                  <span className="sr-only">Search notes</span>
                  <input
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Search title, content, or tag"
                    className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2.5 text-sm shadow-sm outline-none transition placeholder:text-zinc-400 focus:border-cyan-600 focus:ring-4 focus:ring-cyan-100"
                  />
                </label>

                <label className="md:w-52">
                  <span className="sr-only">Filter by tag</span>
                  <select
                    value={selectedTag}
                    onChange={(event) => setSelectedTag(event.target.value)}
                    className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2.5 text-sm font-medium shadow-sm outline-none transition focus:border-cyan-600 focus:ring-4 focus:ring-cyan-100"
                  >
                    <option value="all">All tags</option>
                    {tagOptions.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {viewMode === 'trash' && counts.trash > 0 ? (
              <div className="mt-4 flex flex-col justify-between gap-3 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 shadow-sm sm:flex-row sm:items-center">
                <span>Trash notes can be restored or removed forever.</span>
                <button
                  type="button"
                  onClick={clearTrash}
                  className="rounded-md bg-rose-700 px-3 py-2 font-semibold text-white transition hover:bg-rose-800 focus:outline-none focus:ring-4 focus:ring-rose-100"
                >
                  Empty trash
                </button>
              </div>
            ) : null}
          </div>

          {visibleNotes.length > 0 ? (
            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visibleNotes.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  onArchive={() => updateNote(note.id, { status: 'archived' })}
                  onDelete={() => moveToTrash(note.id)}
                  onEdit={() => handleEdit(note)}
                  onOpen={() => setSelectedNoteId(note.id)}
                  onPermanentDelete={() => permanentlyDelete(note.id)}
                  onPin={() => updateNote(note.id, { pinned: !note.pinned })}
                  onRestore={() => updateNote(note.id, { status: 'active' })}
                  onUnarchive={() => updateNote(note.id, { status: 'active' })}
                />
              ))}
            </div>
          ) : (
            <EmptyState viewMode={viewMode} />
          )}
        </section>
      </section>

      {selectedNote ? (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-zinc-950/65 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="note-detail-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-lg border border-white/40 bg-white shadow-[0_30px_90px_rgba(0,0,0,0.35)]">
            <div className="border-b border-zinc-200 bg-zinc-50 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="mb-3 flex flex-wrap gap-2">
                    {selectedNote.pinned ? (
                      <span className="rounded-md bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                        Pinned
                      </span>
                    ) : null}
                    <span className="rounded-md bg-white px-2 py-1 text-xs font-semibold capitalize text-zinc-700 ring-1 ring-inset ring-zinc-200">
                      {selectedNote.status}
                    </span>
                  </div>
                  <h2
                    id="note-detail-title"
                    className="`break-words text-2xl font-bold text-zinc-950"
                  >
                    {selectedNote.title}
                  </h2>
                  <p className="mt-2 text-sm text-zinc-500">
                    Updated {formatDate(selectedNote.updatedAt)}
                  </p>
                </div>

                <button
                  type="button"
                  aria-label="Close note details"
                  onClick={() => setSelectedNoteId(null)}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950"
                >
                  <CloseIcon />
                </button>
              </div>
            </div>

            <div className="space-y-5 p-5">
              <p className="whitespace-pre-wrap `break-words text-base leading-7 text-zinc-700">
                {selectedNote.description}
              </p>

              {selectedNote.tags.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {selectedNote.tags.map((tag) => (
                    <Tag key={tag} label={tag} />
                  ))}
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2 border-t border-zinc-200 pt-5">
                <button
                  type="button"
                  onClick={() => handleEdit(selectedNote)}
                  className="rounded-md border border-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
                >
                  Edit
                </button>

                {selectedNote.status !== 'trash' ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        updateNote(selectedNote.id, {
                          pinned: !selectedNote.pinned,
                        })
                      }
                      className="rounded-md border border-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
                    >
                      {selectedNote.pinned ? 'Unpin' : 'Pin'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        selectedNote.status === 'archived'
                          ? updateNote(selectedNote.id, { status: 'active' })
                          : updateNote(selectedNote.id, { status: 'archived' })
                      }
                      className="rounded-md border border-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
                    >
                      {selectedNote.status === 'archived'
                        ? 'Unarchive'
                        : 'Archive'}
                    </button>
                    <button
                      type="button"
                      onClick={() => moveToTrash(selectedNote.id)}
                      className="rounded-md border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
                    >
                      Move to trash
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        updateNote(selectedNote.id, { status: 'active' })
                      }
                      className="rounded-md border border-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => permanentlyDelete(selectedNote.id)}
                      className="rounded-md bg-rose-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-rose-800"
                    >
                      Delete forever
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-20 text-center">
      <p className="text-2xl font-bold text-white">{value}</p>
      <p className="text-xs font-semibold uppercase text-zinc-400">
        {label}
      </p>
    </div>
  )
}

function NoteCard({
  note,
  onArchive,
  onDelete,
  onEdit,
  onOpen,
  onPermanentDelete,
  onPin,
  onRestore,
  onUnarchive,
}: {
  note: Note
  onArchive: () => void
  onDelete: () => void
  onEdit: () => void
  onOpen: () => void
  onPermanentDelete: () => void
  onPin: () => void
  onRestore: () => void
  onUnarchive: () => void
}) {
  return (
    <article
      className={`flex min-h-72 flex-col rounded-lg border p-4 shadow-[0_18px_35px_rgba(24,24,27,0.08)] transition hover:-translate-y-1 hover:shadow-[0_24px_55px_rgba(24,24,27,0.12)] ${
        note.pinned
          ? 'border-amber-300 bg-[#fffdf5]'
          : 'border-zinc-200 bg-white hover:border-zinc-300'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap gap-2">
            {note.pinned ? (
              <span className="rounded-md bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                Pinned
              </span>
            ) : null}
            <span className="rounded-md bg-zinc-100 px-2 py-1 text-xs font-semibold text-zinc-600 ring-1 ring-inset ring-zinc-200">
              {formatDate(note.updatedAt)}
            </span>
          </div>
          <h3 className="`break-words text-xl font-bold leading-7 text-zinc-950">
            {note.title}
          </h3>
        </div>

        {note.status !== 'trash' ? (
          <IconButton
            label={note.pinned ? 'Unpin note' : 'Pin note'}
            onClick={onPin}
          >
            <PinIcon active={note.pinned} />
          </IconButton>
        ) : null}
      </div>

      <p className="mt-3 line-clamp-5 whitespace-pre-wrap `break-words text-sm leading-6 text-zinc-600">
        {note.description}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {note.tags.length > 0 ? (
          note.tags.map((tag) => <Tag key={tag} label={tag} />)
        ) : (
          <span className="text-sm text-zinc-400">No tags</span>
        )}
      </div>

      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        <button
          type="button"
          onClick={onOpen}
          className="rounded-md bg-zinc-950 px-3 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800 focus:outline-none focus:ring-4 focus:ring-zinc-200"
        >
          View
        </button>

        {note.status !== 'trash' ? (
          <>
            <button
              type="button"
              onClick={onEdit}
              className="rounded-md border border-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={note.status === 'archived' ? onUnarchive : onArchive}
              className="rounded-md border border-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
            >
              {note.status === 'archived' ? 'Unarchive' : 'Archive'}
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="rounded-md border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
            >
              Trash
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onRestore}
              className="rounded-md border border-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
            >
              Restore
            </button>
            <button
              type="button"
              onClick={onPermanentDelete}
              className="rounded-md bg-rose-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-rose-800"
            >
              Delete forever
            </button>
          </>
        )}
      </div>
    </article>
  )
}

function Tag({ label }: { label: string }) {
  return (
    <span className="rounded-md bg-cyan-50 px-2.5 py-1 text-xs font-semibold text-cyan-800 ring-1 ring-inset ring-cyan-100">
      #{label}
    </span>
  )
}

function EmptyState({ viewMode }: { viewMode: ViewMode }) {
  const copy = {
    notes: {
      title: 'No notes found',
      description: 'Create a note or adjust the search and tag filters.',
    },
    archived: {
      title: 'Archive is empty',
      description: 'Archived notes will appear here when you move them out of view.',
    },
    trash: {
      title: 'Trash is empty',
      description: 'Deleted notes will wait here until you restore or remove them.',
    },
  }

  return (
    <div className="mt-6 rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center shadow-[0_18px_40px_rgba(24,24,27,0.06)]">
      <h3 className="text-xl font-bold text-zinc-950">{copy[viewMode].title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500">
        {copy[viewMode].description}
      </p>
    </div>
  )
}

function IconButton({
  children,
  label,
  onClick,
}: {
  children: ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-zinc-200 bg-white text-zinc-600 transition hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950"
    >
      {children}
    </button>
  )
}

function PinIcon({ active }: { active: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className="h-5 w-5"
      fill={active ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="m14 4 6 6-3 1-4 4v5l-2 2-2-7-7-2 2-2h5l4-4z" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  )
}

export default App
