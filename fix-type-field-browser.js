/**
 * Browser Console Script to Fix Type Fields
 * 
 * HOW TO RUN:
 * 1. Open your browser console (F12 > Console tab)
 * 2. Copy and paste this entire script
 * 3. Press Enter to execute
 * 
 * This script will update all quality processes with random "type" values from SITE 1-7
 */

(async function fixTypeFields() {
  console.log('🔧 Starting type field fix process...\n');
  
  // Configuration
  const SITE_TYPES = ['SITE 1', 'SITE 2', 'SITE 3', 'SITE 4', 'SITE 5', 'SITE 6', 'SITE 7'];
  
  // Get session ID from localStorage
  function getSessionId() {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      return user.arenaSessionId;
    } catch {
      return null;
    }
  }
  
  // Helper function to get random site type
  function getRandomSiteType() {
    return SITE_TYPES[Math.floor(Math.random() * SITE_TYPES.length)];
  }
  
  // Helper function to make API requests
  async function makeApiRequest(endpoint, options = {}) {
    const sessionId = getSessionId();
    if (!sessionId) {
      throw new Error('No Arena session ID found. Please login first.');
    }

    const response = await fetch(`/api/arena/${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        'arena-session-id': sessionId,
        ...options.headers
      },
      ...options
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API request failed: ${response.status} ${response.statusText} - ${errorText}`);
    }
    
    return response.json();
  }

  try {
    // Step 1: Get all quality processes
    console.log('📥 Fetching all quality processes...');
    const qualityProcesses = await makeApiRequest('get?endpoint=qualityprocesses?limit=1000');
    
    if (!qualityProcesses.results || qualityProcesses.results.length === 0) {
      console.log('ℹ️  No quality processes found to update.');
      return;
    }
    
    console.log(`📋 Found ${qualityProcesses.results.length} quality processes to update\n`);
    
    // Step 2: Update each quality process
    let successCount = 0;
    let errorCount = 0;
    
    for (let i = 0; i < qualityProcesses.results.length; i++) {
      const process = qualityProcesses.results[i];
      const randomSiteType = getRandomSiteType();
      
      try {
        console.log(`⚙️  Updating ${process.number || process.guid} with type: ${randomSiteType}`);
        
        // Update the quality process with random site type
        await makeApiRequest(`put?endpoint=qualityprocesses/${process.guid}`, {
          method: 'PUT',
          body: JSON.stringify({
            type: randomSiteType
          })
        });
        
        successCount++;
        console.log(`✅ Updated ${process.number || process.guid} successfully`);
        
      } catch (error) {
        errorCount++;
        console.error(`❌ Failed to update ${process.number || process.guid}:`, error.message);
      }
      
      // Add a small delay to avoid overwhelming the API
      if (i < qualityProcesses.results.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }
    
    // Step 3: Summary
    console.log('\n📊 Update Summary:');
    console.log(`✅ Successfully updated: ${successCount} records`);
    console.log(`❌ Failed to update: ${errorCount} records`);
    console.log(`📋 Total processed: ${qualityProcesses.results.length} records`);
    
    if (errorCount === 0) {
      console.log('\n🎉 All records updated successfully!');
    } else {
      console.log('\n⚠️  Some records failed to update. Check the errors above.');
    }
    
  } catch (error) {
    console.error('💥 Script failed:', error.message);
  }
})();