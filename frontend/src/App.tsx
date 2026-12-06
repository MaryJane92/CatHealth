/**
 * Корневой компонент приложения.
 * Настройка роутера и React Query.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import { AnimalsPage } from "@/pages/AnimalsPage";
import { WeightPage } from "@/pages/WeightPage";
import { StudyEditPage } from "@/pages/StudyEditPage";
import { MetricsPage } from "@/pages/MetricsPage";
import { StudiesPage } from "@/pages/StudiesPage";
import { StudyViewPage } from "@/pages/StudyViewPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { ImportPage } from "@/pages/ImportPage";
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
          <Route path="/weight" element={<WeightPage />} />
          <Route path="/studies/new" element={<StudyEditPage />} />
          <Route path="/studies" element={<StudiesPage />} />
          <Route path="/studies/:id" element={<StudyViewPage />} />
          <Route path="/studies/:id/edit" element={<StudyEditPage />} />
          <Route path="/metrics" element={<MetricsPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/import" element={<ImportPage />} />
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
