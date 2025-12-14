import { Shield, AlertTriangle, CheckCircle, ExternalLink, Globe, Clock, Link, Paperclip } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";

interface EmailAnalysis {
  filename: string;
  headers: Record<string, string>;
  links: string[];
  attachments: string[];
  route: Array<{
    hop: number;
    ip: string;
    geolocation?: {
      city?: string;
      country?: string;
      error?: string;
    };
  }>;
  sender_domain: string;
  origin_ip: string;
  spf_result: string;
  dkim_result: string;
  dmarc_result: string;
  anomalies: string[];
}

interface AnalysisResultsProps {
  analysis: EmailAnalysis;
}

export const AnalysisResults = ({ analysis }: AnalysisResultsProps) => {
  const getSecurityStatus = () => {
    const passCount = [
      analysis.spf_result === "pass",
      analysis.dkim_result === "pass",
      analysis.dmarc_result === "pass"
    ].filter(Boolean).length;

    if (passCount === 3) return { status: "secure", color: "success", icon: CheckCircle };
    if (passCount >= 1) return { status: "moderate", color: "warning", icon: AlertTriangle };
    return { status: "insecure", color: "destructive", icon: AlertTriangle };
  };

  const securityStatus = getSecurityStatus();

  return (
    <div className="space-y-6">
      {/* Security Overview */}
      <Card className="bg-gradient-card border-border shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            Security Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="text-center p-4 rounded-lg bg-secondary/50">
              <securityStatus.icon className={`w-8 h-8 mx-auto mb-2 text-${securityStatus.color}`} />
              <div className="font-semibold capitalize">{securityStatus.status}</div>
              <div className="text-sm text-muted-foreground">Overall Status</div>
            </div>
            
            <div className="text-center p-4 rounded-lg bg-secondary/50">
              <div className="text-2xl font-bold mb-1">{analysis.sender_domain}</div>
              <div className="text-sm text-muted-foreground">Sender Domain</div>
            </div>
            
            <div className="text-center p-4 rounded-lg bg-secondary/50">
              <div className="text-2xl font-bold mb-1">{analysis.origin_ip}</div>
              <div className="text-sm text-muted-foreground">Origin IP</div>
            </div>
            
            <div className="text-center p-4 rounded-lg bg-secondary/50">
              <div className="text-2xl font-bold mb-1">{analysis.anomalies.length}</div>
              <div className="text-sm text-muted-foreground">Anomalies</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Authentication Results */}
      <Card className="bg-gradient-card border-border shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-primary" />
            Authentication Results
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-center justify-between p-4 rounded-lg bg-secondary/50">
              <span className="font-medium">SPF</span>
              <Badge variant={analysis.spf_result === "pass" ? "default" : "destructive"}>
                {analysis.spf_result}
              </Badge>
            </div>
            <div className="flex items-center justify-between p-4 rounded-lg bg-secondary/50">
              <span className="font-medium">DKIM</span>
              <Badge variant={analysis.dkim_result === "pass" ? "default" : "destructive"}>
                {analysis.dkim_result}
              </Badge>
            </div>
            <div className="flex items-center justify-between p-4 rounded-lg bg-secondary/50">
              <span className="font-medium">DMARC</span>
              <Badge variant={analysis.dmarc_result === "pass" ? "default" : "destructive"}>
                {analysis.dmarc_result}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Anomalies */}
      {analysis.anomalies.length > 0 && (
        <Card className="bg-gradient-danger border-destructive/50 shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive-foreground">
              <AlertTriangle className="w-5 h-5" />
              Security Anomalies ({analysis.anomalies.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {analysis.anomalies.map((anomaly, index) => (
                <div key={index} className="flex items-center gap-2 p-3 bg-destructive/10 rounded-lg">
                  <AlertTriangle className="w-4 h-4 text-destructive flex-shrink-0" />
                  <span className="text-sm">{anomaly}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detailed Analysis Tabs */}
      <Card className="bg-gradient-card border-border shadow-card">
        <CardContent className="p-6">
          <Tabs defaultValue="route" className="space-y-6">
            <TabsList className="grid w-full grid-cols-4 bg-secondary">
              <TabsTrigger value="route" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <Globe className="w-4 h-4 mr-2" />
                Route
              </TabsTrigger>
              <TabsTrigger value="headers" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <Clock className="w-4 h-4 mr-2" />
                Headers
              </TabsTrigger>
              <TabsTrigger value="links" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <Link className="w-4 h-4 mr-2" />
                Links ({analysis.links.length})
              </TabsTrigger>
              <TabsTrigger value="attachments" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <Paperclip className="w-4 h-4 mr-2" />
                Attachments ({analysis.attachments.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="route" className="space-y-4">
              <div className="space-y-3">
                {analysis.route.map((hop) => (
                  <div key={hop.hop} className="flex items-center gap-4 p-4 bg-secondary/50 rounded-lg">
                    <div className="flex-shrink-0 w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-semibold">
                      {hop.hop}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium">{hop.ip}</div>
                      {hop.geolocation && !hop.geolocation.error && (
                        <div className="text-sm text-muted-foreground">
                          {hop.geolocation.city}, {hop.geolocation.country}
                        </div>
                      )}
                    </div>
                    <Button variant="outline" size="sm" asChild>
                      <a href={`https://www.virustotal.com/gui/search/${hop.ip}`} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </Button>
                  </div>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="headers" className="space-y-4">
              <div className="space-y-3">
                {Object.entries(analysis.headers).map(([key, value]) => (
                  <div key={key} className="p-4 bg-secondary/50 rounded-lg">
                    <div className="font-medium text-sm text-primary mb-1">{key}</div>
                    <div className="text-sm break-all">{value}</div>
                  </div>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="links" className="space-y-4">
              {analysis.links.length > 0 ? (
                <div className="space-y-3">
                  {analysis.links.map((link, index) => (
                    <div key={index} className="flex items-center justify-between p-4 bg-secondary/50 rounded-lg">
                      <div className="flex-1 truncate mr-4">
                        <div className="font-medium text-sm">{link}</div>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" asChild>
                          <a href={`https://www.virustotal.com/gui/search/${encodeURIComponent(link)}`} target="_blank" rel="noopener noreferrer">
                            VT
                          </a>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                          <a href={`https://urlscan.io/search/#${encodeURIComponent(link)}`} target="_blank" rel="noopener noreferrer">
                            URLScan
                          </a>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No links found in this email
                </div>
              )}
            </TabsContent>

            <TabsContent value="attachments" className="space-y-4">
              {analysis.attachments.length > 0 ? (
                <div className="space-y-3">
                  {analysis.attachments.map((attachment, index) => (
                    <div key={index} className="flex items-center justify-between p-4 bg-secondary/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <Paperclip className="w-4 h-4 text-muted-foreground" />
                        <span className="font-medium">{attachment}</span>
                      </div>
                      <Button variant="outline" size="sm" asChild>
                        <a href={`https://www.virustotal.com/gui/search/${encodeURIComponent(attachment)}`} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No attachments found in this email
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};