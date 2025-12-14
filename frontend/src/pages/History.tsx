import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Mail, 
  Shield, 
  Mic, 
  History as HistoryIcon,
  Download,
  Eye,
  Calendar,
  AlertTriangle
} from 'lucide-react';
import { EmailAnalysisHistoryContent } from '@/components/EmailAnalysisHistoryContent';
import { VoiceAnalysisHistoryContent } from '@/components/VoiceAnalysisHistoryContent';
import ScanHistory from './ScanHistory';

const History = () => {
  const [activeTab, setActiveTab] = useState('enhanced-email');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <HistoryIcon className="w-8 h-8 text-cyber-teal" />
        <div>
          <h1 className="text-2xl font-bold">History</h1>
          <p className="text-sm text-muted-foreground">
            View and manage your analysis history
          </p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="enhanced-email" className="flex items-center gap-2">
            <Mail className="w-4 h-4" />
            Enhanced Email Analysis
          </TabsTrigger>
          <TabsTrigger value="scan-summary" className="flex items-center gap-2">
            <Shield className="w-4 h-4" />
            Scan Summary
          </TabsTrigger>
          <TabsTrigger value="voice-analysis" className="flex items-center gap-2">
            <Mic className="w-4 h-4" />
            Voice Analysis
          </TabsTrigger>
        </TabsList>

        {/* Enhanced Email Analysis Tab */}
        <TabsContent value="enhanced-email" className="space-y-6">
          <EmailAnalysisHistoryContent />
        </TabsContent>

        {/* Scan Summary Tab */}
        <TabsContent value="scan-summary" className="space-y-6">
          <ScanHistory />
        </TabsContent>

        {/* Voice Analysis Tab */}
        <TabsContent value="voice-analysis" className="space-y-6">
          <VoiceAnalysisHistoryContent />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default History;
