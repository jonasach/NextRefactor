#!/usr/bin/env node

/**
 * One-time script to fix existing records by adding random "type" field values
 * Usage: node fix-type-field.js
 * 
 * This script will:
 * 1. Fetch all existing quality processes
 * 2. Update each one with a random "type" value from "SITE 1" through "SITE 7"
 * 3. Log progress and results
 */

import fetch from 'node-fetch';

// Configuration
const BASE_URL = 'http://localhost:5000';
const SITE_TYPES = ['SITE 1', 'SITE 2', 'SITE 3', 'SITE 4', 'SITE 5', 'SITE 6', 'SITE 7'];

// Helper function to get random site type
function getRandomSiteType() {
  return SITE_TYPES[Math.floor(Math.random() * SITE_TYPES.length)];
}

// Helper function to make API requests
async function makeApiRequest(endpoint, options = {}) {
  const response = await fetch(`${BASE_URL}/api/arena/${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    ...options
  });
  
  if (!response.ok) {
    throw new Error(`API request failed: ${response.status} ${response.statusText}`);
  }
  
  return response.json();
}

// Main function to fix type fields
async function fixTypeFields() {
  console.log('🔧 Starting type field fix process...\n');
  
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
        await new Promise(resolve => setTimeout(resolve, 100));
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
    process.exit(1);
  }
}

// Run the script
console.log('🚀 Type Field Fix Script');
console.log('========================\n');

fixTypeFields()
  .then(() => {
    console.log('\n✨ Script completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Script failed:', error.message);
    process.exit(1);
  });