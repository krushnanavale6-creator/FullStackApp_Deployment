# FullStackApp_Deployment
# GymCRUD | AWS EC2 Deployment | Three-tier-Deployment 

**Deploying a Full-Stack Application on AWS with Nginx, Spring Boot, and MariaDB**

A hands-on cloud deployment project demonstrating how to host a full-stack CRUD application on an AWS EC2 instance, configure a web server as a reverse proxy, connect a Java backend to a relational database, and expose the application through a public endpoint.

**Live Demo:** [GymCRUD Application](http://44.198.190.100/)

**Deployment Platform:** AWS EC2  
**Deployment Type:** Single-instance, three-tier application architecture

---

## Overview

GymCRUD is a gym member management application deployed on an Amazon EC2 virtual machine running Amazon Linux 2023.

The frontend is served by Nginx, which also forwards API requests to a Spring Boot backend. The backend communicates with MariaDB for persistent data storage.

The main objective of this project was to gain practical experience deploying an application to a cloud virtual machine, configuring communication between application components, troubleshooting deployment failures, and making the application accessible over the internet.

### Key Highlights

- Deployed a Java Spring Boot application on AWS EC2.
- Configured Nginx to serve static frontend files and reverse-proxy REST API requests.
- Integrated Spring Boot with MariaDB using Spring Data JPA.
- Configured a dedicated database user with database-specific privileges.
- Built the backend using Maven.
- Diagnosed database authentication errors and frontend API connectivity issues.
- Tested the backend directly and through the Nginx reverse proxy.

---

## Architecture

```text
                      USER
                       |
                       v
                Public EC2 IP
                 HTTP :80
                       |
                       v
                +-------------+
                |    Nginx    |
                | Web Server  |
                +-------------+
                  /         \
                 /           \
        Static Files       /api/*
               |               |
               v               v
        +-------------+  +----------------+
        |  Frontend   |  |  Spring Boot   |
        | HTML/CSS/JS |  |   REST API     |
        +-------------+  |    :5000       |
                         +----------------+
                                  |
                                  | JDBC
                                  v
                         +----------------+
                         |    MariaDB     |
                         |    :3306       |
                         +----------------+
```

**Deployment model:** All three application tiers run on one EC2 instance. This is a single-instance learning deployment, not a multi-server or highly available production architecture.

### Request Flow

1. A user opens the application using the EC2 public IP address.
2. Nginx serves the frontend's HTML, CSS, and JavaScript files.
3. The frontend sends API requests to the relative `/api` path.
4. Nginx forwards those requests to the Spring Boot application on port `5000`.
5. Spring Boot processes requests and uses Spring Data JPA to interact with MariaDB.
6. The API response travels back through Nginx to the browser.

This configuration allows the frontend and backend to communicate through the same public origin without requiring the browser to connect directly to port `5000`.

---

## Technology Stack

| Category | Technologies |
|---|---|
| Cloud Infrastructure | AWS EC2 |
| Operating System | Amazon Linux 2023 |
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Java 17, Spring Boot |
| Persistence Layer | Spring Data JPA, Hibernate |
| Database | MariaDB |
| Web Server / Reverse Proxy | Nginx |
| Build Tool | Apache Maven |
| Version Control | Git, GitHub |
| Linux Administration | Shell commands, system services, log inspection |

---

## Deployment Workflow

### 1. Provisioned the EC2 Instance

Launched an Amazon EC2 instance running Amazon Linux 2023 and connected to it over SSH.

Installed the required software packages for hosting the frontend, running the Java application, and managing relational database storage.

### 2. Installed and Configured Dependencies

Installed and configured:

- Java 17 for the Spring Boot application.
- Git to retrieve the application source code.
- Maven to build the backend.
- MariaDB to store application data.
- Nginx to serve the frontend and proxy API traffic.

### 3. Configured the Database

Created the application database and a dedicated database user.

Configured Spring Boot to connect to MariaDB using JDBC. Verified database connectivity and resolved an authentication failure caused by mismatched database credentials.

### 4. Built and Deployed the Backend

Built the Spring Boot application using Maven and generated an executable JAR file.

Started the application on port `5000` and inspected application logs to verify that Spring Boot initialized successfully and established a database connection.

### 5. Configured Nginx

Configured Nginx to:

- Serve the static frontend files.
- Forward requests under `/api/` to Spring Boot.
- Keep the backend API accessible through the web server rather than requiring a separate public frontend-to-backend connection.

Updated the frontend API base URL to use a relative path, preventing the browser from incorrectly requesting `localhost:5000`.

### 6. Validated the Deployment

Tested the backend API locally on the EC2 instance and through Nginx.

Verified that the API returned an HTTP success response and that the frontend was accessible through the EC2 public IP.

---

## Challenges Solved

### Database Authentication Failure

**Problem:** Spring Boot failed during startup because MariaDB rejected the application's database credentials. Hibernate also reported that it could not determine the database dialect.

**Resolution:** Inspected the application logs, identified the underlying authentication error, corrected the database user's credentials, and verified database access independently before restarting the backend.

**Learning:** Framework errors can be secondary symptoms. Identifying the first underlying exception is more effective than changing unrelated configuration settings.

### Frontend API Connectivity

**Problem:** The browser attempted to access `localhost:5000`, resulting in `ERR_CONNECTION_REFUSED`.

**Resolution:** Changed the frontend API base URL to `/api` and configured Nginx to forward API requests to the backend running on the EC2 instance.

**Learning:** `localhost` refers to the machine making the request. A relative API path combined with a reverse proxy avoids this deployment configuration problem.

### Nginx Static File Serving

**Problem:** Nginx returned a `404 Not Found` response when serving the frontend.

**Resolution:** Inspected the Nginx configuration and frontend file paths, corrected the relevant file-access configuration, and verified the website again.

**Learning:** Correct web server configuration includes both the document root and the filesystem permissions needed by the Nginx worker process.

---

## Security Considerations

The deployment incorporates basic security practices appropriate for a learning environment:

- Use SSH access restricted to trusted IP addresses.
- Keep the MariaDB port (`3306`) private.
- Avoid exposing the Spring Boot port (`5000`) directly to the internet.
- Use a dedicated database account instead of the database root account.
- Keep database credentials out of GitHub and source-controlled configuration files.
- Use HTTPS before handling real user traffic.

**Production hardening still required:** HTTPS/TLS, stronger secrets management, least-privilege IAM, centralized monitoring, backups, and a more resilient infrastructure design.

---

## Project Status

- [x] AWS EC2 instance provisioned
- [x] Java and Maven configured
- [x] MariaDB installed and database created
- [x] Spring Boot backend deployed
- [x] Database connectivity verified
- [x] Nginx configured for frontend hosting
- [x] Nginx reverse proxy configured for API requests
- [x] Frontend and backend connectivity tested
- [ ] HTTPS configuration
- [ ] Automated application deployment
- [ ] Docker and Docker Compose
- [ ] Infrastructure provisioning with Terraform
- [ ] Centralized monitoring and alerting

---

## Next Steps

The planned improvements are:

1. **Service management:** Run the backend as a managed Linux service with automatic restart behavior.
2. **Containerization:** Package the application components using Docker and manage them with Docker Compose.
3. **CI/CD:** Build a GitHub Actions pipeline to automate testing, packaging, and deployment.
4. **Infrastructure as Code:** Use Terraform to provision and manage AWS resources.
5. **Monitoring:** Introduce centralized logs, metrics, alarms, and health checks.
6. **Cloud architecture:** Explore managed database services and container deployment on Amazon ECS.

---

## What This Project Demonstrates

This project demonstrates practical exposure to cloud VM provisioning, Linux administration, Java application deployment, database configuration, HTTP reverse proxying, REST API connectivity, application troubleshooting, and basic cloud security practices.

It provides a foundation for progressing from manual deployments toward automated, repeatable DevOps workflows.

---

## Deployment

**Application URL:** [http://44.198.190.100/](http://44.198.190.100/)

*Note: This application is hosted on a learning EC2 instance. Availability depends on the instance state and public IP address. The deployment is not intended for production use.*

