import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Mail, Shield, Zap, ArrowLeft, Settings, AlertTriangle, History, Mailbox } from "lucide-react";
import { FileUpload } from "@/components/EmailAnalyzer/FileUpload";
import { EnhancedAnalysisResults } from "@/components/EmailAnalyzer/EnhancedAnalysisResults";
import { LoadingAnimation } from "@/components/EmailAnalyzer/LoadingAnimation";
import { EmailAnalysisHistoryContent } from "@/components/EmailAnalysisHistoryContent";
import { parseEnhancedEmail, type EnhancedEmailAnalysis } from "@/utils/enhancedEmailAnalyzer";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

const EmailAnalyzer = () => {
  const [analysis, setAnalysis] = useState<EnhancedEmailAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [apiKeysStatus, setApiKeysStatus] = useState<{virustotal: string, urlscan: string} | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    checkApiKeys();
  }, []);

  const handleFileAnalysis = async (content: string, filename: string) => {
    setIsAnalyzing(true);
    setAnalysis(null);

    try {
      // Use the enhanced email analyzer
      const result = await parseEnhancedEmail(content, filename);
      setAnalysis(result);
      
      // Save enhanced email analysis to database via backend API
      try {
        const response = await fetch('http://localhost:8000/api/email-analyze-enhanced', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify({
            filename: result.filename,
            sender_domain: result.sender_domain,
            origin_ip: result.origin_ip,
            spf_result: result.spf_result,
            dkim_result: result.dkim_result,
            dmarc_result: result.dmarc_result,
            system_verdict: result.aiReport?.deterministicVerdict || 'Unknown',
            ai_report: result.aiReport?.report || '',
            ai_report_status: result.aiReport?.status || 'unknown',
            ai_model: result.aiReport?.model || 'unknown',
            short_summary: result.shortSummary || '',
            anomalies: result.anomalies || [],
            links_count: result.links.length,
            attachments_count: result.attachments.length,
            route_hops: result.route.length,
            phishing_risk_level: result.phishingAnalysis?.risk_level || null,
            phishing_risk_score: result.phishingAnalysis?.risk_score || 0,
            phishing_confidence: result.phishingAnalysis?.confidence || 0.0,
            phishing_high_risk_keywords: result.phishingAnalysis?.high_risk_keywords || [],
            phishing_medium_risk_keywords: result.phishingAnalysis?.medium_risk_keywords || [],
            phishing_low_risk_keywords: result.phishingAnalysis?.low_risk_keywords || []
          })
        });
        
        if (response.ok) {
          console.log('Enhanced email analysis saved to database');
        } else {
          console.error('Failed to save enhanced email analysis to database');
        }
      } catch (dbError) {
        console.error('Database save error:', dbError);
      }
      
      toast({
        title: "Analysis Complete",
        description: `Successfully analyzed ${filename} with enhanced security checks`,
      });
    } catch (error) {
      toast({
        title: "Analysis Failed",
        description: "Failed to analyze the email. Please check the file format.",
        variant: "destructive"
      });
      console.error("Analysis error:", error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const checkApiKeys = async () => {
    try {
      const response = await fetch('http://localhost:8000/health');
      const data = await response.json();
      setApiKeysStatus({
        virustotal: data.virustotal || 'not_configured',
        urlscan: data.urlscan || 'not_configured'
      });
    } catch (error) {
      console.error('Failed to check API keys:', error);
      setApiKeysStatus({ virustotal: 'error', urlscan: 'error' });
    }
  };

  const hasApiKeys = () => {
    return apiKeysStatus?.virustotal === 'configured' && apiKeysStatus?.urlscan === 'configured';
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card shadow-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" asChild>
              <Link to="/communication">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Communication
              </Link>
            </Button>
            <div className="flex items-center gap-3 ml-4">
              <div className="relative">
                <Mail className="w-8 h-8 text-primary" />
                <div className="absolute -top-1 -right-1 w-4 h-4 bg-gradient-cyber rounded-full flex items-center justify-center">
                  <Shield className="w-2 h-2 text-white" />
                </div>
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-cyber bg-clip-text text-transparent">
                  Enhanced Email Analyzer
                </h1>
                <p className="text-sm text-muted-foreground">
                  Advanced email security analysis with VirusTotal & URLScan.io integration
                </p>
              </div>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              className="ml-auto"
              onClick={() => setShowHistory(!showHistory)}
            >
              <History className="w-4 h-4 mr-2" />
              {showHistory ? "New Analysis" : "View History"}
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {showHistory ? (
          <div className="max-w-7xl mx-auto">
            <EmailAnalysisHistoryContent />
          </div>
        ) : !analysis && !isAnalyzing && (
          <div className="max-w-4xl mx-auto">
            {/* API Keys Warning */}
            {apiKeysStatus && !hasApiKeys() && (
              <Alert className="mb-6">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  <div className="flex items-center justify-between">
                    <span>
                      <strong>Backend API Status:</strong> VirusTotal ({apiKeysStatus.virustotal}), URLScan ({apiKeysStatus.urlscan}). 
                      Configure API keys in backend .env file for full functionality.
                    </span>
                    <Badge variant="secondary">
                      {apiKeysStatus.virustotal === 'configured' && apiKeysStatus.urlscan === 'configured' ? 'Full Mode' : 'Limited Mode'}
                    </Badge>
                  </div>
                </AlertDescription>
              </Alert>
            )}

                         {/* Hero Section */}
             <div className="text-center mb-12">
               <div className="relative w-20 h-20 mx-auto mb-6">
                 <div className="absolute inset-0 bg-gradient-cyber rounded-2xl shadow-cyber"></div>
                 <div className="absolute inset-2 bg-background rounded-xl flex items-center justify-center">
                   <Zap className="w-8 h-8 text-primary" />
                 </div>
               </div>
              <h2 className="text-4xl font-bold mb-4">
                Advanced Email Security Analysis
              </h2>
              <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                Upload your .eml files, paste email content, or connect to your email accounts (Gmail, Outlook, etc.) 
                to automatically fetch and analyze emails for security threats. Includes comprehensive security analysis 
                with SPF/DKIM/DMARC validation, IP geolocation, link threat detection, and attachment analysis.
              </p>
            </div>

            <FileUpload onFileSelect={handleFileAnalysis} isAnalyzing={isAnalyzing} />

            {/* Features */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mt-12">
              <div className="text-center p-6 rounded-lg bg-card border border-border">
                <Shield className="w-8 h-8 mx-auto mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Authentication</h3>
                <p className="text-sm text-muted-foreground">
                  SPF, DKIM, and DMARC verification
                </p>
              </div>
              <div className="text-center p-6 rounded-lg bg-card border border-border">
                <Mail className="w-8 h-8 mx-auto mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Header Analysis</h3>
                <p className="text-sm text-muted-foreground">
                  Deep routing and metadata analysis
                </p>
              </div>
              <div className="text-center p-6 rounded-lg bg-card border border-border">
                <Mailbox className="w-8 h-8 mx-auto mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Email Integration</h3>
                <p className="text-sm text-muted-foreground">
                  Connect to Gmail, Outlook, and other email providers
                </p>
              </div>
              <div className="text-center p-6 rounded-lg bg-card border border-border">
                <Settings className="w-8 h-8 mx-auto mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Threat Detection</h3>
                <p className="text-sm text-muted-foreground">
                Link analysis & screenshots & reports
                </p>
              </div>
              <div className="text-center p-6 rounded-lg bg-card border border-border">
                <AlertTriangle className="w-8 h-8 mx-auto mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Advanced Analysis</h3>
                <p className="text-sm text-muted-foreground">
                  IP geolocation & attachment hashing
                </p>
              </div>
            </div>

            {/* Technical Details */}
            <div className="mt-12 p-6 rounded-lg bg-muted/30 border">
              <h3 className="font-semibold mb-3 text-center">Technical Capabilities</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <h4 className="font-medium mb-2">Email Headers</h4>
                  <ul className="space-y-1 text-muted-foreground">
                    <li>• Received header analysis with IP extraction</li>
                    <li>• SPF, DKIM, DMARC authentication checks</li>
                    <li>• Reply-to spoofing detection</li>
                    <li>• X-Sender-IP investigation</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Security Analysis</h4>
                  <ul className="space-y-1 text-muted-foreground">
                    <li>• IP geolocation using ipapi.co</li>
                    <li>• Link analysis with screenshots & reports</li>
                    <li>• Attachment hash calculation (MD5, SHA1, SHA256)</li>
                    <li>• Email account integration (Gmail OAuth, IMAP)</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {isAnalyzing && (
          <div className="max-w-2xl mx-auto">
            <LoadingAnimation />
          </div>
        )}

        {analysis && !showHistory && (
          <div className="max-w-7xl mx-auto">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold">Enhanced Analysis Results</h2>
                <p className="text-muted-foreground">File: {analysis.filename}</p>
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant={analysis.anomalies.length > 0 ? "destructive" : "default"}>
                    {analysis.anomalies.length > 0 ? `${analysis.anomalies.length} Issues` : "No Issues"}
                  </Badge>
                  <Badge variant="outline">
                    {analysis.links.length} Links
                  </Badge>
                  <Badge variant="outline">
                    {analysis.attachments.length} Attachments
                  </Badge>
                </div>
              </div>
              <Button
                onClick={() => {
                  setAnalysis(null);
                  setIsAnalyzing(false);
                }}
                variant="outline"
              >
                Analyze New Email
              </Button>
            </div>
            <EnhancedAnalysisResults analysis={analysis} />
          </div>
        )}
      </main>
    </div>
  );
};

export default EmailAnalyzer;