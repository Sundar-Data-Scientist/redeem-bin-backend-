# Enhanced Email Analysis Database Integration

This document describes the database integration for enhanced email analysis with Ollama AI reports in Email Scan Guardian.

## Overview

The enhanced email analysis system now automatically saves all analysis results to a PostgreSQL database, including:
- Email metadata (filename, sender domain, origin IP)
- Security authentication results (SPF, DKIM, DMARC)
- AI-generated forensic reports from Ollama
- Security anomalies and threat indicators
- Analysis statistics (links, attachments, route hops)

## Database Schema

### Enhanced Email Analysis Table

```sql
CREATE TABLE enhanced_email_analysis (
    id SERIAL PRIMARY KEY,
    analysis_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    filename VARCHAR(255) NOT NULL,
    sender_domain VARCHAR(255),
    origin_ip VARCHAR(45),
    spf_result VARCHAR(50),
    dkim_result VARCHAR(50),
    dmarc_result VARCHAR(50),
    system_verdict VARCHAR(100),
    ai_report TEXT,
    ai_report_status VARCHAR(50),
    ai_model VARCHAR(100),
    anomalies TEXT,
    links_count INTEGER DEFAULT 0,
    attachments_count INTEGER DEFAULT 0,
    route_hops INTEGER DEFAULT 0,
    user_email VARCHAR(255)
);
```

### Fields Description

- **id**: Unique identifier for each analysis
- **analysis_date**: Timestamp when analysis was performed
- **filename**: Name of the analyzed email file
- **sender_domain**: Domain of the email sender
- **origin_ip**: IP address where the email originated
- **spf_result**: SPF authentication result (pass/fail)
- **dkim_result**: DKIM signature verification result
- **dmarc_result**: DMARC policy compliance result
- **system_verdict**: Automated security assessment (Safe/Suspicious/Malicious)
- **ai_report**: Full text of the Ollama-generated forensic report
- **ai_report_status**: Status of AI report generation (success/error)
- **ai_model**: Ollama model used for report generation
- **anomalies**: Comma-separated list of security anomalies detected
- **links_count**: Number of links found in the email
- **attachments_count**: Number of attachments
- **route_hops**: Number of email routing hops
- **user_email**: Email of the user who performed the analysis

## API Endpoints

### Save Enhanced Email Analysis

**POST** `/api/email-analyze-enhanced`

Saves enhanced email analysis results to the database.

**Request Body:**
```json
{
    "filename": "email.eml",
    "sender_domain": "example.com",
    "origin_ip": "192.168.1.100",
    "spf_result": "pass",
    "dkim_result": "pass",
    "dmarc_result": "pass",
    "system_verdict": "Safe",
    "ai_report": "AI generated report content...",
    "ai_report_status": "success",
    "ai_model": "llama3:8b",
    "anomalies": ["None detected"],
    "links_count": 2,
    "attachments_count": 1,
    "route_hops": 3
}
```

**Response:**
```json
{
    "status": "success",
    "message": "Enhanced email analysis saved to database",
    "analysis_id": "saved"
}
```

### Get Enhanced Email Analysis History

**GET** `/api/enhanced-email-analysis/history`

Retrieves the enhanced email analysis history for the authenticated user.

**Response:**
```json
[
    {
        "id": 1,
        "analysis_date": "2024-01-15T10:30:00Z",
        "filename": "email.eml",
        "sender_domain": "example.com",
        "origin_ip": "192.168.1.100",
        "spf_result": "pass",
        "dkim_result": "pass",
        "dmarc_result": "pass",
        "system_verdict": "Safe",
        "ai_report": "AI generated report content...",
        "ai_report_status": "success",
        "ai_model": "llama3:8b",
        "anomalies": "None detected",
        "links_count": 2,
        "attachments_count": 1,
        "route_hops": 3
    }
]
```

## Frontend Integration

### Automatic Database Saving

When an email is analyzed using the enhanced analyzer:

1. **Email Analysis**: The `parseEnhancedEmail` function processes the email
2. **AI Report Generation**: Ollama generates a forensic analysis report
3. **Database Save**: Results are automatically saved via the API endpoint
4. **History Display**: Results appear in the Scan History page

### Scan History Page

The Scan History page now includes three tabs:
- **Vulnerability Scans**: Traditional vulnerability scan results
- **Email Analysis**: Basic email analysis history
- **Enhanced Email Analysis**: Detailed email analysis with AI reports

## Database Functions

### `save_enhanced_email_analysis_results()`

Python function that handles saving enhanced email analysis to the database.

**Parameters:**
- `filename`: Email filename
- `sender_domain`: Sender domain
- `origin_ip`: Origin IP address
- `spf_result`: SPF authentication result
- `dkim_result`: DKIM verification result
- `dmarc_result`: DMARC compliance result
- `system_verdict`: Security verdict
- `ai_report`: AI-generated report content
- `ai_report_status`: Report generation status
- `ai_model`: AI model used
- `anomalies`: List of security anomalies
- `links_count`: Number of links
- `attachments_count`: Number of attachments
- `route_hops`: Number of routing hops
- `user_email`: User's email address

## Usage Workflow

### 1. Email Analysis
1. Upload an email file (.eml) to the Email Analyzer
2. The system performs comprehensive security analysis
3. Ollama generates a forensic analysis report
4. All results are automatically saved to the database

### 2. View History
1. Navigate to Scan History page
2. Select "Enhanced Email Analysis" tab
3. View detailed analysis results with AI reports
4. Download AI reports as text files

### 3. Database Management
- Results are stored per user (user_email field)
- Analysis history is limited to 100 most recent entries
- All data is timestamped for audit purposes

## Security Features

- **User Isolation**: Each user only sees their own analysis results
- **Authentication Required**: All API endpoints require valid authentication
- **Data Validation**: Input validation on all database fields
- **Error Handling**: Comprehensive error handling and logging

## Testing

Use the provided test script to verify database integration:

```bash
python test_database_integration.py
```

This script tests:
- Backend connectivity
- API endpoint availability
- Database schema validation
- Authentication requirements

## Troubleshooting

### Common Issues

1. **Database Connection Errors**
   - Ensure PostgreSQL is running
   - Check database credentials in backend configuration
   - Verify database exists and is accessible

2. **Authentication Errors**
   - Ensure user is logged in
   - Check token validity
   - Verify token is included in API requests

3. **Data Not Saving**
   - Check backend logs for errors
   - Verify API endpoint is accessible
   - Ensure all required fields are provided

### Debug Steps

1. Check backend console output for errors
2. Verify database table creation
3. Test API endpoints with authentication
4. Check frontend console for API call errors

## Future Enhancements

- **Report Export**: PDF export of AI reports
- **Advanced Filtering**: Filter analysis history by date, verdict, etc.
- **Bulk Operations**: Export multiple reports
- **Analytics Dashboard**: Security trend analysis
- **Integration**: Connect with external security tools

## Support

For issues with the database integration:
1. Check the backend logs
2. Verify database connectivity
3. Test API endpoints manually
4. Review this documentation
5. Check the main project README for setup instructions
