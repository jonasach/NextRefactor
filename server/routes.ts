import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { loginSchema, insertPlmObjectSchema, insertDocumentSchema } from "@shared/schema";
import { z } from "zod";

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

  const httpServer = createServer(app);
  return httpServer;
}
