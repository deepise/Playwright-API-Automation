---
pageId: "81592321"
title: "3.4.2.0. Identity Cryptographic Algorithms & Security Techniques"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-10T10:17:11.493Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/81592321/3.4.2.0.+Identity+Cryptographic+Algorithms+Security+Techniques"
parentId: "6389761"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.2. Identity & Authentication"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.2.0. Identity Cryptographic Algorithms & Security Techniques

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

# Approved invitation cryptographic compatibility

New invitation tokens use 32 cryptographically random bytes encoded as canonical base64url; store the SHA-256 binary verifier only. Issue with 48-hour persisted expiry. Issuance, validation and acceptance use the same verifier contract. Existing HMAC-era tokens need explicitly retained compatible verification or controlled supersession; do not guess algorithms. Six-digit OTP verifiers remain HMAC-bound to challenge ID, not plain SHA-256.

* * *

|  |
| --- |

## 1\. Purpose

This page defines the cryptographic algorithms and security techniques specifically used by the Identity & Authentication module.

The objective is to ensure that all developers use a consistent and approved approach for Identity-specific security concerns including:

- Password hashing

- Password salting

- Password peppering

- Login identifier protection

- MFA OTP verification

- Invitation token protection

- Password reset token protection

- Refresh token protection

- Push token encryption

- JWT access token signing

- Refresh-token rotation

- Refresh-token reuse detection

Generic cryptographic primitives and shared security capabilities are documented separately under:

```text
3.4.1. Global Utilities
```

Identity consumes those shared primitives while owning the Identity-specific security behavior defined in this document.

* * *

## 2\. Identity Security Algorithm Catalogue

| Area | Technique / Algorithm | Purpose | Notes |
| --- | --- | --- | --- |
| Password hashing | `Argon2id` | Securely hash user passwords | Preferred password hashing algorithm for our current design |
| Password salt | Cryptographically random salt | Ensure identical passwords generate different hashes | Generated per password using the approved Argon2 implementation |
| Password pepper | Secret application-level pepper | Adds an additional protection layer if password hashes are exposed | Optional; stored outside SQL in Azure Key Vault |
| Login identifier protection | `HMAC-SHA-256` | Protect normalized login identifiers stored in `login_attempts` | HMAC key must remain outside SQL |
| MFA OTP verifier | `HMAC-SHA-256` | Protect short OTP values stored as verifiers | Preferred over plain SHA-256 because OTP values have a small search space |
| Invitation token hashing | `SHA-256` | Store secure verifier for high-entropy invitation tokens | Raw invitation token is never persisted |
| Password reset token hashing | `SHA-256` | Store secure verifier for high-entropy password reset tokens | Raw reset token is never persisted |
| Refresh token hashing | `SHA-256` | Store secure verifier for high-entropy refresh tokens | Raw refresh token is never persisted |
| Push token encryption | `AES-256-GCM` | Encrypt FCM token because the actual token is needed later for delivery | Authenticated encryption |
| JWT signing | `RS256` | Sign access tokens | Private key held by Identity, public key used for verification |
| Refresh-token rotation | Single-use rotation | Reduce refresh-token replay risk | Every successful refresh replaces the previous refresh token |
| Refresh-token reuse detection | Token-family reuse detection | Detect stolen/replayed refresh tokens | Revoke family/session when reuse is detected |

* * *

## 3\. Password Hashing Standard

Our password hashing baseline is:

```text
Algorithm:
Argon2id

Salt:
Random and unique per password

Pepper:
Optional secret stored outside SQL

Stored:
Encoded Argon2id hash only
```

Conceptually:

```text
Plain Password
     +
Random Salt
     +
Optional Pepper
     ↓
Argon2id
     ↓
Encoded Password Hash
     ↓
SQL
```

The encoded Argon2 hash should contain the information required for later password verification, including:

```text
Algorithm

Version

Memory cost

Iteration cost

Parallelism

Salt

Derived hash
```

We should use the approved password-hashing library and should not manually implement the encoding format.

* * *

## 4\. Password Hashing Parameters

The current starting baseline is:

| Parameter | Initial Value |
| --- | --- |
| Algorithm | `argon2id` |
| Memory | `65536 KB` |
| Iterations | `3` |
| Parallelism | `1` |

These are initial engineering values and should be benchmarked against the actual Azure compute tier before final production approval.

The objective is to balance:

```text
Strong resistance to offline password cracking

+

Acceptable legitimate authentication performance
```

* * *

## 5\. Password Salt

Every password must use a unique cryptographically random salt.

We must not derive salts from:

```text
user_id

email

timestamp

tenant_id

fixed application value
```

The approved Argon2 library should generate and encode the salt automatically where supported.

A separate:

```text
password_salt
```

database column is not required if the encoded Argon2 representation already contains the salt.

* * *

## 6\. Password Pepper

A password pepper may be used as an additional security control.

Unlike a salt:

```text
Salt
-------------------------
Unique per password
Stored with password hash
Not secret
```

A pepper is:

```text
Pepper
-------------------------
Secret
Stored outside SQL
Managed through Azure Key Vault
Versioned and rotated through controlled process
```

Conceptually:

```text
Password
   +
Pepper
   ↓
Argon2id
   +
Random Salt
   ↓
Stored Password Hash
```

If a pepper is adopted, the following must also be defined:

```text
Key versioning

Rotation

Recovery

Availability

Key Vault access control

Migration strategy
```

* * *

## 7\. Login Identifier Protection

For:

```text
login_attempts.login_identifier_hash
```

we use:

```text
HMAC-SHA-256
```

Example:

```text
Submitted email:

Director@SampleBank.com

        ↓ normalize

director@samplebank.com

        ↓

HMAC-SHA-256(
    LOGIN_IDENTIFIER_HMAC_KEY,
    normalized_email
)

        ↓

login_identifier_hash
```

We use HMAC instead of plain SHA-256 because email addresses are guessable.

The HMAC key must be stored outside SQL, preferably in Azure Key Vault.

* * *

## 8\. MFA OTP Protection

As per our current design, MFA uses a:

```text
6-digit email OTP
```

A 6-digit OTP has only:

```text
1,000,000 possible values
```

Therefore we should not store:

```text
SHA256(OTP)
```

alone.

Instead, we use a keyed verifier such as:

```text
HMAC-SHA-256(
    OTP_HMAC_KEY,
    challenge_id + OTP
)
```

Conceptually:

```text
Challenge ID
     +
OTP
     +
Secret Key
     ↓
HMAC-SHA-256
     ↓
otp_hash / verifier
```

The secret HMAC key remains outside SQL.

* * *

## 9\. High-Entropy Token Hashing

For high-entropy random tokens such as:

```text
Invitation Token

Password Reset Token

Refresh Token
```

we use:

```text
SHA-256
```

Conceptually:

```text
Secure Random Token
        ↓
     SHA-256
        ↓
Stored token_hash
```

This is appropriate because the raw token is generated using a cryptographically secure random generator and is not based on human-memorable input.

* * *

## 10\. Invitation Token Security

Invitation tokens should:

- Be cryptographically random

- Have sufficient entropy

- Be single-use

- Have explicit expiry

- Be stored only as a hash

- Never appear in logs or telemetry

Conceptually:

```text
Generate raw token
        ↓
Send token in activation flow
        ↓
SHA-256(raw token)
        ↓
Store token_hash
```

The raw invitation token is never persisted.

* * *

## 11\. Password Reset Token Security

Password reset tokens should follow the same high-entropy token model.

```text
Generate secure random token
        ↓
Send token to user
        ↓
SHA-256
        ↓
Store token_hash
```

Password reset tokens must be:

- Short-lived

- Single-use

- Superseded when a newer reset request is generated

- Invalidated after successful password reset

- Never stored in plaintext

* * *

## 12\. Refresh Token Security

Refresh tokens should:

- Be cryptographically random

- Be high entropy

- Be stored only as a hash

- Be single-use

- Be rotated on every successful refresh

- Support reuse detection

Conceptually:

```text
Refresh Token A
        ↓ used

Token A → USED
        ↓
Refresh Token B
        ↓
Token B → ACTIVE
```

If Token A is presented again:

```text
Reuse detected
        ↓
Revoke token family
        ↓
Revoke session
        ↓
Require full authentication
```

* * *

## 13\. Push Token Encryption

Push notification tokens are different from:

```text
Refresh tokens

Password reset tokens

Invitation tokens
```

The actual FCM token is required later for notification delivery.

Therefore we use:

```text
AES-256-GCM
```

for recoverable encrypted storage, and:

```text
SHA-256
```

for safe lookup/deduplication.

Conceptually:

```text
FCM Token
   │
   ├── AES-256-GCM → token_ciphertext
   │
   └── SHA-256     → token_hash
```

The encryption key must be stored in Azure Key Vault.

* * *

## 14\. AES-256-GCM Usage

`AES-256-GCM` should be used where sensitive data must later be decrypted.

It provides:

- Confidentiality

- Integrity

- Authentication

The encrypted payload should preserve the metadata required by the implementation, such as:

```text
Ciphertext

Nonce / IV

Authentication Tag

Key Version
```

We should use an approved library and not implement AES primitives manually.

* * *

## 15\. JWT Access Token Signing

For access tokens, our current recommendation is:

```text
RS256
```

Architecture:

```text
Identity Module
        ↓
Private Signing Key
        ↓
Signs JWT

Other Modules
        ↓
Public Verification Key
        ↓
Verify JWT
```

The private key must be strongly protected.

Recommended storage:

```text
Azure Key Vault
```

The public key may be distributed to modules that need token verification.

* * *

## 16\. Why Asymmetric JWT Signing

Using asymmetric signing means:

```text
Identity
    → needs private key

Other modules
    → only need public key
```

This is preferable to sharing one JWT HMAC secret across every module.

It reduces the number of components capable of generating valid access tokens.

* * *

## 17\. Identity Algorithm Ownership

Identity owns the application of cryptographic techniques to Identity-specific security behavior.

```text
Identity
------------------------------------------------

Argon2id password hashing

Password salt usage

Password pepper usage

Login identifier HMAC usage

MFA OTP verifier usage

Invitation token lifecycle

Password reset token lifecycle

Refresh-token hashing

Refresh-token rotation

Refresh-token reuse detection

Push-token encryption usage

JWT access-token issuance/signing
```

The underlying generic cryptographic primitives remain part of the Global / Shared layer.

Conceptually:

```text
Global / Shared
        ↓
Cryptographic primitives
        ↓
Identity
        ↓
Identity-specific security behavior
```

* * *

## 18\. Developer Guidelines

### Never Implement Cryptographic Algorithms Manually

Use approved and maintained libraries.

Do not create custom implementations of:

```text
Argon2

AES

HMAC

JWT signing

Random token generation
```

* * *

### Never Store Plaintext Security Values

Do not persist:

```text
Password

OTP

Refresh token

Invitation token

Password-reset token

Signing private key

HMAC secret

Encryption key
```

unless the design explicitly requires encrypted recoverable storage, such as FCM push tokens.

* * *

### Never Log Security Secrets

Sensitive values must be redacted from:

```text
Application logs

HTTP logs

Application Insights

OpenTelemetry

Exception tracking

Audit events
```

* * *

### Keep Algorithm Parameters Centralized

Do not allow individual developers or Identity flows to choose different:

```text
Argon2 parameters

Token lengths

Hash algorithms

Encryption algorithms

JWT signing algorithms
```

without architecture/security approval.

* * *

### Support Key and Algorithm Versioning

Cryptographic implementations should support controlled future migration.

Examples:

```text
Pepper v1 → v2

Encryption key v1 → v2

JWT signing key v1 → v2

Argon2 policy v1 → v2
```

* * *

## 19\. Summary

```text
Password
    → Argon2id

Password Salt
    → Cryptographically random

Password Pepper
    → Optional secret in Key Vault

Login Identifier
    → HMAC-SHA-256

MFA OTP
    → HMAC-SHA-256

Invitation Token
    → SHA-256

Password Reset Token
    → SHA-256

Refresh Token
    → SHA-256

Push Token
    → AES-256-GCM + SHA-256

Access Token
    → JWT signed using RS256

Identity-specific security lifecycle
    → Identity Module

Underlying cryptographic primitives
    → Global / Shared Utilities
```

The governing principle is:

> Use established cryptographic primitives for clearly defined Identity security purposes, keep cryptographic keys outside application data stores, and never create custom cryptography for convenience.
