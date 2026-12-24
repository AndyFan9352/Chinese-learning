import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import type { ComponentType } from 'react'
import ErrorBoundary from './components/ErrorBoundary'
import TabBar from './components/TabBar'
import InstallBanner from './components/InstallBanner'
import Today from './pages/Today'
import Progress from './pages/Progress'
import Vocab from './pages/Vocab'
import WordDetail from './pages/WordDetail'
import Search from './pages/Search'
import Grammar from './pages/Grammar'
import GrammarDetail from './pages/GrammarDetail'
import Review from './pages/Review'
import Readings from './pages/Readings'
import ReadingDetail from './pages/ReadingDetail'
// Less used screens load on demand (still precached for offline use).
const Settings = lazy(() => import('./pages/Settings'))
const WordForm = lazy(() => import('./pages/WordForm'))
const GrammarForm = lazy(() => import('./pages/GrammarForm'))
const ReadingForm = lazy(() => import('./pages/ReadingForm'))
const Saved = lazy(() => import('./pages/Saved'))
const DrillList = lazy(() => import('./pages/DrillList'))
const SpeakList = lazy(() => import('./pages/SpeakList'))
const SpeakDetail = lazy(() => import('./pages/SpeakDetail'))
const ListenRun = lazy(() => import('./pages/ListenRun'))
const ClozeRun = lazy(() => import('./pages/ClozeRun'))

/** Start a lesson afresh when its id changes (e.g. "Bài tiếp theo"). */
function KeyedById({ C }: { C: ComponentType }) {
  const { id } = useParams()
  return <C key={id} />
}

export default function App() {
  const { pathname } = useLocation()
  return (
    <div className="mx-auto flex h-full max-w-lg flex-col">
      <main className="pt-safe main-pad flex-1 overflow-y-auto px-4">
        <InstallBanner />
        <ErrorBoundary resetKey={pathname}>
        <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/vocab" element={<Vocab />} />
          <Route path="/word/new" element={<WordForm />} />
          <Route path="/word/:id/edit" element={<WordForm />} />
          <Route path="/word/:id" element={<WordDetail />} />
          <Route path="/search" element={<Search />} />
          <Route path="/grammar" element={<Grammar />} />
          <Route path="/grammar/new" element={<GrammarForm />} />
          <Route path="/grammar/:id/edit" element={<GrammarForm />} />
          <Route path="/grammar/:id" element={<GrammarDetail />} />
          <Route path="/reading" element={<Readings />} />
          <Route path="/reading/new" element={<ReadingForm />} />
          <Route path="/reading/:id/edit" element={<ReadingForm />} />
          <Route path="/reading/:id" element={<ReadingDetail />} />
          <Route path="/listen" element={<DrillList key="listen" kind="listen" />} />
          <Route path="/listen/:id" element={<KeyedById C={ListenRun} />} />
          <Route path="/speak" element={<SpeakList />} />
          <Route path="/speak/:id" element={<KeyedById C={SpeakDetail} />} />
          <Route path="/cloze" element={<DrillList key="cloze" kind="cloze" />} />
          <Route path="/cloze/:id" element={<KeyedById C={ClozeRun} />} />
          <Route path="/saved" element={<Saved />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/review" element={<Review />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
        </ErrorBoundary>
      </main>
      <TabBar />
    </div>
  )
}
