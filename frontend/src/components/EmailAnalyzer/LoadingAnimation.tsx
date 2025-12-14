import { Mail, Shield, Search, Globe } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export const LoadingAnimation = () => {
  const steps = [
    { icon: Mail, text: "Parsing email headers...", delay: "0s" },
    { icon: Shield, text: "Checking authentication...", delay: "0.5s" },
    { icon: Search, text: "Extracting links and attachments...", delay: "1s" },
    { icon: Globe, text: "Analyzing network route...", delay: "1.5s" }
  ];

  return (
    <Card className="bg-gradient-card border-border shadow-card">
      <CardContent className="p-8">
        <div className="text-center mb-8">
          <div className="relative w-16 h-16 mx-auto mb-4">
            <div className="absolute inset-0 bg-gradient-cyber rounded-full animate-pulse-glow"></div>
            <div className="absolute inset-2 bg-background rounded-full flex items-center justify-center">
              <Mail className="w-6 h-6 text-primary" />
            </div>
          </div>
          <h3 className="text-xl font-semibold mb-2">Analyzing Email</h3>
          <p className="text-muted-foreground">
            Performing comprehensive security analysis...
          </p>
        </div>

        <div className="space-y-4">
          {steps.map((step, index) => (
            <div
              key={index}
              className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50"
              style={{
                animationDelay: step.delay,
                animation: `fadeInUp 0.5s ease-out ${step.delay} both`
              }}
            >
              <div className="relative">
                <step.icon className="w-5 h-5 text-primary" />
                <div className="absolute -inset-1 bg-primary/20 rounded-full animate-ping"></div>
              </div>
              <span className="text-sm">{step.text}</span>
              <div className="ml-auto">
                <div className="w-6 h-1 bg-secondary rounded overflow-hidden">
                  <div 
                    className="h-full bg-gradient-cyber animate-scan"
                    style={{ animationDelay: step.delay }}
                  ></div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 text-center text-sm text-muted-foreground">
          This may take a few moments depending on email complexity
        </div>
      </CardContent>
    </Card>
  );
};

// Add the keyframe animation to the global styles
const style = document.createElement('style');
style.textContent = `
  @keyframes fadeInUp {
    from {
      opacity: 0;
      transform: translateY(20px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
`;
document.head.appendChild(style);