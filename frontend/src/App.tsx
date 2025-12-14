import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Dashboard from "./pages/Dashboard";
import History from "./pages/History";
import Home from "./pages/Home";
import EmailAnalyzer from "./pages/EmailAnalyzer";
import VoiceAnalyzer from "./pages/VoiceAnalyzer";
import VulnerableScanner from "./pages/VulnerableScanner";
import ScanHistory from "./pages/ScanHistory";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Communication from "./pages/Communication";
import Network from "./pages/Network";
import DigitalMedia from "./pages/DigitalMedia";
import AudioTamperingAnalyzer from "./pages/AudioTamperingAnalyzer";
import IpHeader from "./pages/IpHeader";
import Auth from "./pages/Auth";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/auth" element={<Auth />} />
            <Route path="/login" element={<Auth />} />
            <Route path="/signup" element={<Auth />} />
            
            {/* Dashboard Layout Routes */}
            <Route path="/" element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }>
              {/* Dashboard Home */}
              <Route index element={<div />} />
              
              {/* New Case - Home.tsx */}
              <Route path="/new-case" element={<Home />} />
              
              {/* History Routes */}
              <Route path="/history" element={<History />} />
              <Route path="/scan-history" element={<ScanHistory />} />
              
              {/* Tools Route - Dashboard handles the content internally */}
              <Route path="/tools" element={<Dashboard />} />
              
              {/* Accounts Route - Dashboard handles the content internally */}
              <Route path="/accounts" element={<Dashboard />} />

            </Route>
            
            {/* Standalone Routes (outside dashboard) */}
            <Route path="/communication" element={
              <ProtectedRoute>
                <Communication />
              </ProtectedRoute>
            } />
            <Route path="/email-analyzer" element={
              <ProtectedRoute>
                <EmailAnalyzer />
              </ProtectedRoute>
            } />
            <Route path="/ip-header" element={
              <ProtectedRoute>
                <IpHeader />
              </ProtectedRoute>
            } />
            <Route path="/network" element={
              <ProtectedRoute>
                <Network />
              </ProtectedRoute>
            } />

            <Route path="/network-analysis" element={
              <ProtectedRoute>
                <Network />
              </ProtectedRoute>
            } />
            <Route path="/digital-media" element={
              <ProtectedRoute>
                <DigitalMedia />
              </ProtectedRoute>
            } />
            <Route path="/audio-tampering-analyzer" element={
              <ProtectedRoute>
                <AudioTamperingAnalyzer />
              </ProtectedRoute>
            } />
            <Route path="/voice-analyzer" element={
              <ProtectedRoute>
                <VoiceAnalyzer />
              </ProtectedRoute>
            } />
            <Route path="/vulnerable-scanner" element={
              <ProtectedRoute>
                <VulnerableScanner />
              </ProtectedRoute>
            } />
            <Route path="/index" element={
              <ProtectedRoute>
                <Index />
              </ProtectedRoute>
            } />
            
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
