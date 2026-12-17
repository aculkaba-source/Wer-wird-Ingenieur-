import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router'
import { BadgeWatcher } from './components/BadgeWatcher.tsx'
import { LeaderboardPublisher } from './components/LeaderboardPublisher.tsx'
import { ScrollToTop } from './components/ScrollToTop.tsx'
import { UpdatePrompt } from './components/UpdatePrompt.tsx'
import { AppDataProvider } from './data/AppDataContext.tsx'
import { BadgesPage } from './pages/BadgesPage.tsx'
import { ExamPage } from './pages/exam/ExamPage.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { LeaderboardPage } from './pages/LeaderboardPage.tsx'
import { LearnPage } from './pages/learn/LearnPage.tsx'
import { MillionairePage, MixedMillionairePage } from './pages/millionaire/MillionairePage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { QuestionCheckPage } from './pages/QuestionCheckPage.tsx'
import { SettingsPage } from './pages/SettingsPage.tsx'
import { SubjectPage } from './pages/SubjectPage.tsx'
import { SurvivalPage } from './pages/survival/SurvivalPage.tsx'
import { SyncPage } from './pages/SyncPage.tsx'
import { WeaknessPage } from './pages/weakness/WeaknessPage.tsx'
import { syncConfigured } from './sync/client.ts'
import { SyncProvider } from './sync/SyncProvider.tsx'

export default function App() {
  // tell the start guard in index.html that the app is running
  useEffect(() => window.__wwiStarted?.(), [])
  return (
    <BrowserRouter>
      <ScrollToTop />
      <SyncProvider>
        <AppDataProvider>
          <AnimatedRoutes />
          <BadgeWatcher />
          {syncConfigured && <LeaderboardPublisher />}
        </AppDataProvider>
      </SyncProvider>
      <UpdatePrompt />
    </BrowserRouter>
  )
}

/** Each page fades in briefly when it opens. */
function AnimatedRoutes() {
  const location = useLocation()
  return (
    <div key={location.pathname} className="animate-page-in">
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/fach/:subjectId" element={<SubjectPage />} />
        <Route path="/millionaer" element={<MixedMillionairePage />} />
        <Route path="/fach/:subjectId/millionaer" element={<MillionairePage />} />
        <Route path="/fach/:subjectId/lernen" element={<LearnPage />} />
        <Route path="/fach/:subjectId/pruefung" element={<ExamPage />} />
        <Route path="/fach/:subjectId/survival" element={<SurvivalPage />} />
        <Route path="/fach/:subjectId/schwaechen" element={<WeaknessPage />} />
        <Route path="/fragen-check" element={<QuestionCheckPage />} />
        <Route path="/sync" element={<SyncPage />} />
        <Route path="/einstellungen" element={<SettingsPage />} />
        <Route path="/abzeichen" element={<BadgesPage />} />
        <Route path="/bestenliste" element={<LeaderboardPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </div>
  )
}
