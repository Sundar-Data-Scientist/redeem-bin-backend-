# Enhanced Email Analyzer Setup Guide

## Overview
The Enhanced Email Analyzer provides comprehensive email security analysis including:
- SPF, DKIM, and DMARC authentication checks
- IP geolocation and routing analysis
- Link threat detection with VirusTotal and URLScan.io
- Attachment analysis with hash calculation
- Advanced header investigation

## Required API Keys

### 1. VirusTotal API Key
- **Purpose**: Link threat detection and reputation analysis
- **Get it free at**: https://www.virustotal.com/gui/join-us
- **Rate limits**: 4 requests per minute (free tier)

### 2. URLScan.io API Key
- **Purpose**: Link screenshots and detailed analysis
- **Get it free at**: https://urlscan.io/user/signup
- **Rate limits**: 100 scans per day (free tier)

## Environment Configuration

Create a `.env` file in your project root:

```bash
# Email Analyzer API Keys
VITE_VIRUSTOTAL_API_KEY=your_actual_virustotal_key_here
VITE_URLSCAN_API_KEY=your_actual_urlscan_key_here
```

## Features Breakdown

### With API Keys (Full Mode)
✅ **Complete Link Analysis**
- VirusTotal reputation scores
- URLScan.io screenshots
- Malicious link detection
- Investigation tool links

✅ **Enhanced Security**
- Real-time threat intelligence
- Comprehensive risk assessment
- Professional-grade analysis

### Without API Keys (Limited Mode)
⚠️ **Basic Analysis Only**
- Header parsing and validation
- SPF/DKIM/DMARC checks
- Basic anomaly detection
- Attachment hash calculation
- No external threat intelligence

## Installation

1. Install dependencies:
```bash
npm install
# or
bun install
```

2. Set up environment variables (see above)

3. Run the development server:
```bash
npm run dev
# or
bun dev
```

## Usage

1. Navigate to the Email Analyzer page
2. Upload an .eml file or paste raw email content
3. Click "Analyze Email"
4. Review comprehensive security analysis results
5. Download reports in JSON or Markdown format

## Analysis Components

### Security Overview
- Authentication status (SPF, DKIM, DMARC)
- Security anomalies and warnings
- Overall risk assessment

### Headers Analysis
- Complete email header inspection
- Sender domain and origin IP
- Investigation results for suspicious patterns

### Route Analysis
- Email routing path visualization
- IP geolocation (city, country, coordinates)
- Network hop analysis

### Links Analysis
- URL extraction and categorization
- VirusTotal threat scores
- URLScan.io screenshots and verdicts
- Direct investigation tool links

### Attachments Analysis
- File metadata and size
- Cryptographic hashes (MD5, SHA1, SHA256)
- VirusTotal search integration
- Security investigation tools

## Technical Details

### Geolocation Service
- Uses ipapi.co (free tier)
- Provides city, country, latitude, longitude
- Fallback handling for errors

### Hash Calculation
- MD5, SHA1, SHA256 for attachments
- Content-based hashing when possible
- Fallback to filename-only when needed

### API Integration
- Asynchronous processing with polling
- Error handling and timeout management
- Rate limit consideration

## Troubleshooting

### Common Issues

1. **"API key not provided" errors**
   - Check your .env file configuration
   - Ensure keys are properly set
   - Restart the development server

2. **Slow analysis**
   - VirusTotal and URLScan.io have rate limits
   - Analysis time depends on API response times
   - Consider upgrading to paid API tiers for faster results

3. **Geolocation errors**
   - ipapi.co may have temporary issues
   - Some IPs may not have geolocation data
   - Analysis continues without geolocation

### Performance Tips

- Use .eml files for best results
- Large emails may take longer to process
- API calls are cached during the session
- Consider using paid API tiers for production use

## Security Notes

- API keys are stored in environment variables
- No sensitive data is logged or stored
- All analysis is performed client-side
- External API calls use HTTPS
- No email content is sent to external services

## Support

For issues or questions:
1. Check the browser console for error messages
2. Verify API key configuration
3. Test with a simple .eml file first
4. Check API service status pages

## Future Enhancements

- AI-powered threat assessment
- Additional security services integration
- Bulk email analysis
- Custom security rule configuration
- Advanced reporting templates
