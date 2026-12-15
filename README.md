Klasrum — School, in sync

A modern school management platform built to bring school administration, academic management, teachers and students into one connected system.

"Live Application" (https://klasrum.vercel.app/) · "GitHub Repository" (https://github.com/Talent-1/klasrum-)

---

About Klasrum

Klasrum is a web-based school management platform designed to simplify school operations and improve the way academic information is managed, accessed and communicated.

Built with Next.js and Supabase, Klasrum provides a centralised environment for managing school records, classes, students, staff, academic sessions, attendance, grading and examination results.

The platform is designed around a multi-tenant architecture, allowing individual schools to operate within their own organisational space, with role-based access to relevant information and functionality.

Klasrum is an actively developed, production-deployed application, evolving towards a comprehensive school management solution.

Core Features

School Administration

- School dashboard and administrative overview.
- School profile and settings management.
- Academic session and term management.
- Centralised management of school records.

Classes and Student Management

- Class creation and organisation.
- Student registration and record management.
- Class assignment and student organisation.
- Support for structured academic class levels.

Staff Management

- Staff registration and account provisioning.
- Teacher management.
- Role-based access to relevant school functions.
- Teacher assignment management.

Academic Management

- Subject management.
- Teacher-to-class and subject assignments.
- Configurable grading structures.
- Continuous Assessment (CA) and examination score management.
- Class broadsheets and academic performance records.
- Results management and publishing workflows.

Attendance Management

- Student attendance records.
- Class-based attendance management.
- Attendance tracking within the school administration workflow.

Results and Reporting

- Academic result processing.
- Student report cards.
- Class broadsheets.
- Aggregated academic performance information.
- PDF report generation and export workflows.

Result Access and Scratch Cards

- Scratch-card management interface.
- Result access workflows.
- Controlled access to published academic results.

Technology Stack

Klasrum is built using modern web technologies:

Technology| Purpose
Next.js (App Router)| Application framework
React| User interface
TypeScript| Type-safe development
Tailwind CSS| Styling and responsive layouts
Supabase| Backend services
PostgreSQL| Relational database
Supabase Auth| Authentication
Row Level Security (RLS)| Database-level access control
Vercel| Application deployment
Progressive Web App (PWA)| Installable application experience

Architecture and Security

Klasrum follows a multi-tenant application architecture.

Each school operates within its own data scope, with school-level separation enforced through database relationships and access-control policies.

Multi-Tenant Data Isolation

- School-specific records are associated with their respective school identifiers.
- School-scoped database relationships support data separation.
- Row Level Security policies provide database-level access restrictions.

Role-Based Access Control

The platform is designed around distinct user roles, including:

- Administrator: Manages school operations, academic configuration, staff, students and administrative workflows.
- Teacher: Accesses assigned teaching responsibilities and authorised academic functions.
- Student: Accesses relevant student-facing information and published academic records.

Role and school membership information used for authorisation is based on trusted authentication metadata and server-side controls.

Security Principles

Security is an important part of Klasrum's architecture.

The application follows these principles:

- Tenant isolation through school-scoped data access.
- Role-based permissions.
- Supabase Row Level Security.
- Trusted server-side handling of privileged operations.
- Protection of service-role credentials.
- Separation of administrative and teaching responsibilities.

The objective is to ensure that users can only access information and perform operations permitted by their assigned roles and responsibilities.

Development Setup

Prerequisites

- Node.js 20 or later.
- npm.
- A Supabase project.
- Git.

Installation

Clone the repository:

git clone https://github.com/Talent-1/klasrum-.git
cd klasrum-

Install dependencies:

npm install

Configure the environment variables required by the application.

Create a ".env.local" file in the project root and supply the appropriate Supabase project credentials.

Example:

NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

Additional server-side environment variables may be required depending on the application configuration.

Never commit ".env.local" or expose Supabase service-role credentials in client-side code.

Run the Development Server

npm run dev

Open:

http://localhost:3000

Production Build

npm run build
npm run start

Database and Supabase

Klasrum uses Supabase as its backend platform, with PostgreSQL as its relational database.

The database architecture supports school-scoped records, authentication and access control.

Database migrations and schema definitions are maintained in the repository's Supabase migration directory.

For a new development environment, review the existing migrations and environment configuration before provisioning a Supabase project.

Privileged operations should be performed through trusted server-side processes rather than exposing administrative credentials to the browser.

Deployment

Klasrum is deployed on Vercel.

Production URL: https://klasrum.vercel.app/

The application uses GitHub for source control and Vercel for deployment workflows.

Production environment variables and backend configuration are managed separately from the source code.

Project Status

Klasrum is an actively developed, production-deployed school management application.

Development is focused on improving existing administrative workflows, strengthening access controls, expanding academic management capabilities and delivering a reliable experience for schools, teachers and students.

The platform continues to evolve as new features are implemented and existing workflows are refined.

Product Vision

Our vision is to make school administration more organised, accessible and efficient.

Klasrum aims to reduce fragmented administrative processes, improve academic record management and create a more connected school environment.

School, in sync.

---

Contributing

Klasrum is an evolving software project. Suggestions, technical feedback and contributions that improve its reliability, usability, security and functionality are welcome.

For enquiries and collaboration, please use the repository's GitHub issue and discussion channels where available.

---

Klasrum — School, in sync.