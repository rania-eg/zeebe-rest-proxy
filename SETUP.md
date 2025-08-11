# Zeebe REST Proxy - Complete Setup Guide

## 🎯 What You've Got

A complete Node.js REST proxy that allows n8n (or any HTTP client) to start Camunda 8 process instances through a simple POST request.

## 📁 Project Structure

```
zeebe-rest-proxy/
├── package.json           # Dependencies and scripts
├── index.js              # Main application server
├── .env                  # Environment variables (your secrets)
├── .env.example          # Template for environment setup
├── README.md             # Documentation
├── n8n-examples.md       # Detailed n8n integration examples
├── Dockerfile            # For Docker deployment
├── railway.toml          # Railway platform configuration
├── render.yaml           # Render platform configuration
└── .gitignore           # Git ignore rules
```

## 🚀 Quick Start

### 1. Set Up Environment
Copy `.env.example` to `.env` and fill in your Camunda 8 credentials:

```env
ZEEBE_CLIENT_ID=your_client_id_here
ZEEBE_CLIENT_SECRET=your_client_secret_here
ZEEBE_CLUSTER_ID=your_cluster_id_here
ZEEBE_REGION=bru-2
CAMUNDA_OAUTH_URL=https://login.cloud.camunda.io/oauth/token
PORT=3000
API_KEY=your_secret_api_key_here
```

### 2. Install & Run
```bash
npm install
npm start
```

### 3. Test Health Check
```bash
curl http://localhost:3000/health
```

## 🔌 n8n Integration

### HTTP Request Node Setup

**Method:** `POST`
**URL:** `http://localhost:3000/start-process`

**Headers:**
```json
{
  "Content-Type": "application/json",
  "X-API-Key": "your_api_key_here"
}
```

**Body (JSON):**
```json
{
  "processId": "order-fulfillment",
  "variables": {
    "customerName": "{{ $json.customerName }}",
    "orderAmount": {{ $json.orderAmount }},
    "priority": "high",
    "timestamp": "{{ new Date().toISOString() }}"
  }
}
```

### Success Response
```json
{
  "success": true,
  "message": "Process instance started successfully",
  "data": {
    "processInstanceKey": "2251799813685249",
    "processDefinitionKey": "2251799813685248",
    "bpmnProcessId": "order-fulfillment",
    "version": 1,
    "variables": {
      "customerName": "John Doe",
      "orderAmount": 299.99,
      "priority": "high"
    }
  }
}
```

### Error Response
```json
{
  "error": "Process Not Found",
  "message": "Process with ID 'invalid-process' not found or not deployed"
}
```

## 🎯 Real n8n Workflow Example

1. **Trigger Node** (Webhook, Form submission, etc.)
2. **Function Node** to prepare data:
   ```javascript
   return {
     processId: "customer-onboarding",
     variables: {
       firstName: $input.item.json.firstName,
       lastName: $input.item.json.lastName,
       email: $input.item.json.email,
       submissionDate: new Date().toISOString()
     }
   };
   ```
3. **HTTP Request Node** (configured as above)
4. **Optional: If Node** to handle errors and send notifications

## 🛡️ Security Features

- **API Key Authentication** (optional but recommended)
- **Input validation** for process ID and variables
- **CORS and security headers** via Helmet
- **Graceful error handling** with appropriate HTTP status codes
- **No sensitive data exposure** in production error messages

## ☁️ Deployment Options

### Render (Recommended)
1. Connect GitHub repository
2. Set environment variables in dashboard
3. Deploy with auto-deploy enabled

### Railway
1. Connect GitHub repository  
2. Set environment variables in dashboard
3. Railway auto-detects Node.js and deploys

### Docker
```bash
docker build -t zeebe-proxy .
docker run -p 3000:3000 --env-file .env zeebe-proxy
```

## 🔧 Development

```bash
# Development with auto-restart
npm run dev

# Production mode
npm start
```

## 📊 Monitoring

- **Health endpoint:** `GET /health` returns service status
- **Console logging** for all process starts and errors
- **Structured error responses** for easy debugging

## 🎯 Common Use Cases

### E-commerce Order Processing
```json
{
  "processId": "order-fulfillment",
  "variables": {
    "orderId": "ORD-12345",
    "customerEmail": "customer@example.com",
    "items": [{"sku": "ITEM-1", "quantity": 2}],
    "totalAmount": 99.99
  }
}
```

### Customer Support Ticket
```json
{
  "processId": "support-ticket",
  "variables": {
    "ticketId": "TICK-67890",
    "customerName": "John Doe",
    "priority": "high",
    "category": "billing",
    "description": "Issue with payment processing"
  }
}
```

### Document Approval Workflow
```json
{
  "processId": "document-approval",
  "variables": {
    "documentId": "DOC-001",
    "submittedBy": "user@company.com",
    "documentType": "expense-report",
    "amount": 150.00,
    "approvers": ["manager@company.com", "finance@company.com"]
  }
}
```

## 🔍 Troubleshooting

### Connection Issues
- Verify Camunda 8 credentials in `.env`
- Check cluster region setting
- Ensure cluster is running in Camunda Console

### Process Not Found
- Verify BPMN process is deployed to cluster
- Check process ID matches exactly (case-sensitive)
- Use Camunda Modeler to verify process ID

### Authentication Errors
- Verify `API_KEY` in environment and request headers
- Check `X-API-Key` header format in n8n

## 📞 Support

- Check `README.md` for detailed documentation
- Review `n8n-examples.md` for integration patterns
- Monitor console logs for debugging information

## 🎉 You're Ready!

Your Zeebe REST proxy is now ready to bridge n8n with Camunda 8 process automation. The setup provides a robust, secure, and scalable solution for triggering business processes from your automation workflows.
