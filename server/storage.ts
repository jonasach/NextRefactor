import { type User, type InsertUser, type PlmObject, type InsertPlmObject, type Document, type InsertDocument, type ObjectRelation, type Activity } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // PLM Object methods
  getPlmObjects(): Promise<PlmObject[]>;
  getPlmObject(id: string): Promise<PlmObject | undefined>;
  createPlmObject(object: InsertPlmObject): Promise<PlmObject>;
  updatePlmObject(id: string, updates: Partial<PlmObject>): Promise<PlmObject | undefined>;
  deletePlmObject(id: string): Promise<boolean>;
  
  // Document methods
  getDocumentsByObjectId(objectId: string): Promise<Document[]>;
  createDocument(document: InsertDocument): Promise<Document>;
  deleteDocument(id: string): Promise<boolean>;
  
  // Object relations
  getObjectRelations(objectId: string): Promise<ObjectRelation[]>;
  
  // Activities
  getActivitiesByObjectId(objectId: string): Promise<Activity[]>;
  createActivity(activity: Omit<Activity, 'id' | 'timestamp'>): Promise<Activity>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private plmObjects: Map<string, PlmObject>;
  private documents: Map<string, Document>;
  private objectRelations: Map<string, ObjectRelation>;
  private activities: Map<string, Activity>;

  constructor() {
    this.users = new Map();
    this.plmObjects = new Map();
    this.documents = new Map();
    this.objectRelations = new Map();
    this.activities = new Map();
    
    // Initialize with sample data
    this.initializeSampleData();
  }

  private initializeSampleData() {
    // Create sample user
    const sampleUser: User = {
      id: "user-1",
      username: "admin",
      password: "admin", // In production, this should be hashed
      name: "John Doe",
      email: "john.doe@company.com",
      initials: "JD",
      createdAt: new Date(),
    };
    this.users.set(sampleUser.id, sampleUser);

    // Create sample PLM objects
    const sampleObjects: PlmObject[] = [
      {
        id: "PLM-A2024-001",
        name: "Product Assembly A-2024",
        type: "Mechanical Assembly",
        status: "Active",
        description: "Main assembly unit for the product line A series. Contains all necessary mechanical components and electronic interfaces for operation.",
        version: "1.2.3",
        owner: "John Smith",
        createdAt: new Date("2024-03-10"),
        modifiedAt: new Date("2024-03-15T14:30:00"),
        properties: {
          weight: "2.5kg",
          material: "Aluminum",
          dimensions: "150x100x50mm"
        }
      },
      {
        id: "PLM-B5672-001",
        name: "Electronic Component B-5672",
        type: "Electronic Part",
        status: "Draft",
        description: "High-performance electronic component for signal processing.",
        version: "0.9.1",
        owner: "Sarah Johnson",
        createdAt: new Date("2024-03-12"),
        modifiedAt: new Date("2024-03-14T10:15:00"),
        properties: {
          voltage: "3.3V",
          current: "150mA",
          temperature: "-40°C to +85°C"
        }
      },
      {
        id: "PLM-C9834-001",
        name: "Software Module C-9834",
        type: "Software Component",
        status: "Active",
        description: "Control software module for system management.",
        version: "2.1.0",
        owner: "Mike Wilson",
        createdAt: new Date("2024-03-08"),
        modifiedAt: new Date("2024-03-12T16:45:00"),
        properties: {
          language: "C++",
          memory: "512KB",
          platform: "ARM Cortex-M4"
        }
      }
    ];

    sampleObjects.forEach(obj => this.plmObjects.set(obj.id, obj));

    // Create sample documents
    const sampleDocuments: Document[] = [
      {
        id: "doc-1",
        name: "Assembly_Manual_A2024.pdf",
        fileName: "Assembly_Manual_A2024.pdf",
        fileSize: "2.4 MB",
        fileType: "application/pdf",
        objectId: "PLM-A2024-001",
        uploadedAt: new Date("2024-03-15T12:30:00"),
        url: "/files/Assembly_Manual_A2024.pdf"
      },
      {
        id: "doc-2",
        name: "Specifications_A2024.docx",
        fileName: "Specifications_A2024.docx",
        fileSize: "1.8 MB",
        fileType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        objectId: "PLM-A2024-001",
        uploadedAt: new Date("2024-03-14T09:15:00"),
        url: "/files/Specifications_A2024.docx"
      }
    ];

    sampleDocuments.forEach(doc => this.documents.set(doc.id, doc));

    // Create sample activities
    const sampleActivities: Activity[] = [
      {
        id: "activity-1",
        objectId: "PLM-A2024-001",
        userId: "user-1",
        action: "update",
        description: "Updated the assembly manual",
        timestamp: new Date("2024-03-15T12:30:00")
      },
      {
        id: "activity-2",
        objectId: "PLM-A2024-001",
        userId: "user-1",
        action: "approve",
        description: "Approved version 1.2.3",
        timestamp: new Date("2024-03-14T14:20:00")
      }
    ];

    sampleActivities.forEach(activity => this.activities.set(activity.id, activity));
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.username === username);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { 
      ...insertUser, 
      id,
      createdAt: new Date()
    };
    this.users.set(id, user);
    return user;
  }

  async getPlmObjects(): Promise<PlmObject[]> {
    return Array.from(this.plmObjects.values());
  }

  async getPlmObject(id: string): Promise<PlmObject | undefined> {
    return this.plmObjects.get(id);
  }

  async createPlmObject(insertObject: InsertPlmObject): Promise<PlmObject> {
    const id = randomUUID();
    const object: PlmObject = {
      ...insertObject,
      id,
      description: insertObject.description || null,
      version: insertObject.version || null,
      properties: insertObject.properties || null,
      createdAt: new Date(),
      modifiedAt: new Date()
    };
    this.plmObjects.set(id, object);
    return object;
  }

  async updatePlmObject(id: string, updates: Partial<PlmObject>): Promise<PlmObject | undefined> {
    const existing = this.plmObjects.get(id);
    if (!existing) return undefined;
    
    const updated = { ...existing, ...updates, modifiedAt: new Date() };
    this.plmObjects.set(id, updated);
    return updated;
  }

  async deletePlmObject(id: string): Promise<boolean> {
    return this.plmObjects.delete(id);
  }

  async getDocumentsByObjectId(objectId: string): Promise<Document[]> {
    return Array.from(this.documents.values()).filter(doc => doc.objectId === objectId);
  }

  async createDocument(insertDocument: InsertDocument): Promise<Document> {
    const id = randomUUID();
    const document: Document = {
      ...insertDocument,
      id,
      objectId: insertDocument.objectId || null,
      url: insertDocument.url || null,
      uploadedAt: new Date()
    };
    this.documents.set(id, document);
    return document;
  }

  async deleteDocument(id: string): Promise<boolean> {
    return this.documents.delete(id);
  }

  async getObjectRelations(objectId: string): Promise<ObjectRelation[]> {
    return Array.from(this.objectRelations.values()).filter(
      rel => rel.parentId === objectId || rel.childId === objectId
    );
  }

  async getActivitiesByObjectId(objectId: string): Promise<Activity[]> {
    return Array.from(this.activities.values())
      .filter(activity => activity.objectId === objectId)
      .sort((a, b) => (b.timestamp?.getTime() || 0) - (a.timestamp?.getTime() || 0));
  }

  async createActivity(activityData: Omit<Activity, 'id' | 'timestamp'>): Promise<Activity> {
    const id = randomUUID();
    const activity: Activity = {
      ...activityData,
      id,
      timestamp: new Date()
    };
    this.activities.set(id, activity);
    return activity;
  }
}

export const storage = new MemStorage();
