const axios = require('axios');

// Test configuration
const API_URL = 'http://localhost:5000';
const TEST_TOKEN = 'your-test-token-here'; // Replace with actual token

async function testAttendanceAPI() {
  console.log('Testing Attendance API...\n');

  try {
    // Test 1: Health check
    console.log('1. Testing health check...');
    const healthResponse = await axios.get(`${API_URL}/api/health`);
    console.log('✓ Health check:', healthResponse.data);

    // Test 2: Attendance summary
    console.log('\n2. Testing attendance summary...');
    const summaryResponse = await axios.get(`${API_URL}/api/attendance/summary?month=4&year=2026`, {
      headers: { Authorization: `Bearer ${TEST_TOKEN}` }
    });
    console.log('✓ Attendance summary:', summaryResponse.data);

    // Test 3: Payroll summary
    console.log('\n3. Testing payroll summary...');
    const payrollResponse = await axios.get(`${API_URL}/api/payroll/summary/overview`, {
      headers: { Authorization: `Bearer ${TEST_TOKEN}` }
    });
    console.log('✓ Payroll summary:', payrollResponse.data);

    console.log('\n✅ All API tests passed!');

  } catch (error) {
    console.error('❌ API test failed:', error.response?.data || error.message);
    
    if (error.code === 'ECONNREFUSED') {
      console.log('\n💡 Tip: Make sure the backend server is running on port 5000');
    }
  }
}

// Run the test
testAttendanceAPI();