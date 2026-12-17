import { Navigate, Route, Routes } from 'react-router-dom'
import TabBar from './components/TabBar'
import InstallBanner from './components/InstallBanner'
import Today from './pages/Today'
import Vocab from './pages/Vocab'
import WordDetail from './pages/WordDetail'
import Search from './pages/Search'
import Grammar from './pages/Grammar'
import GrammarDetail from './pages/GrammarDetail'
import Review from './pages/Review'
import Settings from './pages/Settings'
import WordForm from './pages/WordForm'
import GrammarForm from './pages/GrammarForm'

export default function App() {
  return (
    <div className="mx-auto flex h-full max-w-lg flex-col">
      <main className="pt-safe flex-1 overflow-y-auto px-4 pb-24">
        <InstallBanner />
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
          <Route path="/review" element={<Review />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <TabBar />
    </div>
  )
}
