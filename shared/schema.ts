import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, json, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  initials: text("initials").notNull(),
  arenaSessionId: text("arena_session_id"),
  arenaWorkspaceId: text("arena_workspace_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const plmObjects = pgTable("plm_objects", {
  id: varchar("id").primaryKey(),
  guid: text("guid").notNull().unique(),
  number: text("number"),
  name: text("name").notNull(),
  title: text("title"),
  type: text("type").notNull(),
  status: text("status").notNull(),
  description: text("description"),
  version: text("version"),
  owner: text("owner").notNull(),
  category: text("category"),
  arenaEndpoint: text("arena_endpoint"),
  createdAt: timestamp("created_at").defaultNow(),
  modifiedAt: timestamp("modified_at").defaultNow(),
  properties: json("properties"),
});

export const documents = pgTable("documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  fileName: text("file_name").notNull(),
  fileSize: text("file_size").notNull(),
  fileType: text("file_type").notNull(),
  objectId: varchar("object_id").references(() => plmObjects.id),
  uploadedAt: timestamp("uploaded_at").defaultNow(),
  url: text("url"),
});

export const objectRelations = pgTable("object_relations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  parentId: varchar("parent_id").references(() => plmObjects.id),
  childId: varchar("child_id").references(() => plmObjects.id),
  relationType: text("relation_type").notNull(),
});

export const activities = pgTable("activities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  objectId: varchar("object_id").references(() => plmObjects.id),
  userId: varchar("user_id").references(() => users.id),
  action: text("action").notNull(),
  description: text("description"),
  timestamp: timestamp("timestamp").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  name: true,
  email: true,
  initials: true,
});

export const insertPlmObjectSchema = createInsertSchema(plmObjects).pick({
  guid: true,
  number: true,
  name: true,
  title: true,
  type: true,
  status: true,
  description: true,
  version: true,
  owner: true,
  category: true,
  arenaEndpoint: true,
  properties: true,
});

export const insertDocumentSchema = createInsertSchema(documents).pick({
  name: true,
  fileName: true,
  fileSize: true,
  fileType: true,
  objectId: true,
  url: true,
});

export const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export const arenaLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  workspaceId: z.string().min(1),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertPlmObject = z.infer<typeof insertPlmObjectSchema>;
export type PlmObject = typeof plmObjects.$inferSelect;
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type Document = typeof documents.$inferSelect;
export type ObjectRelation = typeof objectRelations.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type LoginRequest = z.infer<typeof loginSchema>;
export type ArenaLoginRequest = z.infer<typeof arenaLoginSchema>;
