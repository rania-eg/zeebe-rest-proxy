// Test file to check the Camunda 8 SDK API
const { Camunda8 } = require('@camunda8/sdk');

// Set minimal environment variables for testing
process.env.CAMUNDA_OAUTH_URL = 'https://login.cloud.camunda.io/oauth/token';
process.env.ZEEBE_CLIENT_ID = 'test';
process.env.ZEEBE_CLIENT_SECRET = 'test';
process.env.ZEEBE_CLUSTER_ID = 'test';

try {
  const c8 = new Camunda8({
    ZEEBE_CLIENT_ID: 'test',
    ZEEBE_CLIENT_SECRET: 'test',
    ZEEBE_CLUSTER_ID: 'test',
    CAMUNDA_CLUSTER_REGION: 'bru-2',
    CAMUNDA_OAUTH_URL: 'https://login.cloud.camunda.io/oauth/token'
  });
  
  console.log('\nAvailable methods on instance:');
  console.log(Object.getOwnPropertyNames(Object.getPrototypeOf(c8)));
  
  // Try to get Zeebe client
  console.log('\nTrying to get Zeebe GRPC client...');
  const zeebeClient = c8.getZeebeGrpcApiClient();
  console.log('Zeebe client methods:');
  console.log(Object.getOwnPropertyNames(Object.getPrototypeOf(zeebeClient)));
  
  // Check if createProcessInstance method exists
  if (typeof zeebeClient.createProcessInstance === 'function') {
    console.log('\n✅ createProcessInstance method found!');
  } else {
    console.log('\n❌ createProcessInstance method not found');
    console.log('Available methods containing "process":');
    const methods = Object.getOwnPropertyNames(Object.getPrototypeOf(zeebeClient));
    methods.filter(m => m.toLowerCase().includes('process')).forEach(m => console.log(' -', m));
  }
} catch (error) {
  console.log('Error:', error.message);
}
