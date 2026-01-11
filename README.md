## TabunganKu App Architecture & Rules

This document outlines the complete architecture and security rules for the 'TabunganKu' application, utilizing Firebase (Firestore + Auth). Do not proceed with coding yet; instead, thoroughly understand the data structure and business rules below:

### Data Structure:

1.  **users**: `{ uid, email, role: 'pending'|'guru'|'bendahara', assignedClassId }`
2.  **classes**: `{ id, totalClassBalance, totalStudents, teacherId }`
3.  **students**: `{ id, currentBalance, classId }`
4.  **transactions**: `{ id, type: 'DEPOSIT'|'WITHDRAWAL', status, amount }`
5.  **aggregates**: `{ school_summary: { totalSchoolBalance, pendingWithdrawalsCount } }`

### Core Rules:

1.  Utilize Firebase v9 Modular SDK.
2.  All balance modification operations MUST use atomic `writeBatch`.
3.  Never perform client-side joins (reading multiple documents); leverage existing denormalization.
4.  The default role upon registration is 'pending'.
