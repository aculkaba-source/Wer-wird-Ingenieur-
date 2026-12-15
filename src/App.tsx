import { BrowserRouter, Route, Routes } from 'react-router'
import { AppDataProvider } from './data/AppDataContext.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { LearnPage } from './pages/learn/LearnPage.tsx'
import { MillionairePage } from './pages/millionaire/MillionairePage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { QuestionCheckPage } from './pages/QuestionCheckPage.tsx'
import { SubjectPage } from './pages/SubjectPage.tsx'
import { SyncPage } from './pages/SyncPage.tsx'
import { SyncProvider } from './sync/SyncProvider.tsx'
import { ScrollToTop } from './components/ScrollToTop.tsx'

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <SyncProvider>
        <AppDataProvider>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/fach/:subjectId" element={<SubjectPage />} />
            <Route path="/fach/:subjectId/millionaer" element={<MillionairePage />} />
            <Route path="/fach/:subjectId/lernen" element={<LearnPage />} />
            <Route path="/fragen-check" element={<QuestionCheckPage />} />
            <Route path="/sync" element={<SyncPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AppDataProvider>
      </SyncProvider>
    </BrowserRouter>
  )
}
