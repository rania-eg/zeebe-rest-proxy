# Zeebe REST Proxy

A simple REST proxy for starting Camunda 8 process instances via Zeebe, designed to work seamlessly with n8n and other automation tools.

## Features

- **Simple REST API** with a single `/start-process` endpoint
- **Camunda 8 SaaS integration** using zeebe-node client
- **Environment-based configuration** for security
- **Optional API key authentication**
- **Comprehensive error handling**
- **Health check endpoint**
- **Ready for cloud deployment** (Render, Railway, etc.)

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy `.env` file and update with your Camunda 8 SaaS credentials:

```env
ZEEBE_CLIENT_ID=your_client_id_here
ZEEBE_CLIENT_SECRET=your_client_secret_here
ZEEBE_CLUSTER_ID=your_cluster_id_here
ZEEBE_REGION=bru-2
PORT=3000
# API_KEY=your_secret_api_key_here  # Optional
```

**Getting Camunda 8 SaaS Credentials:**
1. Go to [Camunda 8 Console](https://console.cloud.camunda.io/)
2. Create a cluster or use existing one
3. Go to API tab and create a new client
4. Copy Client ID, Client Secret, and Cluster ID

### 3. Start the Server

```bash
# Development mode with auto-restart
npm run dev

# Production mode
npm start
```

## API Documentation

### Health Check
```
GET /health
```

### Start Process Instance
```
POST /start-process
Content-Type: application/json
X-API-Key: your_api_key_here  # Optional, if API_KEY is set in .env

{
  "processId": "my-process-id",
  "variables": {
    "customerName": "John Doe",
    "orderAmount": 100.50,
    "priority": "high"
  }
}
```

**Response (Success):**
```json
{
  "success": true,
  "message": "Process instance started successfully",
  "data": {
    "processInstanceKey": "2251799813685249",
    "processDefinitionKey": "2251799813685248",
    "bpmnProcessId": "my-process-id",
    "version": 1,
    "variables": {
      "customerName": "John Doe",
      "orderAmount": 100.50,
      "priority": "high"
    }
  }
}
```

**Response (Error):**
```json
{
  "error": "Process Not Found",
  "message": "Process with ID 'my-process-id' not found or not deployed"
}
```

## n8n Integration

### HTTP Request Node Configuration

**Method:** `POST`
**URL:** `http://your-proxy-url:3000/start-process`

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
  "processId": "{{ $json.processId }}",
  "variables": {
    "customerName": "{{ $json.customerName }}",
    "orderAmount": {{ $json.orderAmount }},
    "timestamp": "{{ new Date().toISOString() }}"
  }
}
```

### Example n8n Workflow

1. **Trigger Node** (Webhook, Schedule, etc.)
2. **Function Node** (prepare data):
   ```javascript
   return {
     processId: "order-fulfillment",
     customerName: $input.item.json.name,
     orderAmount: parseFloat($input.item.json.amount),
     orderId: $input.item.json.id
   };
   ```
3. **HTTP Request Node** (configured as above)

## Deployment

### Environment Variables for Production

```env
ZEEBE_CLIENT_ID=your_client_id
ZEEBE_CLIENT_SECRET=your_client_secret
ZEEBE_CLUSTER_ID=your_cluster_id
ZEEBE_REGION=bru-2
PORT=3000
API_KEY=your_secure_api_key
NODE_ENV=production
```

### Render Deployment

1. Connect your GitHub repository
2. Set environment variables in Render dashboard
3. Deploy with these settings:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`

### Railway Deployment

1. Connect your GitHub repository
2. Set environment variables in Railway dashboard
3. Railway will automatically detect and deploy the Node.js app

### Docker (Optional)

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

## Security Considerations

- **API Key Authentication:** Enable by setting `API_KEY` environment variable
- **CORS:** Configured to allow all origins (customize in production)
- **Helmet:** Security headers enabled
- **Input Validation:** Process ID and variables are validated
- **Error Handling:** Sensitive information is not exposed in production

## Troubleshooting

### Common Issues

1. **"Authentication failed"**
   - Verify Camunda 8 credentials in `.env`
   - Check if cluster is running

2. **"Process Not Found"**
   - Ensure BPMN process is deployed to the cluster
   - Verify the process ID matches exactly

3. **Connection timeout**
   - Check cluster region setting
   - Verify network connectivity

### Logs

The application logs all process starts and errors to the console. In production, consider using a proper logging service.

## License

ISC
