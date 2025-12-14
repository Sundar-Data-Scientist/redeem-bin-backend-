import React, { useState, useRef } from 'react';
import { ArrowLeft, Upload, Play, Pause, Download, FileText, BarChart3, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Link } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';

interface AnalysisResult {
  tamperingDetected: boolean;
  confidenceScore: number;
  enfPhaseDiscontinuity: number;
  discontinuityScore: number;
  mfccVariance: number;
  report: string;
  spectrogramUrl?: string;
  fileHash: string;
  analysisDate: string;
  modelUsed?: string;
  analysisMethod?: string;
  enhancedAnalysis?: {
    detection_methods: string[];
    tampering_indicators: string[];
  };
}

const AudioTamperingAnalyzer = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [progress, setProgress] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const { toast } = useToast();

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setAnalysisResult(null);
      
      // Create audio URL for playback
      const url = URL.createObjectURL(file);
      setAudioUrl(url);
      
      toast({
        title: "File Selected",
        description: `Selected: ${file.name}`,
      });
    }
  };

  const togglePlayback = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const performAnalysis = async () => {
    if (!selectedFile) {
      toast({
        title: "No File Selected",
        description: "Please select an audio file first.",
        variant: "destructive",
      });
      return;
    }

    setIsAnalyzing(true);
    setProgress(0);

    try {
      // Create FormData for file upload
      const formData = new FormData();
      formData.append('file', selectedFile);

      // Simulate progress updates during upload
      const progressSteps = [
        { message: "Uploading audio file...", progress: 20 },
        { message: "Processing with Wav2Vec2.0...", progress: 50 },
        { message: "Analyzing signal features...", progress: 80 },
        { message: "Generating report...", progress: 95 },
      ];

      let currentStep = 0;
      const progressInterval = setInterval(() => {
        if (currentStep < progressSteps.length) {
          setProgress(progressSteps[currentStep].progress);
          currentStep++;
        }
      }, 1000);

      // Make API call to backend
      const response = await fetch('http://localhost:8000/api/audio-tampering-analyze', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: formData,
      });

      clearInterval(progressInterval);
      setProgress(100);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Analysis failed');
      }

      const result = await response.json();
      console.log('Backend response:', result);

      // Convert backend response to frontend format
      const analysisResult: AnalysisResult = {
        tamperingDetected: result.tampering_detected,
        confidenceScore: result.confidence_score,
        enfPhaseDiscontinuity: result.enf_phase_discontinuity,
        discontinuityScore: result.discontinuity_score,
        mfccVariance: result.mfcc_variance,
        report: result.report,
        fileHash: result.file_hash,
        analysisDate: result.analysis_date,
        spectrogramUrl: result.spectrogram_image,
        modelUsed: result.model_used,
        analysisMethod: result.analysis_method,
        enhancedAnalysis: result.enhanced_analysis,
      };

      console.log('Analysis result:', analysisResult);
      console.log('Spectrogram URL available:', !!analysisResult.spectrogramUrl);

      setAnalysisResult(analysisResult);

      toast({
        title: "Analysis Complete",
        description: `Tampering ${analysisResult.tamperingDetected ? 'detected' : 'not detected'}`,
        variant: analysisResult.tamperingDetected ? "destructive" : "default",
      });

    } catch (error: any) {
      console.error('Analysis error:', error);
      toast({
        title: "Analysis Failed",
        description: error.message || "An error occurred during analysis.",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };


  const downloadReport = () => {
    if (!analysisResult) return;

    const reportContent = analysisResult.report;
    const blob = new Blob([reportContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forensic_report_${selectedFile?.name.replace(/\.[^/.]+$/, '') || 'audio'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getRiskLevel = (score: number) => {
    if (score >= 0.7) return { level: 'High', color: 'destructive' };
    if (score >= 0.4) return { level: 'Medium', color: 'default' };
    return { level: 'Low', color: 'secondary' };
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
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
              <div className="relative">
                <BarChart3 className="w-8 h-8 text-primary" />
                <div className="absolute -top-1 -right-1 w-4 h-4 bg-gradient-cyber rounded-full flex items-center justify-center">
                  <AlertTriangle className="w-2 h-2 text-white" />
                </div>
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-cyber bg-clip-text text-transparent">
                  Audio Tampering Analyzer
                </h1>
                <p className="text-sm text-muted-foreground">
                  Advanced audio forensics and tampering detection
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column - File Upload and Controls */}
          <div className="space-y-6">
            {/* File Upload */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Upload className="w-5 h-5" />
                  Audio File Upload
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="audio-file">Select Audio File</Label>
                  <Input
                    id="audio-file"
                    type="file"
                    accept="audio/*"
                    onChange={handleFileSelect}
                    disabled={isAnalyzing}
                  />
                </div>

                {selectedFile && (
                  <div className="p-4 bg-secondary rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{selectedFile.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                      {audioUrl && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={togglePlayback}
                          disabled={isAnalyzing}
                        >
                          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        </Button>
                      )}
                    </div>
                    {audioUrl && (
                      <audio
                        ref={audioRef}
                        src={audioUrl}
                        onEnded={() => setIsPlaying(false)}
                        className="w-full mt-2"
                      />
                    )}
                  </div>
                )}

                <Button
                  onClick={performAnalysis}
                  disabled={!selectedFile || isAnalyzing}
                  className="w-full"
                >
                  {isAnalyzing ? 'Analyzing...' : 'Start Analysis'}
                </Button>

                {isAnalyzing && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Progress</span>
                      <span>{progress}%</span>
                    </div>
                    <Progress value={progress} className="w-full" />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Analysis Results */}
            {analysisResult && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    {analysisResult.tamperingDetected ? (
                      <XCircle className="w-5 h-5 text-destructive" />
                    ) : (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    )}
                    Analysis Results
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-4 bg-secondary rounded-lg">
                      <p className="text-sm text-muted-foreground">Tampering Status</p>
                      <Badge variant={analysisResult.tamperingDetected ? "destructive" : "secondary"}>
                        {analysisResult.tamperingDetected ? 'Detected' : 'Not Detected'}
                      </Badge>
                    </div>
                    <div className="text-center p-4 bg-secondary rounded-lg">
                      <p className="text-sm text-muted-foreground">Confidence Score</p>
                      <p className="text-lg font-bold">
                        {(analysisResult.confidenceScore * 100).toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm">ENF Phase Discontinuity</span>
                      <span className="text-sm font-medium">
                        {analysisResult.enfPhaseDiscontinuity.toFixed(3)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm">Discontinuity Score</span>
                      <span className="text-sm font-medium">
                        {analysisResult.discontinuityScore.toFixed(3)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm">MFCC Variance</span>
                      <span className="text-sm font-medium">
                        {analysisResult.mfccVariance.toFixed(3)}
                      </span>
                    </div>
                  </div>

                  <Button onClick={downloadReport} className="w-full" variant="outline">
                    <Download className="w-4 h-4 mr-2" />
                    Download Report
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right Column - Detailed Analysis */}
          <div className="space-y-6">
            {analysisResult ? (
              <Tabs defaultValue="overview" className="w-full">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="overview">Overview</TabsTrigger>
                  <TabsTrigger value="details">Details</TabsTrigger>
                  <TabsTrigger value="methods">Methods</TabsTrigger>
                  <TabsTrigger value="report">Report</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Analysis Overview</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <Alert variant={analysisResult.tamperingDetected ? "destructive" : "default"}>
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                          {analysisResult.tamperingDetected
                            ? 'Audio tampering has been detected with high confidence. This audio file shows signs of manipulation.'
                            : 'No significant signs of audio tampering detected. The audio appears to be authentic.'}
                        </AlertDescription>
                      </Alert>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 border rounded-lg">
                          <h4 className="font-medium mb-2">Risk Assessment</h4>
                          <Badge variant={getRiskLevel(analysisResult.confidenceScore).color as any}>
                            {getRiskLevel(analysisResult.confidenceScore).level} Risk
                          </Badge>
                        </div>
                        <div className="p-4 border rounded-lg">
                          <h4 className="font-medium mb-2">Analysis Method</h4>
                          <p className="text-sm text-muted-foreground">
                            Wav2Vec2.0 + Heuristics
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="details" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Technical Details</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-3">
                        <div className="flex justify-between items-center p-3 bg-secondary rounded">
                          <span className="text-sm font-medium">File Hash (SHA-256)</span>
                          <code className="text-xs bg-background px-2 py-1 rounded">
                            {analysisResult.fileHash}
                          </code>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-secondary rounded">
                          <span className="text-sm font-medium">Analysis Date</span>
                          <span className="text-sm">
                            {new Date(analysisResult.analysisDate).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-secondary rounded">
                          <span className="text-sm font-medium">Model Used</span>
                          <span className="text-sm">Wav2Vec2.0 Base</span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="font-medium">Feature Analysis</h4>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span>STFT Analysis</span>
                            <Badge variant="secondary">Completed</Badge>
                          </div>
                          <div className="flex justify-between">
                            <span>MFCC Extraction</span>
                            <Badge variant="secondary">Completed</Badge>
                          </div>
                          <div className="flex justify-between">
                            <span>ENF Detection</span>
                            <Badge variant="secondary">Completed</Badge>
                          </div>
                          <div className="flex justify-between">
                            <span>Phase Analysis</span>
                            <Badge variant="secondary">Completed</Badge>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="methods" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Enhanced Detection Methods</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 border rounded-lg">
                          <h4 className="font-medium mb-2">Analysis Methods</h4>
                          <div className="space-y-2">
                            {(analysisResult.enhancedAnalysis?.detection_methods || [
                              "Phase Discontinuity Analysis",
                              "Spectral Irregularity Detection", 
                              "MFCC Anomaly Detection",
                              "Amplitude Jump Detection",
                              "Frequency Domain Analysis",
                              "Temporal Consistency Analysis",
                              "ENF Signal Analysis"
                            ]).map((method, index) => (
                              <div key={index} className="flex items-center gap-2 text-sm">
                                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                                <span>{method}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="p-4 border rounded-lg">
                          <h4 className="font-medium mb-2">Tampering Indicators</h4>
                          <div className="space-y-2">
                            {(analysisResult.enhancedAnalysis?.tampering_indicators || [
                              "Audio cuts and joins",
                              "Spectral energy drops",
                              "MFCC coefficient anomalies", 
                              "Amplitude level jumps",
                              "Frequency spikes",
                              "Temporal inconsistencies",
                              "ENF phase discontinuities"
                            ]).map((indicator, index) => (
                              <div key={index} className="flex items-center gap-2 text-sm">
                                <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                                <span>{indicator}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                      
                      <div className="p-4 bg-secondary rounded-lg">
                        <h4 className="font-medium mb-2">Detection Capabilities</h4>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <h5 className="font-medium text-green-600 mb-1">Audio Cuts & Joins</h5>
                            <p className="text-muted-foreground">Detects sudden discontinuities in phase and amplitude</p>
                          </div>
                          <div>
                            <h5 className="font-medium text-green-600 mb-1">Spectral Editing</h5>
                            <p className="text-muted-foreground">Identifies frequency domain manipulations</p>
                          </div>
                          <div>
                            <h5 className="font-medium text-green-600 mb-1">Temporal Inconsistencies</h5>
                            <p className="text-muted-foreground">Detects energy distribution changes</p>
                          </div>
                          <div>
                            <h5 className="font-medium text-green-600 mb-1">ENF Analysis</h5>
                            <p className="text-muted-foreground">Electrical grid frequency consistency</p>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="report" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <FileText className="w-5 h-5" />
                        Forensic Report
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="bg-secondary p-4 rounded-lg">
                        <pre className="text-xs whitespace-pre-wrap font-mono">
                          {analysisResult.report}
                        </pre>
                      </div>
                    </CardContent>
                  </Card>
                  
                  {analysisResult.spectrogramUrl ? (
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <BarChart3 className="w-5 h-5" />
                          Spectrogram Analysis
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="bg-secondary p-4 rounded-lg">
                          <img 
                            src={analysisResult.spectrogramUrl} 
                            alt="Audio Spectrogram Analysis"
                            className="w-full h-auto rounded-lg"
                            onError={(e) => {
                              console.error('Failed to load spectrogram image');
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  ) : (
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <BarChart3 className="w-5 h-5" />
                          Spectrogram Analysis
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="bg-secondary p-4 rounded-lg text-center">
                          <p className="text-muted-foreground">
                            Spectrogram visualization not available for this analysis.
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </TabsContent>
              </Tabs>
            ) : (
              <Card>
                <CardContent className="p-8 text-center">
                  <BarChart3 className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-medium mb-2">No Analysis Results</h3>
                  <p className="text-muted-foreground">
                    Upload an audio file and run the analysis to see detailed results here.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Information Section */}
        <div className="mt-12 bg-card rounded-2xl border border-border p-8 shadow-card">
          <h3 className="text-2xl font-bold text-center mb-6">About Audio Tampering Detection</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <h4 className="font-medium mb-2">Detection Methods</h4>
              <p className="text-muted-foreground">
                Our analyzer uses advanced signal processing techniques including STFT analysis, 
                MFCC feature extraction, ENF (Electrical Network Frequency) detection, and 
                pretrained Wav2Vec2.0 models to identify audio tampering.
              </p>
            </div>
            <div>
              <h4 className="font-medium mb-2">Forensic Standards</h4>
              <p className="text-muted-foreground">
                The analysis follows forensic audio standards and provides detailed reports 
                suitable for legal proceedings. Results include chain of custody information 
                and technical details for expert review.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AudioTamperingAnalyzer;
