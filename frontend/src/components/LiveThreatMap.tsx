import React, { useState, useEffect } from 'react';

const LiveThreatMap: React.FC = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    // Simulate loading time for the iframe
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  const handleIframeLoad = () => {
    setIsLoading(false);
  };

  const handleIframeError = () => {
    setIsLoading(false);
    setMapError(true);
  };

  return (
    <div className="relative w-full h-96 rounded-lg overflow-hidden border border-border/50 bg-gradient-to-br from-slate-900 to-slate-800">
      {/* Loading State */}
      {isLoading && (
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center z-10">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-cyber-teal border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-sm text-muted-foreground">Loading Live Threat Map</p>
          </div>
        </div>
      )}

      {/* Error State */}
      {mapError && (
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center z-10">
          <div className="text-center">
            <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <p className="text-sm text-muted-foreground mb-2">Failed to load threat map</p>
            <button 
              onClick={() => {
                setMapError(false);
                setIsLoading(true);
                // Reload the iframe
                const iframe = document.querySelector('iframe[src*="radware"]') as HTMLIFrameElement;
                if (iframe) {
                  iframe.src = iframe.src;
                }
              }}
              className="text-xs text-cyber-teal hover:text-cyber-blue transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Embedded Map */}
      <div className="absolute inset-0">
        <iframe
          src="https://livethreatmap.radware.com/"
          className="w-full h-full border-0"
          title="Radware Live Threat Map"
          loading="lazy"
          onLoad={handleIframeLoad}
          onError={handleIframeError}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          allow="fullscreen"
        />
      </div>
    </div>
  );
};

export default LiveThreatMap;
