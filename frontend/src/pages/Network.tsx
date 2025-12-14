import { Link } from "react-router-dom";
import { ArrowLeft, Network as NetworkIcon, Globe, Wifi, Shield } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const Network = () => {
  const tools = [
    {
      id: "network-analysis",
      title: "Network Analysis",
      description: "Comprehensive network traffic analysis and packet inspection for security forensics",
      icon: NetworkIcon,
      path: "#",
      comingSoon: true,
      gradient: "from-blue-500 to-cyan-500",
      features: ["Packet Analysis", "Traffic Monitoring", "Protocol Analysis", "Security Assessment"]
    },
    {
      id: "web-forensic",
      title: "Web Forensic",
      description: "Web application forensics and digital evidence extraction from web services",
      icon: Globe,
      path: "#",
      comingSoon: true,
      gradient: "from-green-500 to-teal-500",
      features: ["Web Log Analysis", "Session Tracking", "Cookie Forensics", "Cache Analysis"]
    },
    {
      id: "iot-forensic",
      title: "IoT Forensic",
      description: "Internet of Things device forensics and smart device analysis",
      icon: Wifi,
      path: "#",
      comingSoon: true,
      gradient: "from-purple-500 to-pink-500",
      features: ["Device Analysis", "Firmware Extraction", "Sensor Data", "Communication Logs"]
    },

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
                <NetworkIcon className="w-8 h-8 text-primary" />
                <div className="absolute -top-1 -right-1 w-4 h-4 bg-gradient-cyber rounded-full flex items-center justify-center">
                  <Shield className="w-2 h-2 text-white" />
                </div>
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-cyber bg-clip-text text-transparent">
                  Network Forensics
                </h1>
                <p className="text-sm text-muted-foreground">
                  Network security analysis and forensic investigation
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
              <NetworkIcon className="w-8 h-8 text-primary" />
            </div>
          </div>
          <h2 className="text-4xl font-bold mb-4">
            Network Analysis Tools
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Professional-grade tools for network traffic analysis, web forensics, and IoT device investigation.
            Choose the appropriate tool for your network security analysis.
          </p>
        </div>

        {/* Tools Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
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
                { (tool as any).comingSoon ? (
                  <Button disabled className="w-full opacity-70 cursor-not-allowed">Coming Soon</Button>
                ) : (
                  <Button asChild className="w-full bg-gradient-cyber shadow-cyber hover:shadow-glow transition-all">
                    <Link to={tool.path}>
                      Launch {tool.title}
                    </Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Additional Information */}
        <div className="bg-card rounded-2xl border border-border p-8 shadow-card">
          <h3 className="text-2xl font-bold text-center mb-6">About Network Forensics</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <h4 className="font-medium mb-2">Traffic Analysis</h4>
              <p className="text-muted-foreground">
                Analyze network packets, protocols, and traffic patterns to identify 
                security threats, data exfiltration, and network anomalies.
              </p>
            </div>
            <div>
              <h4 className="font-medium mb-2">IoT Investigation</h4>
              <p className="text-muted-foreground">
                Examine smart devices, sensors, and IoT networks for digital evidence, 
                security vulnerabilities, and forensic artifacts.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Network;
