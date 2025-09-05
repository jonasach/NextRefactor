import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { loginSchema, insertPlmObjectSchema, insertDocumentSchema, arenaLoginSchema } from "@shared/schema";
import { z } from "zod";
import { analyzePDFContent } from "./anthropic";
import crypto from "crypto";

export async function registerRoutes(app: Express): Promise<Server> {
  // Authentication routes
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { username, password } = loginSchema.parse(req.body);
      
      const user = await storage.getUserByUsername(username);
      if (!user || user.password !== password) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      // Remove password from response
      const { password: _, ...userResponse } = user;
      res.json({ user: userResponse });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid request data", errors: error.errors });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // PLM Objects routes
  app.get("/api/objects", async (req: Request, res: Response) => {
    try {
      const objects = await storage.getPlmObjects();
      res.json(objects);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch objects" });
    }
  });

  app.get("/api/objects/:id", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const object = await storage.getPlmObject(id);
      
      if (!object) {
        return res.status(404).json({ message: "Object not found" });
      }
      
      res.json(object);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch object" });
    }
  });

  app.post("/api/objects", async (req: Request, res: Response) => {
    try {
      const objectData = insertPlmObjectSchema.parse(req.body);
      const newObject = await storage.createPlmObject(objectData);
      res.status(201).json(newObject);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid request data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create object" });
    }
  });

  app.put("/api/objects/:id", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      const updatedObject = await storage.updatePlmObject(id, updates);
      if (!updatedObject) {
        return res.status(404).json({ message: "Object not found" });
      }
      
      res.json(updatedObject);
    } catch (error) {
      res.status(500).json({ message: "Failed to update object" });
    }
  });

  app.delete("/api/objects/:id", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const success = await storage.deletePlmObject(id);
      
      if (!success) {
        return res.status(404).json({ message: "Object not found" });
      }
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete object" });
    }
  });

  // Documents routes
  app.get("/api/objects/:id/documents", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const documents = await storage.getDocumentsByObjectId(id);
      res.json(documents);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  app.post("/api/objects/:id/documents", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const documentData = insertDocumentSchema.parse({ ...req.body, objectId: id });
      const newDocument = await storage.createDocument(documentData);
      res.status(201).json(newDocument);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid request data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create document" });
    }
  });

  // Activities routes
  app.get("/api/objects/:id/activities", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const activities = await storage.getActivitiesByObjectId(id);
      res.json(activities);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch activities" });
    }
  });

  // Object relations routes
  app.get("/api/objects/:id/relations", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const relations = await storage.getObjectRelations(id);
      res.json(relations);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch object relations" });
    }
  });

  // Arena PLM API Integration Routes
  app.post("/api/arena/login", async (req: Request, res: Response) => {
    try {
      const { email, password, workspaceId } = arenaLoginSchema.parse(req.body);
      
      const response = await fetch('https://api.arenasolutions.com/v1/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password, workspaceId }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        return res.status(400).json({
          message: "The username, password or workspace ID is not valid or you are not allowed to log in due to IP restriction.",
          errors: data.errors || [{
            code: 4001,
            message: "Authentication failed"
          }]
        });
      }
      
      // Successful login - ensure we return the expected format
      res.status(200).json({
        arenaSessionId: data.arenaSessionId,
        ...data
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid request data", errors: error.errors });
      }
      res.status(500).json({ message: "Arena login failed" });
    }
  });

  app.get("/api/arena/get", async (req: Request, res: Response) => {
    try {
      const arenaSessionId = req.headers['arena-session-id'] as string;
      const endpointName = req.query.endpoint as string;

      if (!arenaSessionId || !endpointName) {
        return res.status(400).json({ message: 'Session ID and endpoint name are required' });
      }

      const remoteApiUrl = `https://api.arenasolutions.com/v1/${endpointName}`;
      
      const response = await fetch(remoteApiUrl, {
        method: 'GET',
        headers: {
          'arena_session_id': arenaSessionId,
        },
      });

      const data = await response.json();
      res.status(response.status).json(data);
    } catch (error) {
      res.status(500).json({ message: "Arena API request failed" });
    }
  });

  // POST version for Arena API requests (used by where-used functionality)
  app.post("/api/arena/get", async (req: Request, res: Response) => {
    try {
      const { endpoint, sessionId } = req.body;
      
      if (!sessionId || !endpoint) {
        return res.status(400).json({ message: "Session ID and endpoint are required" });
      }

      const remoteApiUrl = `https://api.arenasolutions.com/v1/${endpoint}`;
      
      console.log("Arena POST /get request:", {
        url: remoteApiUrl,
        endpoint: endpoint
      });
      
      const response = await fetch(remoteApiUrl, {
        method: "GET",
        headers: {
          "arena_session_id": sessionId,
        },
      });

      const data = await response.json();
      console.log("Arena POST /get response:", response.status, endpoint.includes("whereused") ? "whereused data:" : "data:", data);
      res.status(response.status).json(data);
    } catch (error) {
      console.error("Arena POST /get error:", error);
      res.status(500).json({ message: "Arena API request failed" });
    }
  });

  // Equipment attributes endpoint
  app.get("/api/arena/equipment/attributes", async (req: Request, res: Response) => {
    try {
      const arenaSessionId = req.headers['arena-session-id'] as string;

      if (!arenaSessionId) {
        return res.status(400).json({ message: 'Arena session ID is required' });
      }

      const remoteApiUrl = 'https://api.arenasolutions.com/v1/settings/items/categories/4M6PUHJ75AT3M5HMZYH7/attributes?includePossibleValues=true';
      
      console.log("Fetching equipment attributes from:", remoteApiUrl);
      
      const response = await fetch(remoteApiUrl, {
        method: 'GET',
        headers: {
          'arena_session_id': arenaSessionId,
        },
      });

      const data = await response.json();
      console.log("Equipment attributes response:", response.status, data);
      res.status(response.status).json(data);
    } catch (error) {
      console.error("Equipment attributes fetch error:", error);
      res.status(500).json({ message: "Failed to fetch equipment attributes" });
    }
  });

  // Arena category attributes endpoint for bulk creation
  app.get("/api/arena/category/:categoryGuid/attributes", async (req: Request, res: Response) => {
    try {
      const arenaSessionId = req.headers['arena-session-id'] as string;
      const categoryGuid = req.params.categoryGuid;
      const categoryType = req.query.type as string || 'items'; // Default to items for backward compatibility

      if (!arenaSessionId || !categoryGuid) {
        return res.status(400).json({ message: 'Session ID and category GUID are required' });
      }

      let remoteApiUrl: string;
      if (categoryType === 'changes') {
        remoteApiUrl = `https://api.arenasolutions.com/v1/settings/changes/categories/${categoryGuid}/attributes?includePossibleValues=true`;
      } else if (categoryType === 'requests') {
        remoteApiUrl = `https://api.arenasolutions.com/v1/settings/requests/categories/${categoryGuid}/attributes?includePossibleValues=true`;
      } else if (categoryType === 'files') {
        remoteApiUrl = `https://api.arenasolutions.com/v1/settings/files/categories/${categoryGuid}/attributes?includePossibleValues=true`;
      } else {
        // Default to items
        remoteApiUrl = `https://api.arenasolutions.com/v1/settings/items/categories/${categoryGuid}/attributes?includePossibleValues=true`;
      }
      
      console.log('Fetching category attributes from:', remoteApiUrl);
      
      const response = await fetch(remoteApiUrl, {
        method: 'GET',
        headers: {
          'arena_session_id': arenaSessionId,
        },
      });

      const data = await response.json();
      console.log('Category attributes response:', response.status, data);
      res.status(response.status).json(data);
    } catch (error) {
      console.error('Category attributes fetch error:', error);
      res.status(500).json({ message: "Failed to fetch category attributes" });
    }
  });

  // Bulk item deletion endpoint
  app.post("/api/arena/bulk-delete-items", async (req: Request, res: Response) => {
    try {
      const arenaSessionId = req.headers['arena-session-id'] as string;
      const { itemGuids } = req.body;

      if (!arenaSessionId) {
        return res.status(400).json({ message: 'Arena session ID is required' });
      }

      if (!itemGuids || !Array.isArray(itemGuids) || itemGuids.length === 0) {
        return res.status(400).json({ message: 'Item GUIDs array is required' });
      }

      console.log('Bulk deleting items:', itemGuids.length);
      console.log('Item GUIDs to delete:', itemGuids);
      
      const deletedItems = [];
      const errors = [];

      for (let i = 0; i < itemGuids.length; i++) {
        const itemGuid = itemGuids[i];
        console.log(`Deleting item ${i + 1}/${itemGuids.length}: ${itemGuid}`);

        try {
          const response = await fetch(`https://api.arenasolutions.com/v1/items/${itemGuid}`, {
            method: 'DELETE',
            headers: {
              'arena_session_id': arenaSessionId,
              'Content-Type': 'application/json',
            }
          });

          console.log(`Delete response status for ${itemGuid}:`, response.status);

          if (response.status === 204 || response.status === 200) {
            console.log(`Successfully deleted item: ${itemGuid}`);
            deletedItems.push(itemGuid);
          } else {
            const errorText = await response.text();
            console.log(`Failed to delete item ${itemGuid}:`, response.status, errorText);
            errors.push({
              itemGuid,
              status: response.status,
              error: errorText || 'Delete failed'
            });
          }

        } catch (itemError) {
          console.error(`Error deleting item ${itemGuid}:`, itemError);
          errors.push({
            itemGuid,
            error: itemError instanceof Error ? itemError.message : 'Unknown error'
          });
        }
      }

      const result = {
        success: deletedItems.length,
        failed: errors.length,
        deletedItems,
        errors
      };

      console.log('Bulk deletion completed:', JSON.stringify(result, null, 2));
      res.status(200).json(result);

    } catch (error) {
      console.error('Bulk deletion error:', error);
      res.status(500).json({ message: "Failed to delete items" });
    }
  });

  // Bulk item creation endpoint
  app.post("/api/arena/bulk-create-items", async (req: Request, res: Response) => {
    try {
      const arenaSessionId = req.headers['arena-session-id'] as string;
      const { items } = req.body;

      if (!arenaSessionId) {
        return res.status(400).json({ message: 'Arena session ID is required' });
      }

      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ message: 'Items array is required' });
      }

      console.log('Bulk creating items:', items.length);
      
      const createdItems = [];
      const errors = [];
      
      // Check if any items have number fields
      const hasNumberFields = items.some(item => item.attributes.number);
      console.log('Items with number fields:', hasNumberFields);
      console.log('Sample item attributes:', Object.keys(items[0]?.attributes || {}));
      
      // Get category information and number format fields
      let numberFormatFields = null;
      if (items.length > 0 && hasNumberFields) {
        console.log('Proceeding to fetch number format fields...');
        try {
          const categoryGuid = items[0].categoryGuid;
          console.log('Fetching category info for:', categoryGuid);
          
          const categoryResponse = await fetch(`https://api.arenasolutions.com/v1/settings/items/categories/${categoryGuid}`, {
            headers: {
              'arena_session_id': arenaSessionId,
              'Content-Type': 'application/json',
            }
          });
          
          console.log('Category response status:', categoryResponse.status);
          
          if (categoryResponse.ok) {
            const categoryData = await categoryResponse.json();
            console.log('Full category response:', JSON.stringify(categoryData, null, 2));
            console.log('Category data numberFormat:', JSON.stringify(categoryData.numberFormat, null, 2));
            
            if (categoryData.numberFormat) {
              const numberFormatGuid = categoryData.numberFormat.guid;
              console.log('Found number format GUID:', numberFormatGuid);
              
              // Fetch the number format fields
              const fieldsResponse = await fetch(`https://api.arenasolutions.com/v1/settings/items/numberformats/${numberFormatGuid}/fields`, {
                headers: {
                  'arena_session_id': arenaSessionId,
                  'Content-Type': 'application/json',
                }
              });
              
              console.log('Number format fields response status:', fieldsResponse.status);
              
              if (fieldsResponse.ok) {
                const fieldsData = await fieldsResponse.json();
                numberFormatFields = {
                  guid: numberFormatGuid,
                  fields: fieldsData.results || []
                };
                console.log('Number format fields:', JSON.stringify(numberFormatFields, null, 2));
              } else {
                console.log('Failed to fetch number format fields:', await fieldsResponse.text());
              }
            } else {
              console.log('No numberFormat found in category data');
            }
          } else {
            console.log('Failed to fetch category:', await categoryResponse.text());
          }
        } catch (error) {
          console.log('Could not fetch number format details:', error.message);
        }
      }

      // Create each item sequentially to avoid overwhelming Arena API
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        try {
          console.log(`Creating item ${i + 1}/${items.length}:`, item);
          
          // Debug: check if item has number field
          if (item.attributes.number) {
            console.log('Item has number field:', item.attributes.number);
          }
          
          // Handle number field with proper multi-field format
          let numberFormat = null;
          if (item.attributes.number && numberFormatFields) {
            const userNumber = item.attributes.number;
            console.log('Building number format for:', userNumber);
            
            // Build the fields array based on the number format definition
            const fields = numberFormatFields.fields.map((field: any, index: number) => {
              if (field.type === 'FREE_TEXT') {
                // For FREE_TEXT fields, parse and increment the number intelligently
                const match = userNumber.match(/^(.*?)(\d+)$/);
                if (match) {
                  const [, prefix, numberPart] = match;
                  const baseNumber = parseInt(numberPart, 10);
                  const incrementedNumber = baseNumber + i;
                  const paddedNumber = String(incrementedNumber).padStart(numberPart.length, '0');
                  return {
                    guid: field.guid,
                    value: `${prefix}${paddedNumber}`
                  };
                } else {
                  // If no number found, append sequential numbers
                  return {
                    guid: field.guid,
                    value: `${userNumber}-${String(i + 1).padStart(3, '0')}`
                  };
                }
              } else if (field.type === 'VALUE_LIST') {
                // For VALUE_LIST fields, use first available option
                const defaultValue = field.possibleValues?.[0]?.value || '160';
                return {
                  guid: field.guid,
                  value: defaultValue
                };
              } else if (field.type === 'DELIMITER') {
                // Use the predefined delimiter value
                return {
                  guid: field.guid,
                  value: field.value
                };
              } else if (field.type === 'AUTO_SEQUENCE') {
                // Let Arena auto-generate the sequence number
                return {
                  guid: field.guid,
                  value: null
                };
              } else {
                // For other field types, try to use the user input or null
                return {
                  guid: field.guid,
                  value: null
                };
              }
            });
            
            numberFormat = {
              guid: numberFormatFields.guid,
              fields: fields
            };
            
            delete item.attributes.number; // Remove from attributes
            console.log('Number format being sent:', JSON.stringify(numberFormat, null, 2));
          } else if (item.attributes.number) {
            console.log('No number format fields available - removing number field, Arena will auto-generate:', item.attributes.number);
            delete item.attributes.number;
          }
          
          // Separate custom attributes from standard fields using the GUID mapping
          const standardFields: Record<string, any> = {};
          const additionalAttributes = [];
          
          for (const [apiName, value] of Object.entries(item.attributes)) {
            // Check if this attribute has a GUID mapping (meaning it's custom)
            if (item.attributeGuidMap && item.attributeGuidMap[apiName]) {
              // Custom attribute - use additionalAttributes format
              additionalAttributes.push({
                guid: item.attributeGuidMap[apiName],
                value: value
              });
            } else {
              // Standard field - add directly to request body
              let fieldValue = value;
              
              // Special handling for 'name' field
              if (apiName === 'name') {
                // If name is null/empty and we have a number, use the generated number as name
                if ((!value || value.trim() === '') && numberFormat && numberFormat.fields && numberFormat.fields.length > 0) {
                  // Get the generated number value from the first number format field
                  fieldValue = numberFormat.fields[0].value;
                } else if (value && typeof value === 'string') {
                  // If name has content, treat it like a random field and add sequence number
                  // Check if it already has a number pattern
                  const match = value.match(/^(.*?)(\d+)$/);
                  if (match) {
                    const [, prefix, numberPart] = match;
                    const baseNumber = parseInt(numberPart, 10);
                    const incrementedNumber = baseNumber + i;
                    const paddedNumber = String(incrementedNumber).padStart(numberPart.length, '0');
                    fieldValue = `${prefix}${paddedNumber}`;
                  } else if (i > 0) {
                    // Add sequence number if this is not the first item
                    fieldValue = `${value} ${i + 1}`;
                  }
                  // If i === 0, use the original value as is
                }
                
                // Special case: if the name matches the original number pattern, 
                // make it sequence with the actual generated numbers
                if (value && numberFormat && numberFormat.fields && numberFormat.fields.length > 0) {
                  const originalNumber = items[0].attributes.number;
                  if (value === originalNumber || value.startsWith(originalNumber.replace(/\d+$/, ''))) {
                    fieldValue = numberFormat.fields[0].value;
                  }
                }
              }
              
              standardFields[apiName] = fieldValue;
            }
          }
          
          const requestBody = {
            category: { guid: item.categoryGuid },
            ...standardFields,
            ...(additionalAttributes.length > 0 && { additionalAttributes }),
            ...(numberFormat && { numberFormat })
          };
          
          console.log('Arena item creation request body:', JSON.stringify(requestBody, null, 2));
          
          const createResponse = await fetch('https://api.arenasolutions.com/v1/items', {
            method: 'POST',
            headers: {
              'arena_session_id': arenaSessionId,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody)
          });

          const responseText = await createResponse.text();
          
          if (createResponse.ok) {
            const createdItem = JSON.parse(responseText);
            createdItems.push(createdItem);
            console.log(`Successfully created item ${i + 1}:`, createdItem.number);
          } else {
            const errorData = JSON.parse(responseText);
            errors.push({ index: i + 1, error: errorData });
            console.error(`Failed to create item ${i + 1}:`, errorData);
          }
          
          // Small delay between requests to avoid rate limiting
          if (i < items.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        } catch (error) {
          errors.push({ index: i + 1, error: (error as Error).message });
          console.error(`Error creating item ${i + 1}:`, error);
        }
      }

      const response = {
        success: createdItems.length,
        failed: errors.length,
        createdItems,
        errors
      };

      console.log('Bulk creation completed:', response);
      
      if (errors.length === 0) {
        res.json(response);
      } else if (createdItems.length === 0) {
        res.status(400).json(response);
      } else {
        res.status(207).json(response); // Multi-status for partial success
      }
    } catch (error) {
      console.error('Bulk creation error:', error);
      res.status(500).json({ message: "Bulk creation request failed" });
    }
  });

  app.put("/api/arena/put", async (req: Request, res: Response) => {
    try {
      const arenaSessionId = req.headers['arena-session-id'] as string;
      const endpointName = req.query.endpoint as string;

      if (!arenaSessionId || !endpointName) {
        return res.status(400).json({ message: 'Session ID and endpoint name are required' });
      }

      const remoteApiUrl = `https://api.arenasolutions.com/v1/${endpointName}`;
      
      const response = await fetch(remoteApiUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'arena_session_id': arenaSessionId,
        },
        body: JSON.stringify(req.body),
      });

      const data = await response.json();
      res.status(response.status).json(data);
    } catch (error) {
      res.status(500).json({ message: "Arena PUT request failed" });
    }
  });

  app.post("/api/arena/post", async (req: Request, res: Response) => {
    try {
      const arenaSessionId = req.headers['arena-session-id'] as string;
      const endpointName = req.query.endpoint as string;

      if (!arenaSessionId || !endpointName) {
        return res.status(400).json({ message: 'Session ID and endpoint name are required' });
      }

      const remoteApiUrl = `https://api.arenasolutions.com/v1/${endpointName}`;
      
      console.log('Arena POST request:', {
        url: remoteApiUrl,
        payload: req.body
      });
      
      const response = await fetch(remoteApiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'arena_session_id': arenaSessionId,
        },
        body: JSON.stringify(req.body),
      });

      const data = await response.json();
      console.log('Arena API Response:', response.status, data);
      res.status(response.status).json(data);
    } catch (error) {
      console.error('Arena POST error:', error);
      res.status(500).json({ message: "Arena POST request failed" });
    }
  });

  app.delete("/api/arena/delete", async (req: Request, res: Response) => {
    try {
      const arenaSessionId = req.headers['arena-session-id'] as string;
      const endpointName = req.query.endpoint as string;

      if (!arenaSessionId || !endpointName) {
        return res.status(400).json({ message: 'Session ID and endpoint name are required' });
      }

      const remoteApiUrl = `https://api.arenasolutions.com/v1/${endpointName}`;
      
      console.log('Arena DELETE request:', {
        url: remoteApiUrl
      });
      
      const response = await fetch(remoteApiUrl, {
        method: 'DELETE',
        headers: {
          'arena_session_id': arenaSessionId,
        },
      });

      console.log('Arena DELETE Response Status:', response.status);
      console.log('Arena DELETE Response Headers:', Object.fromEntries(response.headers.entries()));
      
      // Try to get response text first
      const responseText = await response.text();
      console.log('Arena DELETE Response Body:', responseText);
      
      // Handle different response scenarios
      if (response.status === 204) {
        console.log('Delete successful (204 No Content)');
        res.status(200).json({ success: true, message: 'Quality process deleted successfully' });
      } else if (response.status === 200) {
        console.log('Delete successful (200 OK)');
        // Try to parse as JSON if there's content
        if (responseText) {
          try {
            const data = JSON.parse(responseText);
            res.status(200).json(data);
          } catch (e) {
            res.status(200).json({ success: true, message: 'Quality process deleted successfully', raw: responseText });
          }
        } else {
          res.status(200).json({ success: true, message: 'Quality process deleted successfully' });
        }
      } else {
        // Error response
        try {
          const data = JSON.parse(responseText);
          console.log('Arena DELETE Error:', response.status, data);
          res.status(response.status).json(data);
        } catch (e) {
          console.log('Arena DELETE Error (non-JSON):', response.status, responseText);
          res.status(response.status).json({ error: responseText || 'Delete failed' });
        }
      }
    } catch (error) {
      console.error('Arena DELETE error:', error);
      res.status(500).json({ message: "Arena DELETE request failed" });
    }
  });

  app.get("/api/arena/filecontent", async (req: Request, res: Response) => {
    try {
      const arenaSessionId = req.headers['arena-session-id'] as string;
      const guid = req.query.guid as string;

      if (!arenaSessionId || !guid) {
        return res.status(400).json({ message: 'Session ID and GUID are required' });
      }

      const remoteApiUrl = `https://api.arenasolutions.com/v1/files/${guid}/content`;
      
      const response = await fetch(remoteApiUrl, {
        method: 'GET',
        headers: {
          'arena_session_id': arenaSessionId,
        },
      });

      if (response.ok) {
        const buffer = await response.arrayBuffer();
        
        // Get the content type from Arena's response, or use a default
        const contentType = response.headers.get('content-type') || 'application/octet-stream';
        
        res.set({
          'Content-Type': contentType,
          'Content-Length': buffer.byteLength.toString(),
          'Cache-Control': 'public, max-age=3600', // Cache for 1 hour
        });
        res.send(Buffer.from(buffer));
      } else {
        res.status(response.status).json({ message: 'Failed to fetch file content' });
      }
    } catch (error) {
      res.status(500).json({ message: "Arena file content request failed" });
    }
  });

  // Arena item thumbnail endpoint
  app.get("/api/arena/itemthumbnail", async (req: Request, res: Response) => {
    try {
      const arenaSessionId = req.headers['arena-session-id'] as string;
      const guid = req.query.guid as string;

      if (!arenaSessionId || !guid) {
        return res.status(400).json({ message: 'Session ID and GUID are required' });
      }

      const remoteApiUrl = `https://api.arenasolutions.com/v1/items/${guid}/image/content`;
      
      const response = await fetch(remoteApiUrl, {
        method: 'GET',
        headers: {
          'arena_session_id': arenaSessionId,
        },
      });

      if (response.ok) {
        const buffer = await response.arrayBuffer();
        const contentType = response.headers.get('content-type') || 'image/jpeg';
        res.set({
          'Content-Type': contentType,
          'Content-Length': buffer.byteLength.toString(),
        });
        res.send(Buffer.from(buffer));
      } else {
        res.status(response.status).json({ message: 'Failed to fetch item thumbnail' });
      }
    } catch (error) {
      res.status(500).json({ message: "Arena item thumbnail request failed" });
    }
  });

  app.post("/api/arena/logout", async (req: Request, res: Response) => {
    try {
      const arenaSessionId = req.headers['arena-session-id'] as string;

      if (!arenaSessionId) {
        return res.status(400).json({ message: 'Session ID is required' });
      }

      const response = await fetch('https://api.arenasolutions.com/v1/logout', {
        method: 'POST',
        headers: {
          'arena_session_id': arenaSessionId,
        },
      });

      const data = await response.json();
      res.status(response.status).json(data);
    } catch (error) {
      res.status(500).json({ message: "Arena logout failed" });
    }
  });

  // AI-powered PDF analysis endpoint
  app.post("/api/analyze-pdf", async (req: Request, res: Response) => {
    try {
      const arenaSessionId = req.headers['arena-session-id'] as string;
      const { guid } = req.body;

      if (!arenaSessionId || !guid) {
        return res.status(400).json({ message: 'Session ID and GUID are required' });
      }

      if (!process.env.ANTHROPIC_API_KEY) {
        return res.status(500).json({ message: 'AI analysis service not configured' });
      }

      // Fetch PDF content from Arena API
      const remoteApiUrl = `https://api.arenasolutions.com/v1/files/${guid}/content`;
      
      const response = await fetch(remoteApiUrl, {
        method: 'GET',
        headers: {
          'arena_session_id': arenaSessionId,
        },
      });

      if (!response.ok) {
        return res.status(response.status).json({ message: 'Failed to fetch PDF content' });
      }

      const buffer = await response.arrayBuffer();
      
      // Extract text from PDF using pdfjs-dist
      const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
      
      // Load the PDF document
      const pdfDoc = await pdfjsLib.getDocument({
        data: new Uint8Array(buffer),
        useSystemFonts: true,
        standardFontDataUrl: 'https://unpkg.com/pdfjs-dist@3.11.174/standard_fonts/',
        cMapUrl: 'https://unpkg.com/pdfjs-dist@3.11.174/cmaps/',
        cMapPacked: true
      }).promise;
      
      // Extract text from all pages
      let pdfText = '';
      for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
        const page = await pdfDoc.getPage(pageNum);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map((item: any) => item.str).join(' ');
        pdfText += pageText + ' ';
      }

      if (!pdfText || pdfText.trim().length < 10) {
        return res.status(400).json({ 
          message: 'PDF appears to be empty or contains no readable text' 
        });
      }

      // Analyze PDF content using AI
      const analysis = await analyzePDFContent(pdfText);
      
      res.json({
        success: true,
        analysis,
        textLength: pdfText.length,
        pageCount: pdfDoc.numPages
      });

    } catch (error) {
      console.error("PDF analysis error:", error);
      res.status(500).json({ 
        message: "PDF analysis failed", 
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Arena thumbnail endpoint using items/{guid}/image/content
  app.get("/api/arena/thumbnail/:itemGuid", async (req: Request, res: Response) => {
    try {
      const { itemGuid } = req.params;
      const arenaSessionId = req.headers['arena-session-id'] as string || req.query.sessionId as string;

      if (!arenaSessionId || !itemGuid) {
        return res.status(400).json({ message: 'Session ID and item GUID are required' });
      }

      console.log('Arena thumbnail request for item:', itemGuid);
      const remoteApiUrl = `https://api.arenasolutions.com/v1/items/${itemGuid}/image/content`;
      
      const response = await fetch(remoteApiUrl, {
        method: 'GET',
        headers: {
          'arena_session_id': arenaSessionId,
        },
      });

      if (!response.ok) {
        console.log('Arena thumbnail failed:', response.status, response.statusText);
        return res.status(response.status).json({ message: 'Arena thumbnail request failed' });
      }

      // Get the content type from the response
      const contentType = response.headers.get('content-type') || 'image/jpeg';
      
      // Set appropriate headers
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
      
      // Stream the response
      const buffer = await response.arrayBuffer();
      res.send(Buffer.from(buffer));
    } catch (error) {
      console.error('Arena thumbnail error:', error);
      res.status(500).json({ message: "Arena thumbnail request failed" });
    }
  });

  // PUT endpoint for updating item additional attributes
  app.put("/api/arena/items/:itemGuid", async (req: Request, res: Response) => {
    try {
      const { itemGuid } = req.params;
      const arenaSessionId = req.headers['arena-session-id'] as string;
      const { additionalAttributes } = req.body;

      if (!arenaSessionId || !itemGuid) {
        return res.status(400).json({ message: 'Session ID and item GUID are required' });
      }

      if (!additionalAttributes || typeof additionalAttributes !== 'object') {
        return res.status(400).json({ message: 'Additional attributes are required' });
      }

      console.log('Arena item update request:', itemGuid, 'attributes:', additionalAttributes);
      const remoteApiUrl = `https://api.arenasolutions.com/v1/items/${itemGuid}`;
      
      const response = await fetch(remoteApiUrl, {
        method: 'PUT',
        headers: {
          'arena_session_id': arenaSessionId,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ additionalAttributes }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        console.log('Arena item update failed:', response.status, response.statusText, data);
        return res.status(response.status).json({ message: 'Arena item update failed', details: data });
      }

      console.log('Arena item update successful:', response.status);
      res.status(response.status).json(data);
    } catch (error) {
      console.error('Arena item update error:', error);
      res.status(500).json({ message: "Arena item update request failed" });
    }
  });

  // PUT endpoint for updating change additional attributes
  app.put("/api/arena/changes/:changeGuid", async (req: Request, res: Response) => {
    try {
      const { changeGuid } = req.params;
      const arenaSessionId = req.headers['arena-session-id'] as string;
      const { additionalAttributes } = req.body;

      if (!arenaSessionId || !changeGuid) {
        return res.status(400).json({ message: 'Session ID and change GUID are required' });
      }

      if (!additionalAttributes || typeof additionalAttributes !== 'object') {
        return res.status(400).json({ message: 'Additional attributes are required' });
      }

      console.log('Arena change update request:', changeGuid, 'attributes:', additionalAttributes);
      const remoteApiUrl = `https://api.arenasolutions.com/v1/changes/${changeGuid}`;
      
      const response = await fetch(remoteApiUrl, {
        method: 'PUT',
        headers: {
          'arena_session_id': arenaSessionId,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ additionalAttributes }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        console.log('Arena change update failed:', response.status, response.statusText, data);
        return res.status(response.status).json({ message: 'Arena change update failed', details: data });
      }

      console.log('Arena change update successful:', response.status);
      res.status(response.status).json(data);
    } catch (error) {
      console.error('Arena change update error:', error);
      res.status(500).json({ message: "Arena change update request failed" });
    }
  });

  // GET endpoint for fetching change additional attributes
  app.get("/api/arena/changes/:changeGuid/additionalattributes", async (req: Request, res: Response) => {
    try {
      const { changeGuid } = req.params;
      const arenaSessionId = req.headers['arena-session-id'] as string;

      if (!arenaSessionId || !changeGuid) {
        return res.status(400).json({ message: 'Session ID and change GUID are required' });
      }

      console.log('Arena change additional attributes request:', changeGuid);
      const remoteApiUrl = `https://api.arenasolutions.com/v1/changes/${changeGuid}/additionalattributes`;
      
      const response = await fetch(remoteApiUrl, {
        method: 'GET',
        headers: {
          'arena_session_id': arenaSessionId,
        },
      });

      const data = await response.json();
      
      if (!response.ok) {
        console.log('Arena change additional attributes failed:', response.status, response.statusText, data);
        return res.status(response.status).json({ message: 'Arena change additional attributes request failed', details: data });
      }

      console.log('Arena change additional attributes successful:', response.status);
      res.status(response.status).json(data);
    } catch (error) {
      console.error('Arena change additional attributes error:', error);
      res.status(500).json({ message: "Arena change additional attributes request failed" });
    }
  });

  // Arena file content endpoint for images
  app.get("/api/arena/file-content/:fileGuid", async (req: Request, res: Response) => {
    try {
      const { fileGuid } = req.params;
      const arenaSessionId = req.headers['arena-session-id'] as string || req.query.sessionId as string;

      if (!arenaSessionId || !fileGuid) {
        return res.status(400).json({ message: 'Session ID and file GUID are required' });
      }

      console.log('Arena file content request:', fileGuid, 'with session:', arenaSessionId?.substring(0, 10));
      const remoteApiUrl = `https://api.arenasolutions.com/v1/files/${fileGuid}/content`;
      
      const response = await fetch(remoteApiUrl, {
        method: 'GET',
        headers: {
          'arena_session_id': arenaSessionId,
        },
      });

      if (!response.ok) {
        console.log('Arena file content failed:', response.status, response.statusText);
        return res.status(response.status).json({ message: 'Arena file content request failed' });
      }

      // Get the content type from the response
      const contentType = response.headers.get('content-type') || 'application/octet-stream';
      
      // Set appropriate headers
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
      
      // Stream the response
      const buffer = await response.arrayBuffer();
      res.send(Buffer.from(buffer));
    } catch (error) {
      console.error('Arena file content error:', error);
      res.status(500).json({ message: "Arena file content request failed" });
    }
  });

  // In-memory webhook storage (replace with database in production)
  const webhookHistory: any[] = [];

  // Webhook signature verification function
  const verifyWebhookSignature = (payload: string, signature: string, secret: string): boolean => {
    try {
      const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(payload, 'utf8')
        .digest('hex');
      
      // Arena might send signature as 'sha256=<hash>' or just '<hash>'
      const actualSignature = signature.replace('sha256=', '');
      
      return crypto.timingSafeEqual(
        Buffer.from(expectedSignature, 'hex'),
        Buffer.from(actualSignature, 'hex')
      );
    } catch (error) {
      console.error('Signature verification error:', error);
      return false;
    }
  };

  // Webhook endpoints for Arena integration
  app.post("/api/webhooks/arena", async (req: Request, res: Response) => {
    try {
      console.log('Arena webhook received:', {
        headers: req.headers,
        body: req.body,
        timestamp: new Date().toISOString()
      });

      // Get the webhook secret (in production, you'd set this as an environment variable)
      const webhookSecret = process.env.ARENA_WEBHOOK_SECRET || 'your-webhook-secret-key';
      
      // Verify webhook signature if present
      const signature = req.headers['x-arena-signature'] || req.headers['x-signature'] || req.headers['signature'];
      if (signature && typeof signature === 'string') {
        const rawBody = JSON.stringify(req.body);
        const isValid = verifyWebhookSignature(rawBody, signature, webhookSecret);
        
        if (!isValid) {
          console.error('Invalid webhook signature');
          return res.status(401).json({ message: "Invalid signature" });
        }
        console.log('Webhook signature verified successfully');
      } else {
        console.log('No signature header found - accepting webhook (for testing)');
      }

      // Store webhook data
      const webhookData = {
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        type: req.body?.type || 'unknown',
        status: 'processed',
        summary: `Arena ${req.body?.type || 'webhook'} - ${req.body?.data?.webhook?.name || 'Unknown event'}`,
        body: req.body,
        headers: req.headers,
        processed: true,
        verified: !!signature
      };

      // Add to history (keep last 50 events)
      webhookHistory.unshift(webhookData);
      if (webhookHistory.length > 50) {
        webhookHistory.pop();
      }

      // Here you can add logic to:
      // - Update fields based on webhook data
      // - Move workflows
      // - Delete items
      // - Trigger other actions

      console.log('Webhook processed:', webhookData.id);
      
      res.status(200).json({ 
        message: "Webhook received successfully",
        id: webhookData.id,
        timestamp: webhookData.timestamp,
        verified: webhookData.verified
      });
    } catch (error) {
      console.error('Webhook processing error:', error);
      res.status(500).json({ message: "Webhook processing failed" });
    }
  });

  // Get webhook history/status
  app.get("/api/webhooks", async (req: Request, res: Response) => {
    try {
      res.json({ webhooks: webhookHistory });
    } catch (error) {
      console.error('Webhook history error:', error);
      res.status(500).json({ message: "Failed to fetch webhook history" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
