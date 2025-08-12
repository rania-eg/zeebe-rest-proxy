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
  ZEEBE_GRPC_ADDRESS: `${process.env.ZEEBE_CLUSTER_ID}.${process.env.ZEEBE_REGION || 'syd-1'}.zeebe.camunda.io:443`,
  CAMUNDA_TASKLIST_BASE_URL: process.env.CAMUNDA_TASKLIST_BASE_URL
});

const zeebe = c8.getZeebeGrpcApiClient();
const tasklist = c8.getTasklistApiClient();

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
  console.log('Health check requested');
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    service: 'zeebe-rest-proxy'
  });
});

// Main endpoint for starting process instances
app.post('/start-process', authenticateApiKey, async (req, res) => {
  console.log('=== Received start-process request ===');
  console.log('Headers:', req.headers);
  console.log('Body:', req.body);
  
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

// Get tasks endpoint
app.get('/get-tasks', authenticateApiKey, async (req, res) => {
  console.log('=== Received get-tasks request ===');
  console.log('Query params:', req.query);
  
  try {
    const { 
      processInstanceId, 
      assignee, 
      state = 'CREATED',
      pageSize = 50 
    } = req.query;

    const searchParams = {
      state: state,
      pageSize: parseInt(pageSize)
    };

    // Add optional filters
    if (processInstanceId) {
      searchParams.processInstanceId = processInstanceId;
    }
    if (assignee) {
      searchParams.assignee = assignee;
    }

    console.log('Searching tasks with params:', JSON.stringify(searchParams, null, 2));

    const tasks = await tasklist.searchTasks(searchParams);

    console.log(`Found ${tasks.length} tasks`);

    res.json({
      success: true,
      message: `Found ${tasks.length} tasks`,
      data: tasks
    });

  } catch (error) {
    console.error('Error getting tasks:', error);

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to get tasks',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Assign task endpoint
app.post('/assign-task', authenticateApiKey, async (req, res) => {
  console.log('=== Received assign-task request ===');
  console.log('Body:', req.body);
  
  try {
    const { taskId, assignee } = req.body;

    // Validate required fields
    if (!taskId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'taskId is required'
      });
    }

    if (!assignee) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'assignee is required'
      });
    }

    console.log(`Assigning task ${taskId} to ${assignee}`);

    await tasklist.assignTask(taskId, assignee);

    console.log(`Task ${taskId} assigned successfully to ${assignee}`);

    res.json({
      success: true,
      message: 'Task assigned successfully',
      data: {
        taskId: taskId,
        assignee: assignee
      }
    });

  } catch (error) {
    console.error('Error assigning task:', error);

    if (error.message?.includes('not found')) {
      return res.status(404).json({
        error: 'Task Not Found',
        message: `Task with ID '${req.body.taskId}' not found`
      });
    }

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to assign task',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Complete task endpoint
app.post('/complete-task', authenticateApiKey, async (req, res) => {
  console.log('=== Received complete-task request ===');
  console.log('Body:', req.body);
  
  try {
    const { taskId, variables = {} } = req.body;

    // Validate required fields
    if (!taskId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'taskId is required'
      });
    }

    console.log(`Completing task ${taskId} with variables:`, JSON.stringify(variables, null, 2));

    await tasklist.completeTask(taskId, variables);

    console.log(`Task ${taskId} completed successfully`);

    res.json({
      success: true,
      message: 'Task completed successfully',
      data: {
        taskId: taskId,
        variables: variables
      }
    });

  } catch (error) {
    console.error('Error completing task:', error);

    if (error.message?.includes('not found')) {
      return res.status(404).json({
        error: 'Task Not Found',
        message: `Task with ID '${req.body.taskId}' not found`
      });
    }

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to complete task',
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
  console.log(`Get tasks: GET http://localhost:${PORT}/get-tasks`);
  console.log(`Assign task: POST http://localhost:${PORT}/assign-task`);
  console.log(`Complete task: POST http://localhost:${PORT}/complete-task`);
});
