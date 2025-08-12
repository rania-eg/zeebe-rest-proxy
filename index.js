const express = require('express');
const { Camunda8 } = require('@camunda8/sdk');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Initialize Camunda 8 client
const c8 = new Camunda8({
  ZEEBE_CLIENT_ID: process.env.ZEEBE_CLIENT_ID,
  ZEEBE_CLIENT_SECRET: process.env.ZEEBE_CLIENT_SECRET,
  ZEEBE_CLUSTER_ID: process.env.ZEEBE_CLUSTER_ID,
  CAMUNDA_CLUSTER_REGION: process.env.ZEEBE_REGION || 'syd-1',
  CAMUNDA_OAUTH_URL: process.env.CAMUNDA_OAUTH_URL || 'https://login.cloud.camunda.io/oauth/token',
  ZEEBE_GRPC_ADDRESS: `${process.env.ZEEBE_CLUSTER_ID}.${process.env.ZEEBE_REGION || 'syd-1'}.zeebe.camunda.io:443`
});

const zeebe = c8.getZeebeGrpcApiClient();

// Optional API Key middleware
const authenticateApiKey = (req, res, next) => {
  if (process.env.API_KEY) {
    const apiKey = req.headers['x-api-key'] || req.headers['authorization']?.replace('Bearer ', '');
    if (!apiKey || apiKey !== process.env.API_KEY) {
      return res.status(401).json({ 
        error: 'Unauthorized', 
        message: 'Valid API key required' 
      });
    }
  }
  next();
};

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    service: 'zeebe-rest-proxy'
  });
});

// Main endpoint for starting process instances
app.post('/start-process', authenticateApiKey, async (req, res) => {
  try {
    const { processId, variables = {} } = req.body;

    // Validate required fields
    if (!processId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'processId is required'
      });
    }

    // Validate processId format (basic validation)
    if (typeof processId !== 'string' || processId.trim().length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'processId must be a non-empty string'
      });
    }

    // Validate variables format
    if (variables && typeof variables !== 'object') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'variables must be an object'
      });
    }

    console.log(`Starting process instance for processId: ${processId}`);
    console.log('Variables:', JSON.stringify(variables, null, 2));

    // Start process instance
    const result = await zeebe.createProcessInstance({
      bpmnProcessId: processId,
      variables: variables
    });

    console.log(`Process instance started successfully. Instance key: ${result.processInstanceKey}`);

    // Return success response
    res.status(201).json({
      success: true,
      message: 'Process instance started successfully',
      data: {
        processInstanceKey: result.processInstanceKey.toString(),
        processDefinitionKey: result.processDefinitionKey.toString(),
        bpmnProcessId: result.bpmnProcessId,
        version: result.version,
        variables: variables
      }
    });

  } catch (error) {
    console.error('Error starting process instance:', error);

    // Handle specific Zeebe errors
    if (error.code === 'NOT_FOUND') {
      return res.status(404).json({
        error: 'Process Not Found',
        message: `Process with ID '${req.body.processId}' not found or not deployed`
      });
    }

    if (error.code === 'INVALID_ARGUMENT') {
      return res.status(400).json({
        error: 'Invalid Arguments',
        message: error.message || 'Invalid process arguments provided'
      });
    }

    // Generic error response
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to start process instance',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({
    error: 'Internal Server Error',
    message: 'An unexpected error occurred'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: 'Endpoint not found'
  });
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Shutting down gracefully...');
  try {
    await zeebe.close();
    await c8.closeAllClients();
    console.log('Camunda 8 clients closed');
  } catch (error) {
    console.error('Error closing Camunda 8 clients:', error);
  }
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('Received SIGTERM, shutting down gracefully...');
  try {
    await zeebe.close();
    await c8.closeAllClients();
    console.log('Camunda 8 clients closed');
  } catch (error) {
    console.error('Error closing Camunda 8 clients:', error);
  }
  process.exit(0);
});

// Start server
app.listen(PORT, () => {
  console.log(`Zeebe REST Proxy running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Start process: POST http://localhost:${PORT}/start-process`);
});
