import { useState, useEffect, useRef } from "react";
import { Upload, Mail, FileText, Zap, CheckCircle, AlertCircle, Mailbox, Key, Globe } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

interface FileUploadProps {
  onFileSelect: (content: string, filename: string) => void;
  isAnalyzing: boolean;
}

export const FileUpload = ({ onFileSelect, isAnalyzing }: FileUploadProps) => {
  const [pastedContent, setPastedContent] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [fetchedEmails, setFetchedEmails] = useState<any[]>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [autoAnalyzeEnabled, setAutoAnalyzeEnabled] = useState(true);
  const [autoAnalyzing, setAutoAnalyzing] = useState(false);
  const [autoAnalyzeSummary, setAutoAnalyzeSummary] = useState<{ analyzed:number; alerts_sent:number; threshold:number } | null>(null);
  const [emailProvider, setEmailProvider] = useState<string>('gmail');
  const [emailProviders, setEmailProviders] = useState<any>({});
  const [emailCredentials, setEmailCredentials] = useState({
    email: '',
    password: '',
    server: '',
    port: 993
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Fetch email providers on component mount
  useEffect(() => {
    const fetchEmailProviders = async () => {
      try {
        const response = await fetch('http://localhost:8000/api/email/providers', {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        });
        const data = await response.json();
        if (data.status === 'success') {
          setEmailProviders(data.providers);
        }
      } catch (error) {
        console.error('Error fetching email providers:', error);
      }
    };

    fetchEmailProviders();
  }, []);

  // Update credentials when provider changes
  useEffect(() => {
    if (emailProvider && emailProviders[emailProvider]) {
      const provider = emailProviders[emailProvider];
      setEmailCredentials(prev => ({
        ...prev,
        server: provider.server || '',
        port: provider.port || 993
      }));
    }
  }, [emailProvider, emailProviders]);

  const handleFileUpload = (file: File) => {
    if (!file.name.endsWith('.eml')) {
      toast({
        title: "Invalid File Type",
        description: "Please upload a .eml file",
        variant: "destructive"
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      onFileSelect(content, file.name);
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  const handlePastedAnalysis = () => {
    if (!pastedContent.trim()) {
      toast({
        title: "No Content",
        description: "Please paste email content first",
        variant: "destructive"
      });
      return;
    }
    onFileSelect(pastedContent, "pasted-email.eml");
  };

  // Email account integration functionality
  const connectEmail = async () => {
    if (!emailCredentials.email || !emailCredentials.password) {
      toast({
        title: "Missing Credentials",
        description: "Please enter email address and password",
        variant: "destructive"
      });
      return;
    }

    try {
      let endpoint = '';
      let requestBody: any = {};

      if (emailProvider === 'gmail') {
        endpoint = 'http://localhost:8000/api/email/connect-gmail';
        requestBody = {
          email: emailCredentials.email,
          password: emailCredentials.password
        };
      } else {
        endpoint = 'http://localhost:8000/api/email/connect-imap';
        requestBody = {
          email: emailCredentials.email,
          password: emailCredentials.password,
          provider: emailProvider,
          server: emailCredentials.server,
          port: emailCredentials.port
        };
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(requestBody)
      });
      
      const data = await response.json();
      
      if (data.status === 'success') {
        const providerName = emailProviders[emailProvider]?.name || emailProvider;
        toast({
          title: `${providerName} Connected`,
          description: `Connected successfully. ${data.unread_count} unread emails found.`,
        });
        fetchEmails();
      } else {
        toast({
          title: "Connection Failed",
          description: data.detail || data.message || "Failed to connect to email account",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Error connecting to email:', error);
      toast({
        title: "Connection Error",
        description: "Failed to connect to email account. Please check your credentials.",
        variant: "destructive"
      });
    }
  };

  const fetchEmails = async () => {
    setIsFetching(true);
    try {
      let endpoint = '';
      let requestBody: any = {};

      if (emailProvider === 'gmail') {
        endpoint = 'http://localhost:8000/api/email/fetch-gmail';
        requestBody = {
          email: emailCredentials.email,
          password: emailCredentials.password,
          limit: 20
        };
      } else {
        endpoint = 'http://localhost:8000/api/email/fetch-imap';
        requestBody = {
          email: emailCredentials.email,
          password: emailCredentials.password,
          provider: emailProvider,
          server: emailCredentials.server,
          port: emailCredentials.port,
          limit: 20
        };
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(requestBody)
      });
      
      const data = await response.json();
      
      if (data.status === 'success') {
        setFetchedEmails(data.emails);
        const providerName = emailProviders[emailProvider]?.name || emailProvider;
        toast({
          title: "Emails Fetched",
          description: `Successfully fetched ${data.count} emails from ${providerName}`,
        });
        if (autoAnalyzeEnabled) {
          await runAutoAnalyze();
        }
      } else {
        toast({
          title: "Fetch Failed",
          description: data.detail || "Failed to fetch emails",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Error fetching emails:', error);
      toast({
        title: "Fetch Error",
        description: "Failed to fetch emails",
        variant: "destructive"
      });
    } finally {
      setIsFetching(false);
    }
  };

  const runAutoAnalyze = async () => {
    setAutoAnalyzing(true);
    setAutoAnalyzeSummary(null);
    try {
      let requestBody: any = {};

      if (emailProvider === 'gmail') {
        requestBody = {
          provider: 'gmail',
          email: emailCredentials.email,
          password: emailCredentials.password,
          limit: 20,
          threshold: 70
        };
      } else {
        requestBody = {
          provider: emailProvider,
          email: emailCredentials.email,
          password: emailCredentials.password,
          server: emailCredentials.server,
          port: emailCredentials.port,
          limit: 20,
          threshold: 70
        };
      }

      const response = await fetch('http://localhost:8000/api/email/auto-analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(requestBody)
      });
      
      const data = await response.json();
      
      if (data.status === 'success') {
        setAutoAnalyzeSummary({
          analyzed: data.analyzed,
          alerts_sent: data.alerts_sent,
          threshold: data.threshold
        });
        toast({
          title: "Auto Analysis Complete",
          description: `Analyzed ${data.analyzed} emails. ${data.alerts_sent} alerts sent.`,
        });
      } else {
        toast({
          title: "Auto Analysis Failed",
          description: data.detail || "Failed to run auto analysis",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Error running auto analyze:', error);
      toast({
        title: "Auto Analysis Error",
        description: "Failed to run auto analysis",
        variant: "destructive"
      });
    } finally {
      setAutoAnalyzing(false);
    }
  };



  const analyzeFetchedEmail = async (email: any) => {
    try {
      // Prefer raw RFC822 from backend if provided; fallback to rebuilt EML
      const emlContent = email.raw ? email.raw : `From: ${email.from}
To: ${email.to}
Subject: ${email.subject}
Date: ${email.date}

${email.body}`;

      onFileSelect(emlContent, `fetched-${email.id}.eml`);
    } catch (error) {
      console.error('Error analyzing fetched email:', error);
      toast({
        title: "Analysis Error",
        description: "Failed to analyze the selected email",
        variant: "destructive"
      });
    }
  };

  return (
    <Card className="bg-gradient-card border-border shadow-card">
      <CardContent className="p-6">
        <Tabs defaultValue="upload" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3 bg-secondary">
            <TabsTrigger value="upload" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Upload className="w-4 h-4 mr-2" />
              Upload File
            </TabsTrigger>
            <TabsTrigger value="paste" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <FileText className="w-4 h-4 mr-2" />
              Paste Content
            </TabsTrigger>
            <TabsTrigger value="email-fetch" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Mailbox className="w-4 h-4 mr-2" />
              Fetch Emails
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="space-y-4">
            <div
              className={`border-2 border-dashed rounded-lg p-12 text-center transition-all ${
                dragActive 
                  ? "border-primary bg-primary/5 shadow-glow" 
                  : "border-border hover:border-primary/50"
              }`}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
            >
              <Mail className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">Upload Email File</h3>
              <p className="text-muted-foreground mb-4">
                Drag and drop your .eml file here, or click to browse
              </p>
              <input
                type="file"
                accept=".eml"
                onChange={handleFileInput}
                className="hidden"
                id="file-upload"
                disabled={isAnalyzing}
              />
              <label htmlFor="file-upload">
                <Button 
                  variant="default" 
                  className="bg-gradient-cyber shadow-cyber hover:shadow-glow transition-all"
                  disabled={isAnalyzing}
                  asChild
                >
                  <span>Choose File</span>
                </Button>
              </label>
            </div>
          </TabsContent>

          <TabsContent value="paste" className="space-y-4">
            <div className="space-y-4">
              <Textarea
                placeholder="Paste your raw email content here..."
                value={pastedContent}
                onChange={(e) => setPastedContent(e.target.value)}
                className="min-h-[200px] font-mono text-sm bg-secondary/50"
                disabled={isAnalyzing}
              />
              <Button
                onClick={handlePastedAnalysis}
                disabled={!pastedContent.trim() || isAnalyzing}
                className="w-full bg-gradient-cyber shadow-cyber hover:shadow-glow transition-all"
              >
                <Mail className="w-4 h-4 mr-2" />
                Analyze Email
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="email-fetch" className="space-y-4">
            <div className="space-y-4">
              <Alert>
                <Mailbox className="h-4 w-4" />
                <AlertDescription>
                  <strong>Email Account Integration:</strong> Connect to your email accounts (Gmail, Outlook, Yahoo, etc.) 
                  to automatically fetch and analyze emails for security threats.
                </AlertDescription>
              </Alert>
              
              {/* Email Provider Selection */}
              <div className="space-y-4">
                <div>
                  <Label htmlFor="email-provider">Email Provider</Label>
                  <Select value={emailProvider} onValueChange={(value: string) => setEmailProvider(value)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select email provider" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(emailProviders).map(([key, provider]: [string, any]) => (
                        <SelectItem key={key} value={key}>
                          {provider.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {emailProvider && emailProviders[emailProvider] && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {emailProviders[emailProvider].description}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label htmlFor="auto-analyze">Auto analyze after fetch (risk ≥ 70)</Label>
                    <p className="text-xs text-muted-foreground">Automatically run server-side analysis right after fetching.</p>
                  </div>
                  <Switch id="auto-analyze" checked={autoAnalyzeEnabled} onCheckedChange={setAutoAnalyzeEnabled} />
                </div>

                {/* Email Connection */}
                {emailProvider && emailProviders[emailProvider] && (
                  <div className="space-y-4 p-4 border rounded-lg">
                    <h3 className="text-lg font-semibold">
                      {emailProviders[emailProvider].name} Connection
                    </h3>
                    
                    {emailProviders[emailProvider].auth_type === 'app_password' && (
                      <Alert>
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>
                          <strong>Note:</strong> {emailProviders[emailProvider].setup_instructions}
                        </AlertDescription>
                      </Alert>
                    )}
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="email-address">Email Address</Label>
                        <Input
                          id="email-address"
                          type="email"
                          value={emailCredentials.email}
                          onChange={(e) => setEmailCredentials(prev => ({ ...prev, email: e.target.value }))}
                          placeholder="your@email.com"
                        />
                      </div>
                      <div>
                        <Label htmlFor="email-password">
                          {emailProviders[emailProvider].auth_type === 'app_password' ? 'App-Specific Password' : 'Password'}
                        </Label>
                        <Input
                          id="email-password"
                          type="password"
                          value={emailCredentials.password}
                          onChange={(e) => setEmailCredentials(prev => ({ ...prev, password: e.target.value }))}
                          placeholder={
                            emailProviders[emailProvider].auth_type === 'app_password' 
                              ? "App-specific password" 
                              : "Your password"
                          }
                        />
                      </div>
                    </div>
                    
                    {emailProvider !== 'gmail' && (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="email-server">Server</Label>
                          <Input
                            id="email-server"
                            value={emailCredentials.server}
                            onChange={(e) => setEmailCredentials(prev => ({ ...prev, server: e.target.value }))}
                            placeholder={emailProviders[emailProvider].server || "imap.example.com"}
                            disabled={emailProvider !== 'custom'}
                          />
                        </div>
                        <div>
                          <Label htmlFor="email-port">Port</Label>
                          <Input
                            id="email-port"
                            type="number"
                            value={emailCredentials.port}
                            onChange={(e) => setEmailCredentials(prev => ({ ...prev, port: parseInt(e.target.value) }))}
                            placeholder="993"
                            disabled={emailProvider !== 'custom'}
                          />
                        </div>
                      </div>
                    )}
                    
                    <Button
                      onClick={connectEmail}
                      disabled={isFetching || isAnalyzing || !emailCredentials.email || !emailCredentials.password}
                      className="w-full bg-gradient-cyber shadow-cyber hover:shadow-glow transition-all"
                    >
                      {isFetching ? (
                        <>
                          <div className="w-4 h-4 mr-2 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          Connecting...
                        </>
                      ) : (
                        <>
                          <Globe className="w-4 h-4 mr-2" />
                          Connect to {emailProviders[emailProvider].name}
                        </>
                      )}
                    </Button>

                    <Button
                      variant="outline"
                      onClick={runAutoAnalyze}
                      disabled={autoAnalyzing || isAnalyzing || !emailCredentials.email || !emailCredentials.password}
                      className="w-full"
                    >
                      {autoAnalyzing ? 'Analyzing…' : 'Run Auto Analyze Now'}
                    </Button>
                  </div>
                )}
              </div>

              {/* Fetched Emails List */}
              {fetchedEmails.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-green-500" />
                    <h4 className="font-semibold">Fetched Emails ({fetchedEmails.length})</h4>
                  </div>
                  
                  <div className="grid gap-3 max-h-80 overflow-y-auto">
                    {fetchedEmails.map((email, index) => (
                      <div
                        key={index}
                        className="p-4 bg-secondary/50 rounded-lg border hover:bg-secondary/70 transition-colors"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <Mail className="w-4 h-4 text-primary" />
                              <span className="font-medium text-sm">{email.from}</span>
                            </div>
                            <h5 className="font-semibold text-sm mb-1">{email.subject}</h5>
                            <p className="text-xs text-muted-foreground mb-2">{email.date}</p>
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {email.snippet || email.body}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            onClick={() => analyzeFetchedEmail(email)}
                            disabled={isAnalyzing}
                            className="bg-gradient-cyber shadow-cyber hover:shadow-glow ml-4"
                          >
                            Analyze
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {autoAnalyzeSummary && (
                    <div className="text-sm text-muted-foreground">
                      Auto Analysis: analyzed {autoAnalyzeSummary.analyzed}, alerts sent {autoAnalyzeSummary.alerts_sent} (≥ {autoAnalyzeSummary.threshold})
                    </div>
                  )}
                </div>
              )}

              {fetchedEmails.length === 0 && !isFetching && (
                <div className="text-center p-6 text-muted-foreground">
                  <Mailbox className="w-12 h-12 mx-auto mb-3" />
                  <p>No emails fetched yet. Connect to your email account to begin.</p>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};