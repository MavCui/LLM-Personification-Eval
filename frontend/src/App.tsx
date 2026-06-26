import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import NavBar from './components/NavBar';
import EvaluationPage from './pages/EvaluationPage';
import ModelManagementPage from './pages/ModelManagementPage';
import ConfigCenterPage from './pages/ConfigCenterPage';
import BadcasePanel from './pages/BadcasePanel';
import BatchReportsPage from './pages/BatchReportsPage';
import AuditLogsPage from './pages/AuditLogsPage';
import NotFound from './pages/NotFound';

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <BrowserRouter>
        <div className="min-h-screen bg-gray-50">
          <NavBar />
          <Routes>
            <Route path="/" element={<EvaluationPage />} />
            <Route path="/models" element={<ModelManagementPage />} />
            <Route path="/config" element={<ConfigCenterPage />} />
            <Route path="/badcases" element={<BadcasePanel />} />
            <Route path="/reports" element={<BatchReportsPage />} />
            <Route path="/audit" element={<AuditLogsPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;