import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Search, Shield, Globe, MapPin, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

const IpHeader = () => {
  const [ipAddress, setIpAddress] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<any>(null);

  const handleAnalysis = async () => {
    if (!ipAddress.trim()) return;
    
    setIsAnalyzing(true);
    // Simulate analysis
    setTimeout(() => {
      setAnalysis({
        ip: ipAddress,
        country: "United States",
        city: "New York",
        isp: "Comcast Cable",
        timezone: "America/New_York",
        coordinates: { lat: 40.7128, lon: -74.0060 },
        security: {
          isProxy: false,
          isVpn: false,
          isTor: false,
          threatLevel: "Low"
        }
      });
      setIsAnalyzing(false);
    }, 2000);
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
                <Search className="w-8 h-8 text-primary" />
                <div className="absolute -top-1 -right-1 w-4 h-4 bg-gradient-cyber rounded-full flex items-center justify-center">
                  <Shield className="w-2 h-2 text-white" />
                </div>
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-cyber bg-clip-text text-transparent">
                  IP Header Analysis
                </h1>
                <p className="text-sm text-muted-foreground">
                  Comprehensive IP header analysis for network forensics
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          {/* Input Section */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Search className="w-5 h-5" />
                IP Address Analysis
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4">
                <Input
                  placeholder="Enter IP address (e.g., 8.8.8.8)"
                  value={ipAddress}
                  onChange={(e) => setIpAddress(e.target.value)}
                  className="flex-1"
                />
                <Button 
                  onClick={handleAnalysis}
                  disabled={!ipAddress.trim() || isAnalyzing}
                  className="bg-gradient-cyber"
                >
                  {isAnalyzing ? "Analyzing..." : "Analyze"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Results */}
          {analysis && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Globe className="w-5 h-5" />
                    Location Information
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-muted-foreground" />
                        <span className="font-medium">Location:</span>
                        <span>{analysis.city}, {analysis.country}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Wifi className="w-4 h-4 text-muted-foreground" />
                        <span className="font-medium">ISP:</span>
                        <span>{analysis.isp}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Timezone:</span>
                        <span>{analysis.timezone}</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Coordinates:</span>
                        <span>{analysis.coordinates.lat}, {analysis.coordinates.lon}</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="w-5 h-5" />
                    Security Assessment
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span>Proxy Detection:</span>
                      <Badge variant={analysis.security.isProxy ? "destructive" : "default"}>
                        {analysis.security.isProxy ? "Detected" : "Not Detected"}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>VPN Detection:</span>
                      <Badge variant={analysis.security.isVpn ? "destructive" : "default"}>
                        {analysis.security.isVpn ? "Detected" : "Not Detected"}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Tor Network:</span>
                      <Badge variant={analysis.security.isTor ? "destructive" : "default"}>
                        {analysis.security.isTor ? "Detected" : "Not Detected"}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Threat Level:</span>
                      <Badge variant="outline">
                        {analysis.security.threatLevel}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Information */}
          <Card className="mt-8">
            <CardHeader>
              <CardTitle>About IP Header Analysis</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 text-sm text-muted-foreground">
                <p>
                  IP Header Analysis provides comprehensive information about IP addresses including:
                </p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Geographic location and ISP information</li>
                  <li>Security assessment (proxy, VPN, Tor detection)</li>
                  <li>Network routing and header analysis</li>
                  <li>Threat intelligence and reputation scoring</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default IpHeader;
