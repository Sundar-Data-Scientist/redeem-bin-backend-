import { Link } from "react-router-dom";
import { ArrowLeft, Mail, Search, Phone, Smartphone, Shield } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const Communication = () => {
  const tools = [
    {
      id: "email-analyzer",
      title: "Email Analyzer",
      description: "Advanced email security analysis with SPF/DKIM/DMARC validation, IP geolocation, and threat detection",
      icon: Mail,
      path: "/email-analyzer",
      gradient: "from-blue-500 to-cyan-500",
      features: ["SPF/DKIM/DMARC", "IP Geolocation",  "Attachment Analysis"]
    },
    {
      id: "ip-header",
      title: "IP Header Analysis",
      description: "Comprehensive IP header analysis for network forensics and security investigation",
      icon: Search,
      path: "/ip-header",
      gradient: "from-green-500 to-teal-500",
      features: ["Header Parsing", "Geolocation", "ISP Information", "Security Assessment"]
    },
    {
      id: "call-analysis",
      title: "Call Analysis",
      description: "Telecommunications forensics and call data analysis for investigation purposes",
      icon: Phone,
      path: "/call-analysis",
      gradient: "from-purple-500 to-pink-500",
      features: ["Call Records", "Metadata Analysis", "Timeline Reconstruction", "Pattern Detection"]
    },
    {
      id: "app-forensic",
      title: "App Forensic",
      description: "Mobile application forensics and digital evidence extraction from apps",
      icon: Smartphone,
      path: "/app-forensic",
      gradient: "from-orange-500 to-red-500",
      features: ["App Data Extraction", "Chat Analysis", "File Recovery", "Timeline Analysis"]
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card shadow-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" asChild>
              <Link to="/">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Home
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
                  Communication Forensics
                </h1>
                <p className="text-sm text-muted-foreground">
                  Analyze communication data and digital conversations
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <div className="relative w-20 h-20 mx-auto mb-6">
            <div className="absolute inset-0 bg-gradient-cyber rounded-2xl shadow-cyber"></div>
            <div className="absolute inset-2 bg-background rounded-xl flex items-center justify-center">
              <Mail className="w-8 h-8 text-primary" />
            </div>
          </div>
          <h2 className="text-4xl font-bold mb-4">
            Communication Analysis Tools
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Professional-grade tools for analyzing emails, calls, mobile apps, and network communications.
            Choose the appropriate tool for your investigation.
          </p>
        </div>

        {/* Tools Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
          {tools.map((tool) => (
            <Card key={tool.id} className="group bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300 overflow-hidden">
              <CardHeader className="text-center pb-4">
                <div className={`w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br ${tool.gradient} p-4 group-hover:scale-110 transition-transform duration-300`}>
                  <tool.icon className="w-8 h-8 text-white" />
                </div>
                <CardTitle className="text-xl mb-2">{tool.title}</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {tool.description}
                </p>
              </CardHeader>
              <CardContent className="text-center">
                <div className="mb-4">
                  <div className="text-xs text-muted-foreground mb-2">Key Features:</div>
                  <div className="flex flex-wrap gap-1 justify-center">
                    {tool.features.map((feature, index) => (
                      <span key={index} className="px-2 py-1 text-xs bg-secondary rounded-full">
                        {feature}
                      </span>
                    ))}
                  </div>
                </div>
                <Button asChild className="w-full bg-gradient-cyber shadow-cyber hover:shadow-glow transition-all">
                  <Link to={tool.path}>
                    Launch {tool.title}
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>



        {/* Additional Information */}
        <div className="bg-card rounded-2xl border border-border p-8 shadow-card">
          <h3 className="text-2xl font-bold text-center mb-6">About Communication Forensics</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <h4 className="font-medium mb-2">Email Analysis</h4>
              <p className="text-muted-foreground">
                Comprehensive email security analysis including authentication checks, 
                threat detection, and metadata examination for forensic investigations.
              </p>
            </div>
            <div>
              <h4 className="font-medium mb-2">Mobile Forensics</h4>
              <p className="text-muted-foreground">
                Extract and analyze data from mobile applications, including chat logs, 
                call records, and digital evidence for legal and security purposes.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Communication;
