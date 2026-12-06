/**
 * Корневой компонент приложения.
 * Настройка роутера и React Query.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import { AnimalsPage } from "@/pages/AnimalsPage";
import { AnimalPage } from "@/pages/AnimalPage";
import { StudyEditPage } from "@/pages/StudyEditPage";
import { MetricsPage } from "@/pages/MetricsPage";
import { DiagnosticsPage } from "@/pages/DiagnosticsPage";
import { InfectionsPage } from "@/pages/InfectionsPage";
import { ReferenceBooksPage } from "@/pages/ReferenceBooksPage";
import { StudiesPage } from "@/pages/StudiesPage";
import { StudyViewPage } from "@/pages/StudyViewPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { DocumentsPage } from "@/pages/DocumentsPage";
import { BackupPage } from "@/pages/BackupPage";
import { MailPage } from "@/pages/MailPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AnimalsPage />} />
          <Route path="/animals" element={<AnimalsPage />} />
          <Route path="/animals/:id" element={<AnimalPage />} />
          <Route path="/studies/new" element={<StudyEditPage />} />
          <Route path="/studies" element={<StudiesPage />} />
          <Route path="/studies/:id" element={<StudyViewPage />} />
          <Route path="/studies/:id/edit" element={<StudyEditPage />} />
          <Route path="/references" element={<ReferenceBooksPage />} />
          <Route path="/references/indicators" element={<MetricsPage />} />
          <Route path="/references/diagnostics" element={<DiagnosticsPage />} />
          <Route path="/references/infections" element={<InfectionsPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/backup" element={<BackupPage />} />
          <Route path="/mail" element={<MailPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
