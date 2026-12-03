import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpen, Film, Layers, Play, Plus, Tv, X } from 'lucide-react'
import { api, type Entry } from './api'
import { Button } from './components/ui/button'
import { PageHeader } from './components/page-header'
import { ImportDialog, Player } from './library'

type Title = { listId: string; key: string; title: string; group: string; updatedAt: string }
type Tile = Entry & { addedAt: string }
type HomeFeed = { movies: Tile[]; series: Title[]; novelas: Title[]; channels: Tile[] }

function Shelf({ title, empty, children }: { title: string; empty?: string; children?: ReactNode }) {
  return <section className="panel home-shelf" aria-label={title}>
    <h2>{title}</h2>
    {empty ? <p className="muted">{empty}</p> : <div className="home-tiles">{children}</div>}
  </section>
}

function PlaybackDialog({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => { dialog?.close() }
  }, [])
  return <dialog className="match-dialog" ref={ref} aria-labelledby="home-player-heading"
    onCancel={event => { event.preventDefault(); onClose() }}>
    <div className="dialog-head">
      <h2 id="home-player-heading">{entry.name}</h2>
      <Button type="button" variant="ghost" aria-label="Fechar reprodutor" onClick={onClose}><X /></Button>
    </div>
    <Player entry={entry} />
  </dialog>
}

export function Home({ appearance }: { appearance: ReactNode }) {
  const cache = useQueryClient()
  const [importing, setImporting] = useState(false)
  const [playing, setPlaying] = useState<Entry>()
  const data = useQuery({
    queryKey: ['home'],
    queryFn: ({ signal }) => api<HomeFeed>('/api/home', { signal }),
  })
  const feed = data.data
  const hasContent = feed && [feed.movies, feed.series, feed.novelas, feed.channels].some(section => section.length > 0)
  const titles = [
    { key: 'series', title: 'Últimas séries atualizadas', icon: Layers, tone: 'purple' },
    { key: 'novelas', title: 'Novelas', icon: BookOpen, tone: 'pink' },
  ] as const

  return <>
    <PageHeader title="Início" description="Filmes, séries, novelas e canais das suas listas." appearance={appearance} actions={
      <Button className="header-primary" onClick={() => setImporting(true)}><Plus aria-hidden="true" /> Adicionar lista</Button>
    } />
    {data.isPending && <p role="status">Carregando novidades…</p>}
    {data.error && <p className="error" role="alert">{data.error.message}</p>}
    {feed && !hasContent && <section className="panel empty"><Tv aria-hidden="true" /><strong>Sua biblioteca está vazia</strong>
      <Button onClick={() => setImporting(true)}>Importar lista</Button></section>}
    {feed && hasContent && <div className="home-shelves">
      <Shelf title="Últimos filmes adicionados" empty={!feed.movies.length ? 'Nenhum filme na biblioteca.' : undefined}>
        {feed.movies.map(item => <button className="home-tile" type="button" key={item.id} title={item.name} onClick={() => setPlaying(item)}>
          <span className="home-tile-art home-blue"><Film aria-hidden="true" /><Play className="home-tile-action" aria-hidden="true" /></span>
          <strong>{item.name}</strong><small>{item.group}</small>
        </button>)}
      </Shelf>
      {titles.map(({ key, title, icon: Icon, tone }) => <Shelf key={key} title={title} empty={!feed[key].length ? 'Nenhum título nesta seção.' : undefined}>
        {feed[key].map(item => <Link className="home-tile" key={item.listId + item.key} title={item.title}
          to={'/biblioteca?' + new URLSearchParams({ view: 'series', list: item.listId, series: item.key, title: item.title, group: item.group })}>
          <span className={'home-tile-art home-' + tone}><Icon aria-hidden="true" /></span>
          <strong>{item.title}</strong><small>{item.group}</small>
        </Link>)}
      </Shelf>)}
      <Shelf title="Canais ao vivo" empty={!feed.channels.length ? 'Nenhum canal ao vivo na biblioteca.' : undefined}>
        {feed.channels.map(item => <button className="home-tile" type="button" key={item.id} title={item.name} onClick={() => setPlaying(item)}>
          <span className="home-tile-art home-cyan"><Tv aria-hidden="true" /><Play className="home-tile-action" aria-hidden="true" /></span>
          <strong>{item.name}</strong><small>{item.group}</small>
        </button>)}
      </Shelf>
    </div>}
    {importing && <ImportDialog onClose={() => setImporting(false)} onImport={() => {
      setImporting(false)
      cache.invalidateQueries({ queryKey: ['home'] })
      cache.invalidateQueries({ queryKey: ['lists'] })
    }} />}
    {playing && <PlaybackDialog entry={playing} onClose={() => setPlaying(undefined)} />}
  </>
}
