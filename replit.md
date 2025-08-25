# replit.md

## Overview

This is a modern PLM (Product Lifecycle Management) application built as a full-stack web application. The system provides a comprehensive platform for managing product objects, documents, user authentication, and activity tracking. It features a React-based frontend with a sophisticated UI component library and an Express.js backend with structured data management.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **UI Components**: Built on shadcn/ui component library with Radix UI primitives
- **Styling**: Tailwind CSS with custom design system featuring Microsoft-inspired color palette
- **State Management**: TanStack Query (React Query) for server state management and caching
- **Routing**: Wouter for lightweight client-side routing
- **Form Handling**: React Hook Form with Zod validation

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **API Design**: RESTful API with structured route handling
- **Error Handling**: Centralized error handling middleware with consistent JSON responses
- **Request Logging**: Custom middleware for API request/response logging

### Data Storage Solutions
- **ORM**: Drizzle ORM for type-safe database operations
- **Database**: PostgreSQL with Neon serverless database provider
- **Schema Management**: Centralized schema definitions with Zod validation
- **Migration System**: Drizzle Kit for database migrations
- **Storage Strategy**: In-memory storage implementation with interface abstraction for future database integration

### Authentication and Authorization
- **Authentication Method**: Username/password based authentication
- **Session Management**: Simple credential validation without complex session management
- **User Storage**: Local storage for client-side user state persistence
- **Authorization Pattern**: Route-based protection with redirect logic

### Data Models
The system manages five core entities:
- **Users**: Authentication and profile information
- **PLM Objects**: Core product lifecycle objects with metadata
- **Documents**: File attachments linked to PLM objects
- **Object Relations**: Parent-child relationships between PLM objects
- **Activities**: Audit trail and activity logging

### UI/UX Design Patterns
- **Layout**: Three-panel layout (sidebar, object list, detail view)
- **Component Pattern**: Modular component architecture with reusable UI elements
- **Modal System**: Dialog-based interactions for actions and document viewing
- **Responsive Design**: Mobile-first approach with adaptive layouts
- **Loading States**: Skeleton components and loading indicators throughout

### Development and Build System
- **Build Tool**: Vite for fast development and optimized production builds
- **Code Quality**: TypeScript strict mode with comprehensive type checking
- **Styling**: PostCSS with Tailwind CSS and autoprefixer
- **Path Aliases**: Structured import paths with @ prefix for clean imports

## External Dependencies

### Core Framework Dependencies
- **React Ecosystem**: React 18+ with modern hooks and concurrent features
- **Vite**: Modern build tool with hot module replacement and optimized bundling
- **Express.js**: Minimalist web framework for Node.js backend

### UI and Styling
- **shadcn/ui**: Modern component library built on Radix UI primitives
- **Radix UI**: Headless, accessible UI component primitives
- **Tailwind CSS**: Utility-first CSS framework for rapid styling
- **Lucide React**: Modern icon library with consistent design

### Data Management
- **Drizzle ORM**: Type-safe ORM with excellent TypeScript integration
- **Neon Database**: Serverless PostgreSQL platform
- **TanStack Query**: Powerful data synchronization for React applications
- **Zod**: TypeScript-first schema validation library

### Development Tools
- **TypeScript**: Static type checking for JavaScript
- **Replit Integration**: Development environment plugins and runtime error handling
- **PostCSS**: CSS processing with autoprefixer support

### Utility Libraries
- **date-fns**: Modern JavaScript date utility library
- **clsx**: Utility for constructing className strings conditionally
- **nanoid**: URL-safe unique string ID generator