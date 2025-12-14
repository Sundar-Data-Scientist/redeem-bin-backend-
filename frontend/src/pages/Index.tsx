import { useState } from "react";
import { Mail, Shield, Zap } from "lucide-react";
import { FileUpload } from "@/components/EmailAnalyzer/FileUpload";
import { AnalysisResults } from "@/components/EmailAnalyzer/AnalysisResults";
import { LoadingAnimation } from "@/components/EmailAnalyzer/LoadingAnimation";
import { parseEmail, type EmailAnalysis } from "@/utils/emailParser";
import { useToast } from "@/hooks/use-toast";

const Index = () => {
  const [analysis, setAnalysis] = useState<EmailAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const { toast } = useToast();

  const handleFileAnalysis = async (content: string, filename: string) => {
    setIsAnalyzing(true);
    setAnalysis(null);

    try {
      // Simulate analysis delay for better UX
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const result = parseEmail(content, filename);
      setAnalysis(result);
      
      toast({
        title: "Analysis Complete",
        description: `Successfully analyzed ${filename}`,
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

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card shadow-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Mail className="w-8 h-8 text-primary" />
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-gradient-cyber rounded-full flex items-center justify-center">
                <Shield className="w-2 h-2 text-white" />
              </div>
            </div>
            <div>
              <h1 className="text-2xl font-bold bg-gradient-cyber bg-clip-text text-transparent">
                Email Analyzer
              </h1>
              <p className="text-sm text-muted-foreground">
                Advanced email security analysis and threat detection
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {!analysis && !isAnalyzing && (
          <div className="max-w-2xl mx-auto">
            {/* Hero Section */}
            <div className="text-center mb-12">
              <div className="relative w-20 h-20 mx-auto mb-6">
                <div className="absolute inset-0 bg-gradient-cyber rounded-2xl shadow-cyber"></div>
                <div className="absolute inset-2 bg-background rounded-xl flex items-center justify-center">
                  <Zap className="w-8 h-8 text-primary" />
                </div>
              </div>
              <h2 className="text-4xl font-bold mb-4">
                Analyze Email Security
              </h2>
              <p className="text-xl text-muted-foreground max-w-md mx-auto">
                Upload your .eml files or paste email content for comprehensive security analysis including headers, authentication, and threat detection.
              </p>
            </div>

            <FileUpload onFileSelect={handleFileAnalysis} isAnalyzing={isAnalyzing} />

            {/* Features */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
              <div className="text-center p-6 rounded-lg bg-card border border-border">
                <Shield className="w-8 h-8 mx-auto mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Security Validation</h3>
                <p className="text-sm text-muted-foreground">
                  Check SPF, DKIM, and DMARC authentication
                </p>
              </div>
              <div className="text-center p-6 rounded-lg bg-card border border-border">
                <Mail className="w-8 h-8 mx-auto mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Header Analysis</h3>
                <p className="text-sm text-muted-foreground">
                  Deep dive into email routing and metadata
                </p>
              </div>
              <div className="text-center p-6 rounded-lg bg-card border border-border">
                <Zap className="w-8 h-8 mx-auto mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Threat Detection</h3>
                <p className="text-sm text-muted-foreground">
                  Identify suspicious links and attachments
                </p>
              </div>
            </div>
          </div>
        )}

        {isAnalyzing && (
          <div className="max-w-2xl mx-auto">
            <LoadingAnimation />
          </div>
        )}

        {analysis && (
          <div className="max-w-6xl mx-auto">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold">Analysis Results</h2>
                <p className="text-muted-foreground">File: {analysis.filename}</p>
              </div>
              <button
                onClick={() => {
                  setAnalysis(null);
                  setIsAnalyzing(false);
                }}
                className="px-4 py-2 text-sm bg-secondary hover:bg-secondary/80 rounded-lg transition-colors"
              >
                Analyze New Email
              </button>
            </div>
            <AnalysisResults analysis={analysis} />
          </div>
        )}
      </main>
    </div>
  );
};

export default Index;
