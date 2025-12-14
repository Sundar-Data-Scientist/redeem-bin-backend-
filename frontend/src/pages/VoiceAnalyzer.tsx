import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Mic, ArrowLeft, Upload, AlertTriangle, CheckCircle, History, FileText, Calendar, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

type VoiceAnalysisResponse = {
  risk_score: number;
  // Primary keys expected by current UI
  alert?: string;
  text?: string;
  language?: string;
  // Alternative keys returned by older/newer backends
  alert_message?: string;
  transcribed_text?: string;
  language_info?: string;
  // Optional speaker gender fields from backend
  gender?: string;
  gender_confidence?: number;
  audio_features: { pitch_mean: number; energy_mean: number; pause_ratio: number };
  text_analysis: { sentiment_score: number; sensitive_entities: number; keyword_score: number };
  transcription_confidence: number;
  matched_keywords: { base: string; variant: string; score: number; weight: number }[];
};

type VoiceAnalysisHistory = {
  id: number;
  analysis_date: string;
  filename: string;
  alert_message: string;
  risk_assessment_score: number;
  transcribed_text: string;
  language_info: string;
  detected_keywords: string;
};

const API_BASE = "http://127.0.0.1:8000";

const VoiceAnalyzer = () => {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [correctedText, setCorrectedText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VoiceAnalysisResponse | null>(null);
  const [history, setHistory] = useState<VoiceAnalysisHistory[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const { toast } = useToast();
  const { token, isAuthenticated } = useAuth();
  const [activeTipIndex, setActiveTipIndex] = useState(0);

  // Safety instructions with automatic cycling
  const safetyTips = [
    "Never Share Personal or Financial Information.",
    "Do not disclose bank details, OTPs, passwords, or Aadhaar/PAN numbers.",
    "No legitimate organization will request sensitive information over a call.",
    "👨‍👩‍👧‍👦 Inform family or colleagues about this scam attempt.",
    "🧠 Stay cautious – scammers often make repeated attempts using different numbers.",
    "🧾 Check recent transactions if you accidentally shared information.",
    "🆘 Contact your bank or service provider immediately if you suspect compromise.",
    "🔗 Ignore suspicious SMS or WhatsApp links from unknown sources.",
    "🔍 Do not trust caller ID – scammers can spoof official numbers.",
    "🚫 Avoid following any instructions or installing apps suggested by the caller."
  ];

  // Auto-cycle through safety tips
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveTipIndex((prev) => (prev + 1) % safetyTips.length);
    }, 3000); // Change every 3 seconds

    return () => clearInterval(interval);
  }, [safetyTips.length]);

  // Load voice analysis history
  const loadHistory = async () => {
    if (!isAuthenticated || !token) return;
    
    setLoadingHistory(true);
    try {
      const response = await fetch(`${API_BASE}/api/voice-analysis/history`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error(`Failed to load history: ${response.status}`);
      }
      
      const data = await response.json();
      setHistory(data);
    } catch (error) {
      console.error('Error loading history:', error);
      toast({
        title: "Error",
        description: "Failed to load voice analysis history",
        variant: "destructive",
      });
    } finally {
      setLoadingHistory(false);
    }
  };

  // Load history when component mounts or when authentication changes
  useEffect(() => {
    if (isAuthenticated) {
      loadHistory();
    }
  }, [isAuthenticated]);

  // Generate and cleanup audio preview URL when file changes
  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  // Show alert popup when risk score > 0.5
  useEffect(() => {
    if (result && result.risk_score > 0.5) {
      toast({
        title: "🚨 High Risk Detected!",
        description: "This audio shows potential vishing indicators. Please review carefully.",
        variant: "destructive",
      });
    }
  }, [result, toast]);

  const onSubmit = async () => {
    if (!isAuthenticated) {
      toast({
        title: "Authentication Required",
        description: "Please log in to use the voice analyzer",
        variant: "destructive",
      });
      return;
    }

    setError(null);
    setResult(null);
    if (!file) {
      setError("Please select an audio file.");
      return;
    }
    setLoading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      if (correctedText.trim()) form.append("corrected_text", correctedText.trim());

      const res = await fetch(`${API_BASE}/api/voice-analyze`, {
        method: "POST",
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: form,
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `Request failed (${res.status})`);
      }
      const data = (await res.json()) as VoiceAnalysisResponse;
      setResult(data);
      
      // Reload history after successful analysis
      loadHistory();
      
      toast({
        title: "Analysis Complete",
        description: "Voice analysis has been completed and saved to your history",
      });
    } catch (e: any) {
      setError(e.message || "Failed to analyze audio");
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const getRiskLevel = (score: number) => {
    if (score >= 0.7) return { level: "High", color: "destructive" };
    if (score >= 0.4) return { level: "Medium", color: "default" };
    return { level: "Low", color: "secondary" };
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card shadow-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" asChild>
              <Link to="/digital-media">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Digital Media
              </Link>
            </Button>
            <div className="flex items-center gap-3 ml-4">
              <Mic className="w-8 h-8 text-primary" />
              <div>
                <h1 className="text-2xl font-bold">Voice Analyzer</h1>
                <p className="text-sm text-muted-foreground">
                  Upload audio to detect vishing and analyze speech patterns
                </p>
              </div>
            </div>
            <div className="ml-auto">
              <Button 
                variant="outline" 
                onClick={() => setShowHistory(!showHistory)}
                className="flex items-center gap-2"
              >
                <History className="w-4 h-4" />
                {showHistory ? "Hide History" : "Show History"}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Sidebar - Upload */}
          <div className="lg:col-span-1 space-y-6">
            <Card className="bg-gradient-card border-border shadow-card h-fit">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Upload className="w-5 h-5" />
                  Upload Audio File
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Audio File</label>
                  <Input 
                    type="file" 
                    accept="audio/*" 
                    onChange={(e) => setFile(e.target.files?.[0] || null)} 
                  />
                  {file && (
                    <p className="text-xs text-muted-foreground">
                      Selected: {file.name}
                    </p>
                  )}
                  {previewUrl && (
                    <div className="pt-2">
                      <audio controls className="w-full" src={previewUrl} />
                    </div>
                  )}
                </div>
                
                {/* <div className="space-y-2">
                  <label className="text-sm font-medium">Corrected Text (Optional)</label>
                  <Textarea 
                    placeholder="If the transcription is incorrect, provide the correct text here..."
                    value={correctedText}
                    onChange={(e) => setCorrectedText(e.target.value)}
                    rows={3}
                  />
                </div> */}
                
                <div className="flex gap-3">
                  <Button onClick={onSubmit} disabled={loading || !isAuthenticated} className="flex-1">
                    {loading ? "Analyzing..." : "Analyze"}
                  </Button>
                  {file && (
                    <Button 
                      variant="outline" 
                      onClick={() => { 
                        setFile(null); 
                        setCorrectedText(""); 
                        setResult(null); 
                        setError(null); 
                      }}
                    >
                      Reset
                    </Button>
                  )}
                </div>
                
                {!isAuthenticated && (
                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      Please log in to use the voice analyzer and save your analysis history.
                    </AlertDescription>
                  </Alert>
                )}
                
                {error && (
                  <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>

            {/* Safety Instructions with Auto-Zoom Animation */}
            <Card className="border-border shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-orange-500" />
                  Safety Instructions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="relative h-16 overflow-hidden">
                  {safetyTips.map((tip, idx) => (
                    <div
                      key={idx}
                      className={`absolute inset-0 flex items-center justify-center text-center transition-all duration-1000 ease-in-out ${
                        idx === activeTipIndex 
                          ? 'opacity-100 scale-110 transform' 
                          : 'opacity-0 scale-95 transform'
                      }`}
                      style={{
                        transform: idx === activeTipIndex 
                          ? 'scale(1.1) translateY(0)' 
                          : 'scale(0.95) translateY(10px)'
                      }}
                    >
                      <span className="text-sm font-medium leading-relaxed px-4">
                        {tip}
                      </span>
                    </div>
                  ))}
                </div>
                
                {/* Progress dots */}
                <div className="flex justify-center gap-1 mt-4">
                  {safetyTips.map((_, idx) => (
                    <div
                      key={idx}
                      className={`w-2 h-2 rounded-full transition-all duration-300 ${
                        idx === activeTipIndex 
                          ? 'bg-primary scale-125' 
                          : 'bg-muted-foreground/30'
                      }`}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Side - Gauge, Results, and History */}
          <div className="lg:col-span-2 space-y-6">
            {/* Risk Score Gauge */}
            {(result || loading) && (
              <Card className="bg-gradient-card border-border shadow-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    {result && result.risk_score > 0.5 ? (
                      <AlertTriangle className="w-5 h-5 text-red-500" />
                    ) : (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    )}
                    Risk Assessment
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Gauge Chart */}
                  <div className="text-center">
                    <div className="relative w-48 h-48 mx-auto">
                      {/* Circular Progress */}
                      <svg className="w-48 h-48 transform -rotate-90" viewBox="0 0 120 120">
                        {/* Background circle */}
                        <circle
                          cx="60"
                          cy="60"
                          r="54"
                          fill="none"
                          stroke="#e5e7eb"
                          strokeWidth="8"
                        />
                        {/* Progress circle */}
                        <circle
                          cx="60"
                          cy="60"
                          r="54"
                          fill="none"
                          stroke={result && result.risk_score > 0.5 ? "#ef4444" : "#10b981"}
                          strokeWidth="8"
                          strokeLinecap="round"
                          strokeDasharray={`${2 * Math.PI * 54}`}
                          strokeDashoffset={`${2 * Math.PI * 54 * (1 - (result?.risk_score || 0))}`}
                          className="transition-all duration-1000 ease-out"
                        />
                      </svg>
                      
                      {/* Center text */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <div className="text-3xl font-bold">
                          {result ? (result.risk_score * 100).toFixed(0) : "0"}%
                        </div>
                        <div className="text-sm text-muted-foreground">
                          Risk Score
                        </div>
                      </div>
                    </div>
                    
                    {/* Risk Level */}
                    <div className="mt-4">
                      {result && result.risk_score > 0.5 ? (
                        <Alert variant="destructive">
                          <AlertTriangle className="h-4 w-4" />
                          <AlertDescription>
                            <strong>High Risk:</strong> Potential vishing indicators detected
                          </AlertDescription>
                        </Alert>
                      ) : result ? (
                        <Alert>
                          <CheckCircle className="h-4 w-4" />
                          <AlertDescription>
                            <strong>Low Risk:</strong> No significant vishing indicators
                          </AlertDescription>
                        </Alert>
                      ) : (
                        <div className="text-muted-foreground">Analyzing...</div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Results Details */}
            {result && (
              <Card>
                <CardHeader>
                  <CardTitle>Analysis Results</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <h4 className="font-semibold mb-2">Alert/Message</h4>
                      <p className="text-sm bg-muted p-3 rounded-lg">{result.alert ?? result.alert_message ?? ""}</p>
                    </div>
                    <div>
                      <h4 className="font-semibold mb-2">Language Info</h4>
                      <p className="text-sm bg-muted p-3 rounded-lg">{result.language ?? result.language_info ?? ""}</p>
                    </div>
                    {(result.gender) && (
                      <div>
                        <h4 className="font-semibold mb-2">Speaker Gender</h4>
                        <p className="text-sm bg-muted p-3 rounded-lg">
                          {(() => {
                            const val = (result.gender || "").toString().trim();
                            if (!val) return "(Not provided)";
                            const pretty = val.charAt(0).toUpperCase() + val.slice(1).toLowerCase();
                            return result.gender_confidence !== undefined
                              ? `${pretty} (${Math.round((result.gender_confidence as number) * 100)}% confidence)`
                              : pretty;
                          })()}
                        </p>
                      </div>
                    )}
                  </div>
                  
                  <div>
                    <h4 className="font-semibold mb-2">Transcribed Text</h4>
                    <div className="text-sm bg-muted p-3 rounded-lg whitespace-pre-wrap max-h-32 overflow-y-auto">
                      {result.text ?? result.transcribed_text ?? "(No transcription available)"}
                    </div>
                  </div>
                  
                  {result.matched_keywords && result.matched_keywords.length > 0 && (
                    <div>
                      <h4 className="font-semibold mb-2">Detected Keywords</h4>
                      <div className="space-y-1">
                        {result.matched_keywords.map((keyword, idx) => (
                          <div key={idx} className="text-sm p-2 rounded border bg-red-500/10 dark:bg-red-500/20 border-red-500/30 text-foreground">
                            <strong>{keyword.base}</strong> → {keyword.variant} 
                            <span className="text-xs text-muted-foreground ml-2">
                              (score: {keyword.score}, weight: {keyword.weight})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Voice Analysis History */}
            {showHistory && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <History className="w-5 h-5" />
                    Voice Analysis History
                    {loadingHistory && <span className="text-sm text-muted-foreground">(Loading...)</span>}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {history.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No voice analysis history found.</p>
                      <p className="text-sm">Your analysis results will appear here after you analyze audio files.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {history.map((item) => {
                        const riskLevel = getRiskLevel(item.risk_assessment_score);
                        return (
                          <Card key={item.id} className="border-l-4 border-l-primary">
                            <CardContent className="p-4">
                              <div className="flex items-start justify-between mb-3">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-2">
                                    <h4 className="font-semibold">{item.filename}</h4>
                                    <Badge variant={riskLevel.color as any}>
                                      {riskLevel.level} Risk ({Math.round(item.risk_assessment_score * 100)}%)
                                    </Badge>
                                  </div>
                                  <div className="flex items-center gap-4 text-sm text-muted-foreground mb-2">
                                    <span className="flex items-center gap-1">
                                      <Calendar className="w-3 h-3" />
                                      {formatDate(item.analysis_date)}
                                    </span>
                                    <span className="flex items-center gap-1">
                                      <Clock className="w-3 h-3" />
                                      {item.language_info}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                <div>
                                  <h5 className="font-medium mb-1">Alert Message</h5>
                                  <p className="bg-muted p-2 rounded text-xs">{item.alert_message}</p>
                                </div>
                                <div>
                                  <h5 className="font-medium mb-1">Detected Keywords</h5>
                                  <p className="bg-muted p-2 rounded text-xs">
                                    {item.detected_keywords || "None detected"}
                                  </p>
                                </div>
                              </div>
                              
                              <div className="mt-3">
                                <h5 className="font-medium mb-1">Transcribed Text</h5>
                                <div className="bg-muted p-2 rounded text-xs max-h-20 overflow-y-auto">
                                  {item.transcribed_text || "No transcription available"}
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default VoiceAnalyzer;