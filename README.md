# SajiloPay

**Pay even when the network doesn't.**

SajiloPay is an offline-first digital payment platform designed with Nepal's connectivity challenges in mind. The idea behind the project is simple: users should be able to make small, controlled payments even when they temporarily lose internet access.

The project focuses on creating a simple wallet experience where users can keep a separate offline balance, make payments within that limit, and sync those transactions once the connection is back.

---

## 1. The Problem

Digital payment services have become a regular part of our daily lives. However, most of them require a stable internet connection to complete a transaction.

In places with weak network coverage, during network outages, or in situations where the network is overloaded, users may have enough money in their wallet but still be unable to make a payment.

This made us think about a simple question:

> **What if you have money in your wallet but no internet connection?**

SajiloPay was created around this problem.

---

## 2. Our Solution

SajiloPay uses an offline-first approach to make digital payments more flexible.

Instead of making the complete wallet balance available for offline spending, the user can keep a specific amount as an **offline reserve**. This amount can then be used for approved payments when the device is offline.

Once the internet connection is available again, pending transactions can be synchronized.

The main features include:

* Personal wallet
* Offline wallet
* Offline payments
* Offline spending limits
* Transaction history
* Pending transaction tracking
* Transaction synchronization
* Merchant console
* Security information
* Online, offline, and syncing status

---

## 3. How It Works

The basic idea is to divide the wallet into the normal available balance and an offline reserve.

For example:

```text
Total Balance: NPR 5,000

Online Available: NPR 4,000
Offline Reserve:  NPR 1,000
```

If the user makes an offline payment of NPR 300:

```text
Offline Reserve:  NPR 1,000
Payment:         -NPR 300
                 ----------
Remaining:        NPR 700
```

The transaction is kept as a pending transaction and can be synchronized after the connection is restored.

The overall flow looks like this:

```text
User
  |
  v
Offline Wallet
  |
  v
Make Payment
  |
  v
Check Offline Limit
  |
  v
Transaction Queued
  |
  v
Connection Restored
  |
  v
Transaction Synced
```

---

## 4. Personal Wallet

The personal wallet is the main dashboard for users.

It allows users to see:

* Total balance
* Online available balance
* Offline reserve
* Recent transactions
* Payment options
* Receive money
* Transaction history
* Offline wallet
* Sync status
* Security information

Example demo data:

```text
Total Balance
NPR 5,000

Online Available
NPR 4,000

Offline Reserve
NPR 1,000
```

---

## 5. Offline Wallet

The Offline Wallet is the main feature of SajiloPay.

Users can keep a specific amount of their balance available for offline payments. The user cannot spend more than the available offline amount.

This gives the offline payment system a simple spending limit and helps prevent unrestricted offline transactions.

The idea is:

```text
Wallet Balance
      |
      +------------------+
      |                  |
      v                  v
Online Balance     Offline Reserve
NPR 4,000          NPR 1,000
```

---

## 6. Offline Payments

When the user does not have an internet connection, they can use the offline wallet for approved payments.

The system checks the available offline balance before accepting the payment.

```text
Enter Payment
      |
      v
Check Offline Balance
      |
      v
Payment Approved
      |
      v
Transaction Saved
      |
      v
Waiting for Sync
```

If the payment is higher than the available offline balance, the transaction cannot be completed.

---

## 7. Sync Center

The Sync Center is used to keep track of transactions that are waiting to be synchronized.

For example:

```text
Offline Payment
      |
      v
Pending Transaction
      |
      v
Internet Connection Returns
      |
      v
Synchronization
      |
      v
Transaction Settled
```

This helps users understand which transactions are already completed and which ones are still waiting for synchronization.

---

## 8. Merchant Console

SajiloPay also includes a separate merchant-side interface.

The merchant can view:

* Overview
* Transactions
* Pending settlements
* Settlement history
* Security information

The merchant flow is:

```text
Merchant Console
      |
      +-- Overview
      |
      +-- Transactions
      |
      +-- Pending Settlement
      |
      +-- Settlements
      |
      +-- Security
```

This gives the project both a customer-side and merchant-side payment experience.

---

## 9. Security

Since offline payments involve transactions without a live connection, security is an important part of the project.

The prototype focuses on:

* Device verification
* Offline authorization
* Offline spending limits
* Transaction validation
* Pending transaction tracking
* Secure synchronization

The main idea is that going offline should not mean having unlimited access to the wallet.

---

## 10. Technology Stack

### Frontend

* React
* TypeScript
* Vite
* Tailwind CSS
* Wouter
* Radix UI
* Lucide React
* Framer Motion
* Recharts
* React Hook Form
* Zod
* Sonner

### Backend

* Node.js
* Express
* TypeScript
* Prisma
* PostgreSQL-compatible database architecture
* JWT
* bcryptjs
* CORS
* dotenv

---

## 11. Project Structure

```text
CodeCrafter/
|
+-- client/
|   +-- public/
|   |   +-- images/
|   |
|   +-- src/
|       +-- components/
|       |   +-- ui/
|       |
|       +-- hooks/
|       |
|       +-- lib/
|       |
|       +-- App.tsx
|       +-- index.css
|       +-- main.tsx
|
+-- server/
|   +-- index.ts
|
+-- shared/
|   +-- const.ts
|
+-- patches/
|
+-- package.json
+-- pnpm-lock.yaml
+-- tsconfig.json
+-- tsconfig.node.json
+-- vite.config.ts
+-- components.json
+-- .prettierrc
+-- .gitignore
```

---

## 12. Application Sections

### Personal Wallet

```text
Personal Wallet
|
+-- Overview
+-- Wallet
+-- Pay
+-- Receive
+-- Transactions
+-- Offline Wallet
+-- Sync Center
+-- Security
```

### Merchant Console

```text
Merchant Console
|
+-- Overview
+-- Transactions
+-- Pending Settlement
+-- Settlements
+-- Security
```

---

## 13. Demo Flow

### Personal Wallet

```text
Landing Page
     |
     v
Try the Demo
     |
     v
Personal Wallet
     |
     v
View Balance
     |
     v
View Transactions
```

### Offline Payment

```text
Wallet
  |
  v
Offline Wallet
  |
  v
Enable Offline Mode
  |
  v
Make Payment
  |
  v
Check Offline Limit
  |
  v
Transaction Queued
```

### Synchronization

```text
Offline Payment
      |
      v
Pending Transaction
      |
      v
Connection Restored
      |
      v
Sync
      |
      v
Transaction Settled
```

### Merchant

```text
Merchant Console
      |
      v
Transactions
      |
      v
Pending Settlement
      |
      v
Settlements
```

---

## 14. Demo Data

The project contains sample data to demonstrate the wallet and transaction flow.

Example wallet:

```text
Total Balance
NPR 5,000

Online Available
NPR 4,000

Offline Reserve
NPR 1,000
```

Example transactions:

| Transaction      |  Amount | Status       |
| ---------------- | ------: | ------------ |
| Himalayan Coffee | NPR 250 | Settled      |
| City Mart        | NPR 300 | Settled      |
| Bus Ticket       | NPR 150 | Pending Sync |

The data shown in the demo is simulated and does not represent real financial transactions.

---

## 15. Use Cases in Nepal

SajiloPay is mainly designed around situations where internet connectivity may not always be reliable.

### Remote Areas

People living or traveling in areas with limited connectivity could benefit from a controlled offline payment option.

### Network Problems

The system can provide an alternative payment experience when the network is temporarily unavailable.

### Emergencies

Small and essential payments could still be possible during situations where connectivity is disrupted.

### Crowded Places

Large gatherings can sometimes put pressure on mobile networks. An offline-first payment model could help in such situations.

### Transportation

The concept could also be useful for small payments in transportation where network connectivity may not always be stable.

---

## 16. Running the Project

### Prerequisites

You need:

* Node.js
* pnpm
* Git

### Clone the Repository

```bash
git clone https://github.com/Prabin11-hub/CodeCrafter.git
```

### Open the Project

```bash
cd CodeCrafter
```

### Install Dependencies

```bash
pnpm install
```

### Start the Frontend

```bash
pnpm dev
```

### Start the Backend

Open another terminal:

```bash
pnpm backend:dev
```

---

## 17. Available Commands

| Command            | Purpose                              |
| ------------------ | ------------------------------------ |
| `pnpm dev`         | Runs the frontend development server |
| `pnpm backend:dev` | Runs the backend development server  |
| `pnpm build`       | Creates a production build           |
| `pnpm start`       | Starts the production application    |
| `pnpm preview`     | Previews the production frontend     |
| `pnpm check`       | Checks TypeScript                    |
| `pnpm format`      | Formats the project                  |

---

## 18. Future Improvements

There are several areas where SajiloPay could be developed further:

* Real payment gateway integration
* Stronger offline transaction security
* Secure device binding
* Cryptographic transaction signing
* Real merchant settlement
* Fraud detection
* Production authentication
* Database-backed synchronization
* Push notifications
* QR-based offline payments
* Better transaction conflict handling
* Automated testing
* Production deployment

---

## 19. Prototype Disclaimer

SajiloPay is currently a prototype created to demonstrate the concept of offline-first digital payments.

It does not process real money and should not be considered a production financial service.

The payment, offline transaction, synchronization, and security features are implemented for demonstration and learning purposes.

---

## 20. Contributors

This project was developed by:

* **Pallabi Adhikari**
* **Shivdev Mandal**
* **Prabin Bhattarai**

We worked together on the development, design, functionality, and overall implementation of SajiloPay.

---

## 21. About the Team

We are a team of developers interested in building practical technology solutions for real-world problems.

For SajiloPay, we focused on the problem of digital payments depending too heavily on internet connectivity and explored how an offline-first approach could provide a better experience in situations where the network is unavailable.

Through this project, we worked with frontend development, backend development, TypeScript, payment workflows, offline-first concepts, user interface design, and transaction synchronization.

---

## 22. Repository

GitHub Repository:

https://github.com/Prabin11-hub/CodeCrafter

---

## 23. Project Vision

Most digital payment systems assume that the user will always have an internet connection.

SajiloPay explores a different idea:

> **What if a payment could still be initiated when the connection is not available?**

Our goal is to explore a more resilient digital payment experience where users can make controlled payments offline and synchronize them once the connection returns.

**Your money should keep moving, even when the signal doesn't.**

---

## License

This project is licensed under the MIT License.
