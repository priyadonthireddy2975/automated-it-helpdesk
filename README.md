
# Automated IT Helpdesk & Ticket Management System

![Google Apps Script](https://img.shields.io/badge/Google%20Apps%20Script-4285F4?style=flat-square&logo=google&logoColor=white)
![Google Forms](https://img.shields.io/badge/Google%20Forms-7248B9?style=flat-square&logo=googleforms&logoColor=white)
![Google Sheets](https://img.shields.io/badge/Google%20Sheets-34A853?style=flat-square&logo=googlesheets&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

## Overview

An automated IT helpdesk and incident management system built using Google Apps Script, Google Forms, and Google Sheets.

The system streamlines IT support operations by automating ticket creation, incident prioritization, notification workflows, SLA monitoring, and weekly management reporting.

It is designed as a lightweight, low-cost alternative to traditional helpdesk platforms for small and growing organizations.

## Dashboard Preview

![IT Helpdesk Dashboard](screenshots/synthetic-dashboard.png)

*Performance dashboard generated using 12 synthetic test tickets.*

## Key Features

- Automated Google Form and spreadsheet initialization
- Unique ticket ID generation
- Rule-based incident priority classification
- Severity-based email notification support
- Optional Slack webhook integration
- Duplicate submission prevention
- Concurrent execution protection using LockService
- Automated SLA tracking and breach detection
- Resolution time calculation
- Weekly MIS reporting and category-wise analytics
- Vendor-associated incident tracking
- Spreadsheet formula injection protection

## System Architecture

```mermaid
flowchart TD
    A[Employee submits Google Form] --> B[Google Sheets response storage]
    B --> C[Apps Script submission trigger]
    C --> D[Validate submission]
    D --> E[Generate unique ticket ID]
    E --> F[Classify incident priority]
    F --> G[Ticket Register]
    F --> H{Critical incident?}
    H -->|Yes| I[Email or optional Slack alert]
    H -->|No| J[Standard ticket workflow]
    G --> K[SLA and resolution tracking]
    K --> L[Weekly MIS Dashboard]
```

## Technology Stack

| Technology | Purpose |
|---|---|
| Google Apps Script | Backend automation and business logic |
| JavaScript | Validation and incident processing |
| Google Forms | Incident submission interface |
| Google Sheets | Ticket storage and reporting |
| MailApp | Email notification support |
| Script Properties | Configuration management |
| LockService | Concurrent execution protection |
| Installable Triggers | Event-driven automation |

## Incident Priority and SLA

| Priority | Description | Resolution SLA |
|---|---|---|
| P1 Critical | Security incidents, safety hazards, or widespread outages | 4 hours |
| P3 Routine | Standard support requests and individual issues | 24 hours |

SLA targets are measured in elapsed hours.

The system automatically calculates resolution duration and identifies whether a ticket meets or breaches its SLA target.

## Project Screenshots

### 1. Incident Submission Form

Employees can submit IT support requests through a structured Google Form.

![Google Form](screenshots/google-form.png)

### 2. Automated Ticket Register

Submitted incidents are processed and assigned unique ticket IDs automatically.

![Ticket Register](screenshots/ticket-register.png)

### 3. Priority Classification and SLA Tracking

The system tracks incident severity, resolution duration, SLA targets, and compliance status.

![SLA Tracking](screenshots/sla-tracking.png)

### 4. Weekly MIS Dashboard

The dashboard provides operational visibility into ticket volume, resolution performance, SLA compliance, and incident categories.

![Weekly MIS](screenshots/weekly-mis.png)

## Testing and Validation

The system was validated using both form submissions and synthetic test records.

### Functional Test Results

| Test Case | Result |
|---|---|
| Automated ticket creation | Passed |
| Unique ticket ID generation | Passed |
| Critical hardware incident classification | Passed |
| Network outage classification | Passed |
| Routine software request classification | Passed |
| Resolution time calculation | Passed |
| SLA compliance detection | Passed |
| SLA breach detection | Passed |
| Weekly MIS updates | Passed |

### Synthetic Dataset Results

| Metric | Value |
|---|---:|
| Total tickets | 12 |
| P1 Critical tickets | 4 |
| P3 Routine tickets | 8 |
| Resolved tickets | 10 |
| Unresolved tickets | 2 |
| Average resolution time | 6.56 hours |
| SLA compliance | 77.78% |

SLA compliance is calculated using resolved tickets with valid resolution durations.

All demonstration records are fictional. Resolution timestamps were simulated to validate both successful SLA compliance and SLA breaches.

Email and optional Slack notification delivery were not tested in this public demo environment.

## Repository Structure

```text
automated-it-helpdesk/
├── src/
│   └── Code.gs
├── screenshots/
│   ├── google-form.png
│   ├── ticket-register.png
│   ├── sla-tracking.png
│   ├── weekly-mis.png
│   └── synthetic-dashboard.png
├── LICENSE
└── README.md
```

## Installation and Setup

### Prerequisites

- Google account
- Access to Google Apps Script
- Access to Google Forms and Google Sheets

### Setup Instructions

1. Clone or download this repository.
2. Open [Google Apps Script](https://script.google.com/).
3. Create a new standalone Apps Script project.
4. Copy the contents of `src/Code.gs` into the default `Code.gs` file.
5. Save the project.
6. Select the `setupHelpdesk` function and click Run.
7. Authorize the required Google permissions.
8. Open the generated Google Form and spreadsheet using the execution log URLs.
9. Review form access and notification settings.
10. Enable form responses and submit a fictional test incident.

The setup function initializes the required resources and submission trigger.

### Optional Notification Configuration

Configure the following values in Apps Script Project Settings under Script Properties:

| Property | Purpose |
|---|---|
| `ALERT_EMAIL` | Recipient address for critical incident notifications |
| `SLACK_WEBHOOK_URL` | Optional Slack incoming webhook URL |

Never commit personal email configuration, webhook secrets, or credentials to GitHub.

## Security and Privacy

- Configuration values are managed through Script Properties.
- Formula injection protection is implemented for submitted text.
- Form submissions are disabled by default until reviewed by the owner.
- Public screenshots contain demonstration data only.
- Working spreadsheets and form administration links remain private.

## Future Enhancements

- Automated ticket assignment
- SLA escalation notifications
- Role-based access control
- Advanced incident analytics
- Dedicated helpdesk web interface
- Integration with enterprise ticketing platforms

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

## Author

**Priya Donthireddy**

B.Tech Computer Science and Engineering | AWS Certified Cloud Practitioner

Interested in Cloud Computing, DevOps, IT Automation, and Infrastructure Management.

[GitHub](https://github.com/priyadonthireddy2975) | [Portfolio](https://priyadonthireddy2975.github.io/)
