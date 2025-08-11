# n8n Integration Examples

This document provides detailed examples of how to integrate the Zeebe REST Proxy with n8n.

## Basic HTTP Request Configuration

### Method and URL
- **Method:** `POST`
- **URL Examples:**
  - **Local:** `http://localhost:3000/start-process`
  - **Render:** `https://your-app-name.onrender.com/start-process`
  - **Railway:** `https://your-app-name.up.railway.app/start-process`
  - **Custom:** `https://zeebe-proxy.yourcompany.com/start-process`

### Headers
```json
{
  "Content-Type": "application/json",
  "X-API-Key": "your_api_key_here"
}
```

### Body (Raw JSON)
```json
{
  "processId": "order-fulfillment-process",
  "variables": {
    "customerName": "John Doe",
    "orderAmount": 299.99,
    "priority": "high",
    "timestamp": "2025-01-08T10:30:00Z"
  }
}
```

## Dynamic Data Integration

### Using Expressions in n8n

**Body with n8n expressions:**
```json
{
  "processId": "{{ $json.processType }}",
  "variables": {
    "customerName": "{{ $json.customer.name }}",
    "orderAmount": {{ $json.order.total }},
    "orderId": "{{ $json.order.id }}",
    "timestamp": "{{ new Date().toISOString() }}",
    "source": "n8n-automation"
  }
}
```

## Example Workflows

### 1. Order Processing Workflow

**Nodes:**
1. **Webhook Trigger** - Receives order data
2. **Function Node** - Data transformation
3. **HTTP Request** - Start Camunda process

**Function Node Code:**
```javascript
// Transform incoming webhook data for Camunda
const orderData = $input.item.json;

return {
  processId: "order-fulfillment",
  variables: {
    orderId: orderData.id,
    customerName: orderData.customer.name,
    customerEmail: orderData.customer.email,
    orderAmount: parseFloat(orderData.total),
    items: orderData.items,
    priority: orderData.total > 500 ? "high" : "normal",
    timestamp: new Date().toISOString()
  }
};
```

### 2. Customer Onboarding Workflow

**Trigger:** Form submission webhook

**HTTP Request Body:**
```json
{
  "processId": "customer-onboarding",
  "variables": {
    "firstName": "{{ $json.firstName }}",
    "lastName": "{{ $json.lastName }}",
    "email": "{{ $json.email }}",
    "accountType": "{{ $json.accountType }}",
    "requestedServices": {{ JSON.stringify($json.services) }},
    "submissionDate": "{{ new Date().toISOString() }}"
  }
}
```

### 3. Incident Management Workflow

**Trigger:** Monitoring alert

**Function Node:**
```javascript
const alert = $input.item.json;

// Determine priority based on severity
let priority = "low";
if (alert.severity === "critical") priority = "high";
else if (alert.severity === "warning") priority = "medium";

return {
  processId: "incident-management",
  variables: {
    alertId: alert.id,
    service: alert.service,
    severity: alert.severity,
    priority: priority,
    description: alert.message,
    assignedTeam: alert.service.includes("payment") ? "finance-team" : "ops-team",
    createdAt: new Date().toISOString()
  }
};
```

## Error Handling in n8n

### Using n8n's Error Handling

1. **Enable "Continue on Fail"** in HTTP Request node settings
2. **Add If Node** to check for errors:

**If Node Condition:**
```javascript
{{ $json.success !== true }}
```

**Error Branch Actions:**
- Send notification to Slack/Teams
- Log to monitoring system
- Retry with exponential backoff

### Error Response Examples

**404 Process Not Found:**
```json
{
  "error": "Process Not Found",
  "message": "Process with ID 'invalid-process' not found or not deployed"
}
```

**400 Bad Request:**
```json
{
  "error": "Bad Request",
  "message": "processId is required"
}
```

**401 Unauthorized:**
```json
{
  "error": "Unauthorized",
  "message": "Valid API key required"
}
```

## Advanced Patterns

### 1. Conditional Process Selection

**Function Node:**
```javascript
const data = $input.item.json;

// Select different processes based on conditions
let processId;
if (data.amount > 10000) {
  processId = "high-value-order-process";
} else if (data.customer.vip) {
  processId = "vip-order-process";
} else {
  processId = "standard-order-process";
}

return {
  processId: processId,
  variables: data
};
```

### 2. Batch Processing

**Split In Batches Node** + **HTTP Request Loop:**

```javascript
// In Function Node before HTTP Request
const batch = $input.item.json;

return batch.map(item => ({
  processId: "item-processing",
  variables: {
    itemId: item.id,
    batchId: $runIndex,
    itemData: item
  }
}));
```

### 3. Process with Correlation Key

```json
{
  "processId": "long-running-process",
  "variables": {
    "correlationKey": "{{ $json.orderId }}",
    "customerData": "{{ $json.customer }}",
    "processStep": "initial"
  }
}
```

## Testing with n8n

### Manual Testing

1. **Use Manual Trigger node**
2. **Add test data in Function node:**

```javascript
return {
  processId: "test-process",
  variables: {
    testId: "test-" + Math.random().toString(36).substr(2, 9),
    timestamp: new Date().toISOString(),
    testData: "This is a test execution"
  }
};
```

### Environment-Specific URLs

**Function Node for Environment Detection:**
```javascript
const environment = $workflow.settings.environment || 'development';

const baseUrls = {
  development: 'http://localhost:3000',
  staging: 'https://your-staging-url.com',
  production: 'https://your-production-url.com'
};

return {
  baseUrl: baseUrls[environment] || baseUrls.development
};
```

## Monitoring and Logging

### Adding Request Logging

**Function Node after HTTP Request:**
```javascript
const response = $input.item.json;
const timestamp = new Date().toISOString();

// Log successful process starts
if (response.success) {
  console.log(`✅ Process started: ${response.data.processInstanceKey} at ${timestamp}`);
} else {
  console.log(`❌ Process failed: ${response.error} at ${timestamp}`);
}

return response;
```

### Webhook Response

**For webhook workflows, send response back:**
```javascript
// In Respond to Webhook node
return {
  status: response.success ? 'accepted' : 'error',
  processInstanceKey: response.data?.processInstanceKey,
  message: response.message,
  timestamp: new Date().toISOString()
};
```
