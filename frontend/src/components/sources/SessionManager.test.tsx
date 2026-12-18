import type { ReactNode } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { SessionManager } from './SessionManager'
import type { BaseChatSession } from '@/lib/types/api'

// useTranslation is mocked globally in setup.ts (t returns the key string).
vi.mock('@/lib/hooks/use-models', () => ({
  useModels: () => ({ data: [] }),
}))

// Radix's ScrollArea needs ResizeObserver/layout jsdom does not provide; the
// regression here is the flex/min-h-0 class chain SessionManager passes down,
// so render a plain stand-in that carries the className through.
vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({
    children,
    className,
  }: {
    children: ReactNode
    className?: string
  }) => (
    <div data-testid="session-scroll-area" className={className}>
      {children}
    </div>
  ),
}))

const makeSessions = (count: number): BaseChatSession[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `session:${i}`,
    title: `Session ${i}`,
    created: '2026-12-16T00:00:00Z',
    updated: '2026-12-16T00:00:00Z',
    message_count: 1,
    model_override: null,
  }))

const renderManager = (
  sessions: BaseChatSession[],
  handlers: {
    onCreateSession?: (title: string) => void
    onUpdateSession?: (id: string, title: string) => void
  } = {}
) =>
  render(
    <SessionManager
      sessions={sessions}
      currentSessionId={null}
      onCreateSession={handlers.onCreateSession ?? vi.fn()}
      onSelectSession={vi.fn()}
      onUpdateSession={handlers.onUpdateSession ?? vi.fn()}
      onDeleteSession={vi.fn()}
      loadingSessions={false}
    />
  )

describe('SessionManager dialog scrolling', () => {
  it('keeps the header reachable and bounds the list with a shrinkable flex chain', () => {
    const sessions = makeSessions(30)
    const { container } = renderManager(sessions)

    // Header (with the new-session button) stays in the card above the list.
    expect(screen.getByText('chat.sessions')).toBeInTheDocument()
    expect(screen.getByText('Session 29')).toBeInTheDocument()

    // The card is height-bounded by the viewport...
    const card = container.querySelector('[data-slot="card"]')
    expect(card?.className).toContain('max-h-[85vh]')

    // ...CardContent is a flex column that can shrink below content size...
    const content = container.querySelector('[data-slot="card-content"]')
    expect(content?.className).toContain('flex-1')
    expect(content?.className).toContain('flex-col')
    expect(content?.className).toContain('min-h-0')

    // ...and the scroll area flexes/shrinks within it instead of sizing to
    // 100% of a parent with no definite height (which let the list grow past
    // the capped card and get clipped by the dialog).
    const scrollArea = screen.getByTestId('session-scroll-area')
    expect(scrollArea.className).toContain('flex-1')
    expect(scrollArea.className).toContain('min-h-0')
    expect(scrollArea.className.split(/\s+/)).not.toContain('h-full')
  })
})

describe('SessionManager title inputs with an IME', () => {
  // Buttons are icon-only: [new session, edit session 0, delete session 0]
  const openCreate = () => fireEvent.click(screen.getAllByRole('button')[0])
  const openEdit = () => fireEvent.click(screen.getAllByRole('button')[1])

  it('creates a session on a plain Enter', () => {
    const onCreateSession = vi.fn()
    renderManager([], { onCreateSession })
    openCreate()
    const input = screen.getByPlaceholderText('chat.sessionTitlePlaceholder')

    fireEvent.change(input, { target: { value: '  New chat  ' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onCreateSession).toHaveBeenCalledWith('New chat')
  })

  it.each([
    { name: 'isComposing', event: { key: 'Enter', isComposing: true } },
    { name: 'keyCode 229 (Safari)', event: { key: 'Enter', keyCode: 229 } },
  ])('does not create a session on the Enter that confirms a conversion ($name)', ({ event }) => {
    const onCreateSession = vi.fn()
    renderManager([], { onCreateSession })
    openCreate()
    const input = screen.getByPlaceholderText('chat.sessionTitlePlaceholder')

    fireEvent.change(input, { target: { value: '日本語' } })
    fireEvent.keyDown(input, event)

    expect(onCreateSession).not.toHaveBeenCalled()
    expect(input).toHaveValue('日本語')
  })

  it('saves a renamed session on a plain Enter', () => {
    const onUpdateSession = vi.fn()
    renderManager(makeSessions(1), { onUpdateSession })
    openEdit()
    const input = screen.getByDisplayValue('Session 0')

    fireEvent.change(input, { target: { value: 'Renamed' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onUpdateSession).toHaveBeenCalledWith('session:0', 'Renamed')
  })

  it('keeps renaming when Enter or Escape only end an IME conversion', () => {
    const onUpdateSession = vi.fn()
    renderManager(makeSessions(1), { onUpdateSession })
    openEdit()
    const input = screen.getByDisplayValue('Session 0')

    fireEvent.change(input, { target: { value: 'にほんご' } })
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    fireEvent.keyDown(input, { key: 'Escape', isComposing: true })

    expect(onUpdateSession).not.toHaveBeenCalled()
    expect(screen.getByDisplayValue('にほんご')).toBeInTheDocument()
  })

  it('cancels renaming on a plain Escape', () => {
    const onUpdateSession = vi.fn()
    renderManager(makeSessions(1), { onUpdateSession })
    openEdit()
    const input = screen.getByDisplayValue('Session 0')

    fireEvent.change(input, { target: { value: 'Changed' } })
    fireEvent.keyDown(input, { key: 'Escape' })

    expect(onUpdateSession).not.toHaveBeenCalled()
    expect(screen.queryByDisplayValue('Changed')).not.toBeInTheDocument()
    expect(screen.getByText('Session 0')).toBeInTheDocument()
  })
})
