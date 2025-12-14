import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { 
  Mic, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  FileText,
  Download,
  Eye,
  Clock,
  Globe,
  Activity,
  Shield
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';

interface VoiceAnalysisHistory {
  id: number;
  analysis_date: string;
  filename: string;
  alert_message: string;
  risk_assessment_score: number;
  transcribed_text: string;
  language_info: string;
  detected_keywords: string;
}

export const VoiceAnalysisHistoryContent: React.FC = () => {
  const [history, setHistory] = useState<VoiceAnalysisHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAnalysis, setSelectedAnalysis] = useState<VoiceAnalysisHistory | null>(null);
  const { token, isAuthenticated } = useAuth();
  const { toast } = useToast();

  const API_BASE_URL = (import.meta as any)?.env?.VITE_API_BASE_URL || (typeof window !== 'undefined' ? `${window.location.protocol}//${window.location.hostname}:8000` : 'http://localhost:8000');

  useEffect(() => {
    if (isAuthenticated && token) {
      fetchVoiceAnalysisHistory();
    }
  }, [isAuthenticated, token]);

  const fetchVoiceAnalysisHistory = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/voice-analysis/history`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      setHistory(data);
    } catch (error) {
      console.error('Error fetching voice analysis history:', error);
      toast({
        title: "Error",
        description: `Failed to load voice analysis history: ${error}`,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getRiskLevel = (score: number) => {
    if (score >= 0.7) return { level: 'High', color: 'destructive', icon: <AlertTriangle className="w-4 h-4" /> };
    if (score >= 0.4) return { level: 'Medium', color: 'secondary', icon: <Shield className="w-4 h-4" /> };
    return { level: 'Low', color: 'default', icon: <CheckCircle className="w-4 h-4" /> };
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const downloadAnalysis = (analysis: VoiceAnalysisHistory) => {
    const content = `Voice Analysis Report
====================

File: ${analysis.filename}
Analysis Date: ${formatDate(analysis.analysis_date)}
Risk Score: ${analysis.risk_assessment_score}
Language: ${analysis.language_info}

Alert Message:
${analysis.alert_message}

Transcribed Text:
${analysis.transcribed_text}

Detected Keywords:
${analysis.detected_keywords || 'None detected'}

Risk Assessment: ${getRiskLevel(analysis.risk_assessment_score).level} Risk
`;

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${analysis.filename.replace(/\.[^/.]+$/, '')}_voice_analysis.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast({
      title: "Success",
      description: "Voice analysis report downloaded successfully",
    });
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyber-teal mx-auto mb-4"></div>
        <p className="text-muted-foreground">Loading voice analysis history...</p>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="text-center py-12">
        <Mic className="w-16 h-16 mx-auto mb-4 text-muted-foreground opacity-50" />
        <h3 className="text-lg font-semibold mb-2">No Voice Analysis History</h3>
        <p className="text-muted-foreground mb-4">
          You haven't performed any voice analysis yet.
        </p>
        <Button asChild>
          <a href="/voice-analyzer">Start Voice Analysis</a>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-card border-border shadow-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Analyses</p>
                <p className="text-2xl font-bold text-foreground">{history.length}</p>
              </div>
              <Mic className="w-8 h-8 text-cyber-teal" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-card border-border shadow-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">High Risk</p>
                <p className="text-2xl font-bold text-destructive">
                  {history.filter(h => h.risk_assessment_score >= 0.7).length}
                </p>
              </div>
              <AlertTriangle className="w-8 h-8 text-destructive" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-card border-border shadow-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Medium Risk</p>
                <p className="text-2xl font-bold text-orange-500">
                  {history.filter(h => h.risk_assessment_score >= 0.4 && h.risk_assessment_score < 0.7).length}
                </p>
              </div>
              <Shield className="w-8 h-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-card border-border shadow-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Low Risk</p>
                <p className="text-2xl font-bold text-green-500">
                  {history.filter(h => h.risk_assessment_score < 0.4).length}
                </p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* History List */}
      <div className="space-y-4">
        {history.map((analysis) => {
          const riskLevel = getRiskLevel(analysis.risk_assessment_score);
          
          return (
            <Card key={analysis.id} className="bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg">{analysis.filename}</CardTitle>
                      <Badge variant={riskLevel.color as any} className="flex items-center gap-1">
                        {riskLevel.icon}
                        {riskLevel.level} Risk
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="w-4 h-4" />
                      {formatDate(analysis.analysis_date)}
                    </div>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    Score: {(analysis.risk_assessment_score * 100).toFixed(1)}%
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {/* Alert Message */}
                  <div>
                    <h4 className="font-medium text-sm mb-2">Alert Message</h4>
                    <Alert variant={analysis.risk_assessment_score >= 0.7 ? "destructive" : "default"}>
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription>
                        {analysis.alert_message}
                      </AlertDescription>
                    </Alert>
                  </div>

                  {/* Language Info */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <h4 className="font-medium text-sm mb-2">Language</h4>
                      <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-muted-foreground" />
                        <span className="text-sm">{analysis.language_info}</span>
                      </div>
                    </div>
                    
                    {analysis.detected_keywords && (
                      <div>
                        <h4 className="font-medium text-sm mb-2">Detected Keywords</h4>
                        <div className="flex flex-wrap gap-1">
                          {analysis.detected_keywords.split(', ').map((keyword, index) => (
                            <Badge key={index} variant="secondary" className="text-xs">
                              {keyword}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Transcribed Text Preview */}
                  <div>
                    <h4 className="font-medium text-sm mb-2">Transcribed Text</h4>
                    <div className="bg-muted/20 rounded-lg p-3 max-h-32 overflow-y-auto">
                      <p className="text-sm text-muted-foreground">
                        {analysis.transcribed_text.length > 200 
                          ? `${analysis.transcribed_text.substring(0, 200)}...`
                          : analysis.transcribed_text
                        }
                      </p>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-2 pt-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => setSelectedAnalysis(analysis)}
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      View Details
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => downloadAnalysis(analysis)}
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download Report
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Detailed View Modal */}
      {selectedAnalysis && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold">Voice Analysis Details</h2>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setSelectedAnalysis(null)}
                >
                  ×
                </Button>
              </div>
              
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="font-medium text-sm mb-2">File Information</h4>
                    <p className="text-sm text-muted-foreground">Filename: {selectedAnalysis.filename}</p>
                    <p className="text-sm text-muted-foreground">Analysis Date: {formatDate(selectedAnalysis.analysis_date)}</p>
                    <p className="text-sm text-muted-foreground">Language: {selectedAnalysis.language_info}</p>
                  </div>
                  <div>
                    <h4 className="font-medium text-sm mb-2">Risk Assessment</h4>
                    <div className="flex items-center gap-2 mb-2">
                      {getRiskLevel(selectedAnalysis.risk_assessment_score).icon}
                      <span className="text-sm font-medium">
                        {getRiskLevel(selectedAnalysis.risk_assessment_score).level} Risk
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Score: {(selectedAnalysis.risk_assessment_score * 100).toFixed(1)}%
                    </p>
                  </div>
                </div>

                <Separator />

                <div>
                  <h4 className="font-medium text-sm mb-2">Alert Message</h4>
                  <Alert variant={selectedAnalysis.risk_assessment_score >= 0.7 ? "destructive" : "default"}>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      {selectedAnalysis.alert_message}
                    </AlertDescription>
                  </Alert>
                </div>

                {selectedAnalysis.detected_keywords && (
                  <div>
                    <h4 className="font-medium text-sm mb-2">Detected Keywords</h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedAnalysis.detected_keywords.split(', ').map((keyword, index) => (
                        <Badge key={index} variant="secondary">
                          {keyword}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h4 className="font-medium text-sm mb-2">Full Transcribed Text</h4>
                  <div className="bg-muted/20 rounded-lg p-4 max-h-64 overflow-y-auto">
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {selectedAnalysis.transcribed_text}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 pt-4">
                  <Button 
                    variant="outline"
                    onClick={() => downloadAnalysis(selectedAnalysis)}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download Report
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={() => setSelectedAnalysis(null)}
                  >
                    Close
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
